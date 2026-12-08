import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { API_BASE_URL, ApiClient } from './api-client.service';
import { ApiError } from './api-types';
import {
  centsToDecimal,
  decimalToCents,
  displayNameFromEmail,
  goalCodeToIndex,
  goalIndexToCode,
  strongEtag,
  translateApiError,
} from './api-mappers';

function jsonResponse(
  body: unknown,
  init: { status?: number; headers?: Record<string, string> } = {},
): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status: init.status ?? 200,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      'X-Correlation-ID': '11111111-1111-4111-8111-111111111111',
      ...(init.headers ?? {}),
    },
  });
}

describe('ApiClient e Mappers HTTP (Spec 07)', () => {
  let api: ApiClient;
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    document.cookie = 'XSRF-TOKEN=; Max-Age=0; path=/';
    TestBed.configureTestingModule({
      providers: [{ provide: API_BASE_URL, useValue: '/api/v1/' }],
    });
    api = TestBed.inject(ApiClient);
    fetchSpy = vi.spyOn(globalThis, 'fetch');
  });

  afterEach(() => {
    fetchSpy.mockRestore();
    document.cookie = 'XSRF-TOKEN=; Max-Age=0; path=/';
  });

  it('converte valores monetários, metas, ETags e erros Problem JSON sem perda de precisão', () => {
    expect(decimalToCents('120.50')).toBe(12050);
    expect(decimalToCents('-45.05')).toBe(-4505);
    expect(decimalToCents('300.01')).toBe(30001);
    expect(centsToDecimal(30001)).toBe('300.01');
    expect(centsToDecimal(-4505)).toBe('-45.05');

    expect(goalIndexToCode(0)).toBe('FIXED_COSTS');
    expect(goalIndexToCode(5)).toBe('FINANCIAL_FREEDOM');
    expect(goalCodeToIndex('KNOWLEDGE')).toBe(4);
    expect(strongEtag(null, 3)).toBe('"3"');
    expect(strongEtag('"7"', 0)).toBe('"7"');
    expect(displayNameFromEmail('marina.souza@orbita.dev')).toBe('Marina Souza');

    const conflict = new ApiError({ status: 409, code: 'VERSION_CONFLICT', detail: 'stale' }, 'corr-1');
    expect(translateApiError(conflict)).toContain('atualizados em outra sessão');
  });

  it('obtém cookie CSRF, autentica com credentials include e rotaciona CSRF após login e logout', async () => {
    let csrfCounter = 0;
    fetchSpy.mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/api/v1/auth/csrf')) {
        csrfCounter++;
        const token = `csrf-tok-${csrfCounter}`;
        document.cookie = `XSRF-TOKEN=${token}; path=/`;
        return new Response(null, { status: 204 });
      }
      if (url.endsWith('/api/v1/auth/login')) {
        expect(init?.credentials).toBe('include');
        expect((init?.headers as Record<string, string>)['X-XSRF-TOKEN']).toBe('csrf-tok-1');
        return jsonResponse({ id: 'u1', email: 'ana@example.test' });
      }
      if (url.endsWith('/api/v1/auth/logout')) {
        expect((init?.headers as Record<string, string>)['X-XSRF-TOKEN']).toBe('csrf-tok-3');
        return new Response(null, { status: 204 });
      }
      throw new Error('URL inesperada: ' + url);
    });

    const user = await api.login('ana@example.test', 'senha-ficticia-longa');
    expect(user.email).toBe('ana@example.test');
    expect(csrfCounter).toBe(2);
    expect(api.readCsrfCookie()).toBe('csrf-tok-2');

    await api.logout();
    expect(csrfCounter).toBe(4);
  });

  it('serializa refreshSession quando múltiplas chamadas autenticadas recebem 401 simultaneamente', async () => {
    document.cookie = 'XSRF-TOKEN=initial-csrf; path=/';
    let accessExpired = true;
    let refreshCalls = 0;

    fetchSpy.mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/v1/auth/csrf')) {
        document.cookie = 'XSRF-TOKEN=fresh-csrf; path=/';
        return new Response(null, { status: 204 });
      }
      if (url.endsWith('/api/v1/auth/refresh')) {
        refreshCalls++;
        await new Promise((r) => setTimeout(r, 15));
        accessExpired = false;
        return jsonResponse({ id: 'u1', email: 'ana@example.test' });
      }
      if (url.includes('/api/v1/wallets')) {
        if (accessExpired) {
          return jsonResponse(
            { status: 401, code: 'UNAUTHENTICATED', detail: 'Expired' },
            { status: 401 },
          );
        }
        return jsonResponse({
          items: [{ id: 'w1', ownerId: 'u1', name: 'Casa', zoneId: 'America/Sao_Paulo', archived: false, version: 0 }],
          total: 1,
          page: 0,
          size: 100,
        });
      }
      throw new Error('URL inesperada: ' + url);
    });

    const [p1, p2, p3] = await Promise.all([
      api.listWallets(),
      api.listWallets(),
      api.listWallets(),
    ]);

    expect(refreshCalls).toBe(1);
    expect(p1.items[0].name).toBe('Casa');
    expect(p2.total).toBe(1);
    expect(p3.items.length).toBe(1);
  });

  it('notifica encerramento de sessão quando refresh retorna 401 REFRESH_REUSED', async () => {
    document.cookie = 'XSRF-TOKEN=tok; path=/';
    let unauthorizedCalled = false;
    api.setUnauthorizedHandler(() => {
      unauthorizedCalled = true;
    });

    fetchSpy.mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/v1/auth/csrf')) {
        document.cookie = 'XSRF-TOKEN=tok2; path=/';
        return new Response(null, { status: 204 });
      }
      if (url.endsWith('/api/v1/auth/refresh')) {
        return jsonResponse(
          { status: 401, code: 'REFRESH_REUSED', detail: 'Refresh token reuse revoked the session' },
          { status: 401 },
        );
      }
      return jsonResponse({ status: 401, code: 'UNAUTHENTICATED' }, { status: 401 });
    });

    await expect(api.listWallets()).rejects.toMatchObject({
      status: 401,
      code: 'REFRESH_REUSED',
    });
    expect(unauthorizedCalled).toBe(true);
  });

  it('envia Idempotency-Key em POST financeiro, preserva ETag/If-Match em PATCH e propaga 409 VERSION_CONFLICT', async () => {
    document.cookie = 'XSRF-TOKEN=csrf-ok; path=/';
    const seenHeaders: { url: string; headers: Record<string, string> }[] = [];

    fetchSpy.mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const headers = (init?.headers ?? {}) as Record<string, string>;
      seenHeaders.push({ url, headers });

      if (url.endsWith('/bank-accounts') && init?.method === 'POST') {
        return jsonResponse(
          {
            id: 'acc-1',
            walletId: 'w-1',
            name: 'Banco A',
            status: 'ACTIVE',
            openingBalance: '1000.00',
            openingDate: '2026-12-07',
            currentBalance: '1000.00',
            negativeBalance: false,
            version: 0,
          },
          { status: 201, headers: { ETag: '"0"' } },
        );
      }
      if (url.endsWith('/bank-accounts/acc-1') && init?.method === 'PATCH') {
        if (headers['If-Match'] !== '"0"') {
          return jsonResponse(
            { status: 409, code: 'VERSION_CONFLICT', detail: 'The resource version has changed' },
            { status: 409 },
          );
        }
        return jsonResponse(
          {
            id: 'acc-1',
            walletId: 'w-1',
            name: 'Banco Renomeado',
            status: 'ACTIVE',
            openingBalance: '1000.00',
            openingDate: '2026-12-07',
            currentBalance: '1000.00',
            negativeBalance: false,
            version: 1,
          },
          { status: 200, headers: { ETag: '"1"' } },
        );
      }
      throw new Error('Rota inesperada: ' + url);
    });

    const created = await api.createBankAccount(
      'w-1',
      { name: 'Banco A', openingBalance: '1000.00', confirmOpening: true },
      'fixed-idem-key-1',
    );
    expect(created.etag).toBe('"0"');
    expect(seenHeaders[0].headers['Idempotency-Key']).toBe('fixed-idem-key-1');
    expect(seenHeaders[0].headers['X-XSRF-TOKEN']).toBe('csrf-ok');

    const renamed = await api.renameBankAccount('w-1', 'acc-1', 'Banco Renomeado', created.etag!);
    expect(renamed.etag).toBe('"1"');
    expect(seenHeaders[1].headers['If-Match']).toBe('"0"');
    expect(seenHeaders[1].headers['Idempotency-Key']).toBeUndefined();

    await expect(api.renameBankAccount('w-1', 'acc-1', 'Conflito', '"99"')).rejects.toMatchObject({
      status: 409,
      code: 'VERSION_CONFLICT',
      correlationId: '11111111-1111-4111-8111-111111111111',
    });
  });

  it('pagina automaticamente todas as páginas em fetchAllPages quando total > size', async () => {
    const all = await api.fetchAllPages<number>(async (page) => ({
      items: page === 0 ? [1, 2] : [3],
      total: 3,
      page,
      size: 2,
    }), 2);
    expect(all).toEqual([1, 2, 3]);
  });
});

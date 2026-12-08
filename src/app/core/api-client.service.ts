import { Injectable } from '@angular/core';

export interface ApiProblem { code?: string; detail?: string; title?: string; status?: number; }
export interface ApiPage<T> { content: T[]; page: number; size: number; totalElements: number; totalPages: number; }

@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly base = '/api/v1/';
  private refresh?: Promise<void>;

  async csrf(): Promise<string> {
    const response = await fetch(this.url('auth/csrf'), { credentials: 'include' });
    if (response.status !== 204) throw await this.problem(response);
    const token = document.cookie.split('; ').find((part) => part.startsWith('XSRF-TOKEN='))?.slice(11);
    if (!token) throw new Error('Cookie CSRF ausente');
    return decodeURIComponent(token);
  }

  async request<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
    const response = await fetch(this.url(path), { ...init, credentials: 'include' });
    if (response.status === 401 && retry && !path.startsWith('auth/')) {
      await this.refreshSession();
      return this.request<T>(path, init, false);
    }
    if (!response.ok) throw await this.problem(response);
    if (response.status === 204) return undefined as T;
    return await response.json() as T;
  }

  async write<T>(path: string, method: string, body?: unknown, etag?: string): Promise<T> {
    const csrf = await this.csrf();
    return this.request<T>(path, { method, headers: {
      'X-XSRF-TOKEN': csrf, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(body === undefined ? {} : { 'Idempotency-Key': crypto.randomUUID() }),
      ...(etag ? { 'If-Match': etag } : {}),
    }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  }

  async login(email: string, password: string): Promise<{ id: string; email: string }> {
    return this.write('auth/login', 'POST', { email, password });
  }
  async register(email: string, password: string): Promise<{ id: string; email: string }> {
    return this.write('auth/register', 'POST', { email, password });
  }
  async logout(): Promise<void> { await this.write('auth/logout', 'POST'); }
  async currentUser(): Promise<{ id: string; email: string }> { return this.request('auth/me'); }

  wallets<T>(): Promise<T[]> { return this.request('wallets'); }
  createWallet<T>(name: string, zoneId = 'America/Sao_Paulo'): Promise<T> {
    return this.write('wallets', 'POST', { name, zoneId });
  }
  transactions<T>(walletId: string, query = ''): Promise<ApiPage<T>> {
    return this.request(`wallets/${walletId}/transactions${query ? `?${query}` : ''}`);
  }
  createTransaction<T>(walletId: string, body: unknown): Promise<T> {
    return this.write(`wallets/${walletId}/transactions`, 'POST', body);
  }
  updateTransaction<T>(walletId: string, id: string, body: unknown, etag?: string): Promise<T> {
    return this.write(`wallets/${walletId}/transactions/${id}`, 'PATCH', body, etag);
  }
  accounts<T>(walletId: string): Promise<T[]> { return this.request(`wallets/${walletId}/bank-accounts`); }
  createAccount<T>(walletId: string, body: unknown): Promise<T> {
    return this.write(`wallets/${walletId}/bank-accounts`, 'POST', body);
  }
  updateAccount<T>(walletId: string, id: string, body: unknown, etag?: string): Promise<T> {
    return this.write(`wallets/${walletId}/bank-accounts/${id}`, 'PATCH', body, etag);
  }
  deleteAccount(walletId: string, id: string, etag?: string): Promise<void> {
    return this.write(`wallets/${walletId}/bank-accounts/${id}`, 'DELETE', undefined, etag);
  }
  cards<T>(walletId: string): Promise<T[]> { return this.request(`wallets/${walletId}/cards`); }
  createCard<T>(walletId: string, body: unknown): Promise<T> {
    return this.write(`wallets/${walletId}/cards`, 'POST', body);
  }
  categories<T>(walletId: string): Promise<T[]> { return this.request(`wallets/${walletId}/categories`); }
  targets<T>(walletId: string): Promise<T> { return this.request(`wallets/${walletId}/budget/targets`); }
  saveTargets<T>(walletId: string, body: unknown, etag?: string): Promise<T> {
    return this.write(`wallets/${walletId}/budget/targets`, 'PUT', body, etag);
  }

  private async refreshSession(): Promise<void> {
    this.refresh ??= this.write('auth/refresh', 'POST').then(() => undefined).finally(() => { this.refresh = undefined; });
    return this.refresh;
  }
  private url(path: string): string { return new URL(path.replace(/^\//, ''), new URL(this.base, location.origin)).toString(); }
  private async problem(response: Response): Promise<ApiProblem> {
    try { return await response.json() as ApiProblem; } catch { return { status: response.status, title: response.statusText }; }
  }
}

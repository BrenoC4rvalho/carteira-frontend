import { Injectable, InjectionToken, inject } from '@angular/core';
import {
  ApiError,
  ApiPage,
  ApiProblem,
  ApiResponseMeta,
  BankAccountDto,
  BankAccountPageDto,
  BankEntryDto,
  BatchSettlementPayload,
  BatchSettlementResultDto,
  BudgetTargetDto,
  BudgetTargetsDto,
  CardConfigPreviewDto,
  CardDetailDto,
  CardDto,
  CardInvoiceDetailDto,
  CardInvoiceDto,
  CardInvoicePaymentDto,
  CardPurchaseDto,
  CashSettlementDto,
  CashTransactionDto,
  CategoryDto,
  CategoryExportDto,
  CategoryImportResultDto,
  ChangeSeriesOccurrencePayload,
  CreateTransactionPayload,
  CreateTransactionSeriesPayload,
  MonthlyOverviewDto,
  MonthlyOverviewPageDto,
  PriceChangeAlertDto,
  PriceChangeResultDto,
  SchedulePriceChangePayload,
  SubcategoryDto,
  TransactionSeriesDto,
  TransferDto,
  UpdateTransactionPayload,
  UserProfileDto,
  WalletDto,
  WalletMemberDto,
} from './api-types';
import { newId } from './format';

export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => '/api/v1/',
});

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  etag?: string;
  idempotent?: boolean;
  idempotencyKey?: string;
}

@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly base = inject(API_BASE_URL);
  private refreshInFlight?: Promise<void>;
  private unauthorizedHandler?: () => void;

  setUnauthorizedHandler(handler: () => void): void {
    this.unauthorizedHandler = handler;
  }

  readCsrfCookie(): string | undefined {
    if (typeof document === 'undefined') return undefined;
    const raw = document.cookie
      .split('; ')
      .filter((part) => part.startsWith('XSRF-TOKEN='))
      .at(-1)
      ?.slice('XSRF-TOKEN='.length);
    return raw ? decodeURIComponent(raw) : undefined;
  }

  async csrf(forceRefresh = false): Promise<string> {
    if (!forceRefresh) {
      const existing = this.readCsrfCookie();
      if (existing) return existing;
    }
    const response = await fetch(this.url('auth/csrf'), {
      method: 'GET',
      credentials: 'include',
      headers: { 'X-Correlation-ID': newId() },
    });
    if (response.status !== 204) {
      throw await this.toApiError(response);
    }
    const token = this.readCsrfCookie();
    if (!token) {
      throw new ApiError({ status: 403, code: 'CSRF_INVALID', detail: 'Cookie XSRF-TOKEN ausente.' });
    }
    return token;
  }

  async requestWithMeta<T>(
    path: string,
    options: RequestOptions = {},
    allowAuthRetry = true,
    allowCsrfRetry = true,
  ): Promise<ApiResponseMeta<T>> {
    const method = options.method ?? 'GET';
    const isMutation = method !== 'GET';
    const idempotencyKey =
      options.idempotencyKey ?? (options.idempotent ? newId() : undefined);

    const headers: Record<string, string> = {
      'X-Correlation-ID': newId(),
    };
    if (isMutation) {
      headers['X-XSRF-TOKEN'] = await this.csrf();
    }
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (options.etag) {
      headers['If-Match'] = options.etag;
    }
    if (idempotencyKey) {
      headers['Idempotency-Key'] = idempotencyKey;
    }

    const response = await fetch(this.url(path), {
      method,
      credentials: 'include',
      headers,
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    });

    if (
      response.status === 401 &&
      allowAuthRetry &&
      !this.isUnrefreshedAuthPath(path)
    ) {
      await this.refreshSession();
      return this.requestWithMeta<T>(
        path,
        { ...options, idempotencyKey },
        false,
        allowCsrfRetry,
      );
    }

    if (!response.ok) {
      const apiErr = await this.toApiError(response);
      if (isMutation && allowCsrfRetry && apiErr.status === 403 && apiErr.code === 'CSRF_INVALID') {
        await this.csrf(true);
        return this.requestWithMeta<T>(
          path,
          { ...options, idempotencyKey },
          allowAuthRetry,
          false,
        );
      }
      throw apiErr;
    }

    const etag = response.headers.get('ETag');
    const correlationId = response.headers.get('X-Correlation-ID');
    if (response.status === 204) {
      return { data: undefined as T, etag, correlationId };
    }
    const data = (await response.json()) as T;
    return { data, etag, correlationId };
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const res = await this.requestWithMeta<T>(path, options);
    return res.data;
  }

  async fetchAllPages<T>(
    fetchPage: (page: number, size: number) => Promise<ApiPage<T>>,
    pageSize = 100,
  ): Promise<T[]> {
    const first = await fetchPage(0, pageSize);
    const items = [...first.items];
    let page = 1;
    while (items.length < first.total && first.items.length > 0 && page < 50) {
      const next = await fetchPage(page, pageSize);
      if (!next.items.length) break;
      items.push(...next.items);
      page++;
    }
    return items;
  }

  // ---- Autenticacao ----
  async register(email: string, password: string): Promise<UserProfileDto> {
    await this.csrf(true);
    return this.request<UserProfileDto>('auth/register', {
      method: 'POST',
      body: { email, password },
    });
  }

  async login(email: string, password: string): Promise<UserProfileDto> {
    await this.csrf(true);
    const user = await this.request<UserProfileDto>('auth/login', {
      method: 'POST',
      body: { email, password },
    });
    await this.csrf(true);
    return user;
  }

  async currentUser(): Promise<UserProfileDto> {
    return this.request<UserProfileDto>('auth/me');
  }

  async logout(): Promise<void> {
    await this.csrf(true);
    await this.request<void>('auth/logout', { method: 'POST' });
    await this.csrf(true).catch(() => undefined);
  }

  async refreshSession(): Promise<void> {
    this.refreshInFlight ??= (async () => {
      try {
        const token = await this.csrf(true);
        const response = await fetch(this.url('auth/refresh'), {
          method: 'POST',
          credentials: 'include',
          headers: {
            'X-XSRF-TOKEN': token,
            'X-Correlation-ID': newId(),
          },
        });
        if (!response.ok) {
          const err = await this.toApiError(response);
          if (err.status === 401) {
            this.unauthorizedHandler?.();
          }
          throw err;
        }
        await this.csrf(true);
      } finally {
        this.refreshInFlight = undefined;
      }
    })();
    return this.refreshInFlight;
  }

  // ---- Carteiras e Membros ----
  listWallets(page = 0, size = 100, includeArchived = false): Promise<ApiPage<WalletDto>> {
    return this.request(`wallets?includeArchived=${includeArchived}&page=${page}&size=${size}`);
  }

  getWallet(walletId: string): Promise<ApiResponseMeta<WalletDto>> {
    return this.requestWithMeta(`wallets/${walletId}`);
  }

  createWallet(name: string, zoneId = 'America/Sao_Paulo'): Promise<ApiResponseMeta<WalletDto>> {
    return this.requestWithMeta('wallets', {
      method: 'POST',
      body: { name, zoneId },
    });
  }

  renameWallet(walletId: string, name: string, etag: string): Promise<ApiResponseMeta<WalletDto>> {
    return this.requestWithMeta(`wallets/${walletId}`, {
      method: 'PATCH',
      body: { name },
      etag,
    });
  }

  archiveWallet(walletId: string, etag: string): Promise<void> {
    return this.request(`wallets/${walletId}`, {
      method: 'DELETE',
      etag,
    });
  }

  listWalletMembers(walletId: string, page = 0, size = 100): Promise<ApiPage<WalletMemberDto>> {
    return this.request(`wallets/${walletId}/members?page=${page}&size=${size}`);
  }

  addWalletMember(
    walletId: string,
    email: string,
    walletEtag: string,
  ): Promise<ApiResponseMeta<WalletMemberDto>> {
    return this.requestWithMeta(`wallets/${walletId}/members`, {
      method: 'POST',
      body: { email },
      etag: walletEtag,
    });
  }

  removeWalletMember(walletId: string, userId: string, walletEtag: string): Promise<void> {
    return this.request(`wallets/${walletId}/members/${userId}`, {
      method: 'DELETE',
      etag: walletEtag,
    });
  }

  // ---- Metas de orcamento ----
  getBudgetTargets(walletId: string): Promise<ApiResponseMeta<BudgetTargetsDto>> {
    return this.requestWithMeta(`wallets/${walletId}/budget/targets`);
  }

  replaceBudgetTargets(
    walletId: string,
    targets: BudgetTargetDto[],
    etag: string,
  ): Promise<ApiResponseMeta<BudgetTargetsDto>> {
    return this.requestWithMeta(`wallets/${walletId}/budget/targets`, {
      method: 'PUT',
      body: { targets },
      etag,
    });
  }

  // ---- Categorias, Subcategorias e Exportacao/Importacao ----
  listCategories(
    walletId: string,
    page = 0,
    size = 100,
    includeArchived = false,
  ): Promise<ApiPage<CategoryDto>> {
    return this.request(
      `wallets/${walletId}/categories?includeArchived=${includeArchived}&page=${page}&size=${size}`,
    );
  }

  createCategory(walletId: string, name: string): Promise<ApiResponseMeta<CategoryDto>> {
    return this.requestWithMeta(`wallets/${walletId}/categories`, {
      method: 'POST',
      body: { name },
    });
  }

  renameCategory(
    walletId: string,
    categoryId: string,
    name: string,
    etag: string,
  ): Promise<ApiResponseMeta<CategoryDto>> {
    return this.requestWithMeta(`wallets/${walletId}/categories/${categoryId}`, {
      method: 'PATCH',
      body: { name },
      etag,
    });
  }

  archiveCategory(walletId: string, categoryId: string, etag: string): Promise<void> {
    return this.request(`wallets/${walletId}/categories/${categoryId}`, {
      method: 'DELETE',
      etag,
    });
  }

  listSubcategories(
    walletId: string,
    categoryId: string,
    page = 0,
    size = 100,
    includeArchived = false,
  ): Promise<ApiPage<SubcategoryDto>> {
    return this.request(
      `wallets/${walletId}/categories/${categoryId}/subcategories?includeArchived=${includeArchived}&page=${page}&size=${size}`,
    );
  }

  createSubcategory(
    walletId: string,
    categoryId: string,
    name: string,
  ): Promise<ApiResponseMeta<SubcategoryDto>> {
    return this.requestWithMeta(`wallets/${walletId}/categories/${categoryId}/subcategories`, {
      method: 'POST',
      body: { name },
    });
  }

  renameSubcategory(
    walletId: string,
    categoryId: string,
    subcategoryId: string,
    name: string,
    etag: string,
  ): Promise<ApiResponseMeta<SubcategoryDto>> {
    return this.requestWithMeta(
      `wallets/${walletId}/categories/${categoryId}/subcategories/${subcategoryId}`,
      {
        method: 'PATCH',
        body: { name },
        etag,
      },
    );
  }

  archiveSubcategory(
    walletId: string,
    categoryId: string,
    subcategoryId: string,
    etag: string,
  ): Promise<void> {
    return this.request(
      `wallets/${walletId}/categories/${categoryId}/subcategories/${subcategoryId}`,
      {
        method: 'DELETE',
        etag,
      },
    );
  }

  createCategoryExport(
    walletId: string,
    categoryIds: string[],
    expiresInDays = 7,
  ): Promise<CategoryExportDto> {
    return this.request(`wallets/${walletId}/category-exports`, {
      method: 'POST',
      body: { categoryIds, expiresInDays },
    });
  }

  revokeCategoryExport(walletId: string, exportId: string): Promise<void> {
    return this.request(`wallets/${walletId}/category-exports/${exportId}`, {
      method: 'DELETE',
    });
  }

  importCategories(
    walletId: string,
    token: string,
    idempotencyKey?: string,
  ): Promise<CategoryImportResultDto> {
    return this.request(`wallets/${walletId}/category-imports`, {
      method: 'POST',
      body: { token },
      idempotent: true,
      idempotencyKey,
    });
  }

  // ---- Contas bancarias e Transferencias ----
  listBankAccounts(
    walletId: string,
    page = 0,
    size = 100,
    includeArchived = false,
  ): Promise<BankAccountPageDto> {
    return this.request(
      `wallets/${walletId}/bank-accounts?includeArchived=${includeArchived}&page=${page}&size=${size}`,
    );
  }

  getBankAccount(walletId: string, accountId: string): Promise<ApiResponseMeta<BankAccountDto>> {
    return this.requestWithMeta(`wallets/${walletId}/bank-accounts/${accountId}`);
  }

  createBankAccount(
    walletId: string,
    payload: { name: string; openingBalance?: string; openingDate?: string; confirmOpening: true },
    idempotencyKey?: string,
  ): Promise<ApiResponseMeta<BankAccountDto>> {
    return this.requestWithMeta(`wallets/${walletId}/bank-accounts`, {
      method: 'POST',
      body: payload,
      idempotent: true,
      idempotencyKey,
    });
  }

  renameBankAccount(
    walletId: string,
    accountId: string,
    name: string,
    etag: string,
  ): Promise<ApiResponseMeta<BankAccountDto>> {
    return this.requestWithMeta(`wallets/${walletId}/bank-accounts/${accountId}`, {
      method: 'PATCH',
      body: { name },
      etag,
    });
  }

  archiveBankAccount(walletId: string, accountId: string, etag: string): Promise<void> {
    return this.request(`wallets/${walletId}/bank-accounts/${accountId}`, {
      method: 'DELETE',
      etag,
    });
  }

  reactivateBankAccount(
    walletId: string,
    accountId: string,
    etag: string,
  ): Promise<ApiResponseMeta<BankAccountDto>> {
    return this.requestWithMeta(`wallets/${walletId}/bank-accounts/${accountId}/reactivate`, {
      method: 'POST',
      etag,
    });
  }

  listBankEntries(
    walletId: string,
    accountId: string,
    params: { from?: string; to?: string; page?: number; size?: number } = {},
  ): Promise<ApiPage<BankEntryDto>> {
    const query = new URLSearchParams();
    if (params.from) query.set('from', params.from);
    if (params.to) query.set('to', params.to);
    query.set('page', String(params.page ?? 0));
    query.set('size', String(params.size ?? 100));
    return this.request(`wallets/${walletId}/bank-accounts/${accountId}/entries?${query.toString()}`);
  }

  listTransfers(walletId: string, page = 0, size = 100): Promise<ApiPage<TransferDto>> {
    return this.request(`wallets/${walletId}/transfers?page=${page}&size=${size}`);
  }

  createTransfer(
    walletId: string,
    payload: {
      sourceAccountId: string;
      destinationAccountId: string;
      amount: string;
      effectiveDate: string;
    },
    idempotencyKey?: string,
  ): Promise<TransferDto> {
    return this.request(`wallets/${walletId}/transfers`, {
      method: 'POST',
      body: payload,
      idempotent: true,
      idempotencyKey,
    });
  }

  reverseTransfer(
    walletId: string,
    transferId: string,
    effectiveDate: string,
    idempotencyKey?: string,
  ): Promise<TransferDto> {
    return this.request(`wallets/${walletId}/transfers/${transferId}/reverse`, {
      method: 'POST',
      body: { effectiveDate },
      idempotent: true,
      idempotencyKey,
    });
  }

  // ---- Movimentacoes, Baixas e Series ----
  listTransactions(
    walletId: string,
    params: {
      plannedFrom?: string;
      plannedTo?: string;
      type?: 'INCOME' | 'EXPENSE';
      status?: 'PENDING' | 'PARTIAL' | 'SETTLED' | 'CANCELLED';
      suggestedAccountId?: string;
      page?: number;
      size?: number;
    } = {},
  ): Promise<ApiPage<CashTransactionDto>> {
    const query = new URLSearchParams();
    if (params.plannedFrom) query.set('plannedFrom', params.plannedFrom);
    if (params.plannedTo) query.set('plannedTo', params.plannedTo);
    if (params.type) query.set('type', params.type);
    if (params.status) query.set('status', params.status);
    if (params.suggestedAccountId) query.set('suggestedAccountId', params.suggestedAccountId);
    query.set('page', String(params.page ?? 0));
    query.set('size', String(params.size ?? 100));
    return this.request(`wallets/${walletId}/transactions?${query.toString()}`);
  }

  getTransaction(
    walletId: string,
    transactionId: string,
  ): Promise<ApiResponseMeta<CashTransactionDto>> {
    return this.requestWithMeta(`wallets/${walletId}/transactions/${transactionId}`);
  }

  createTransaction(
    walletId: string,
    payload: CreateTransactionPayload,
    idempotencyKey?: string,
  ): Promise<ApiResponseMeta<CashTransactionDto>> {
    return this.requestWithMeta(`wallets/${walletId}/transactions`, {
      method: 'POST',
      body: payload,
      idempotent: true,
      idempotencyKey,
    });
  }

  updateTransaction(
    walletId: string,
    transactionId: string,
    payload: UpdateTransactionPayload,
    etag: string,
  ): Promise<ApiResponseMeta<CashTransactionDto>> {
    return this.requestWithMeta(`wallets/${walletId}/transactions/${transactionId}`, {
      method: 'PATCH',
      body: payload,
      etag,
    });
  }

  cancelTransaction(
    walletId: string,
    transactionId: string,
    effectiveDate: string,
    etag: string,
  ): Promise<void> {
    return this.request(`wallets/${walletId}/transactions/${transactionId}`, {
      method: 'DELETE',
      body: { effectiveDate },
      etag,
    });
  }

  createSettlement(
    walletId: string,
    transactionId: string,
    payload: { accountId: string; amount: string; effectiveDate: string },
    idempotencyKey?: string,
  ): Promise<CashSettlementDto> {
    return this.request(`wallets/${walletId}/transactions/${transactionId}/settlements`, {
      method: 'POST',
      body: payload,
      idempotent: true,
      idempotencyKey,
    });
  }

  reverseSettlement(
    walletId: string,
    transactionId: string,
    settlementId: string,
    effectiveDate: string,
    idempotencyKey?: string,
  ): Promise<CashSettlementDto> {
    return this.request(
      `wallets/${walletId}/transactions/${transactionId}/settlements/${settlementId}/reverse`,
      {
        method: 'POST',
        body: { effectiveDate },
        idempotent: true,
        idempotencyKey,
      },
    );
  }

  settleTransactionBatch(
    walletId: string,
    payload: BatchSettlementPayload,
    idempotencyKey?: string,
  ): Promise<BatchSettlementResultDto> {
    return this.request(`wallets/${walletId}/transactions/batch-settlements`, {
      method: 'POST',
      body: payload,
      idempotent: true,
      idempotencyKey,
    });
  }

  createTransactionSeries(
    walletId: string,
    payload: CreateTransactionSeriesPayload,
    idempotencyKey?: string,
  ): Promise<ApiResponseMeta<TransactionSeriesDto>> {
    return this.requestWithMeta(`wallets/${walletId}/transaction-series`, {
      method: 'POST',
      body: payload,
      idempotent: true,
      idempotencyKey,
    });
  }

  getTransactionSeries(
    walletId: string,
    seriesId: string,
    range?: { from: string; to: string },
  ): Promise<ApiResponseMeta<TransactionSeriesDto>> {
    const qs = range ? `?from=${range.from}&to=${range.to}` : '';
    return this.requestWithMeta(`wallets/${walletId}/transaction-series/${seriesId}${qs}`);
  }

  changeTransactionSeriesOccurrence(
    walletId: string,
    seriesId: string,
    index: number,
    payload: ChangeSeriesOccurrencePayload,
    etag: string,
  ): Promise<ApiResponseMeta<TransactionSeriesDto>> {
    return this.requestWithMeta(
      `wallets/${walletId}/transaction-series/${seriesId}/occurrences/${index}`,
      {
        method: 'PATCH',
        body: payload,
        etag,
      },
    );
  }

  scheduleTransactionSeriesPriceChange(
    walletId: string,
    seriesId: string,
    payload: SchedulePriceChangePayload,
    etag: string,
  ): Promise<ApiResponseMeta<PriceChangeResultDto>> {
    return this.requestWithMeta(
      `wallets/${walletId}/transaction-series/${seriesId}/price-change`,
      {
        method: 'PATCH',
        body: payload,
        etag,
      },
    );
  }

  listActiveAlerts(walletId: string): Promise<PriceChangeAlertDto[]> {
    return this.request(`wallets/${walletId}/alerts`);
  }

  // ---- Cartoes de credito e Faturas ----
  listCards(walletId: string): Promise<CardDto[]> {
    return this.request(`wallets/${walletId}/cards`);
  }

  createCard(
    walletId: string,
    payload: { name: string; creditLimit: string; closingDay: number; dueDay: number },
    idempotencyKey?: string,
  ): Promise<CardDto> {
    return this.request(`wallets/${walletId}/cards`, {
      method: 'POST',
      body: payload,
      idempotent: true,
      idempotencyKey,
    });
  }

  getCard(walletId: string, cardId: string): Promise<ApiResponseMeta<CardDetailDto>> {
    return this.requestWithMeta(`wallets/${walletId}/cards/${cardId}`);
  }

  previewCardConfiguration(
    walletId: string,
    cardId: string,
    closingDay: number,
    dueDay: number,
  ): Promise<CardConfigPreviewDto> {
    return this.request(
      `wallets/${walletId}/cards/${cardId}/configuration-preview?closingDay=${closingDay}&dueDay=${dueDay}`,
    );
  }

  updateCard(
    walletId: string,
    cardId: string,
    payload: { name?: string; creditLimit?: string; closingDay?: number; dueDay?: number },
    etag: string,
  ): Promise<ApiResponseMeta<CardDto>> {
    return this.requestWithMeta(`wallets/${walletId}/cards/${cardId}`, {
      method: 'PATCH',
      body: payload,
      etag,
    });
  }

  listCardInvoices(walletId: string, cardId: string): Promise<CardInvoiceDto[]> {
    return this.request(`wallets/${walletId}/cards/${cardId}/invoices`);
  }

  getCardInvoice(
    walletId: string,
    cardId: string,
    closingMonth: string,
  ): Promise<CardInvoiceDetailDto> {
    return this.request(`wallets/${walletId}/cards/${cardId}/invoices/${closingMonth}`);
  }

  payCardInvoice(
    walletId: string,
    cardId: string,
    closingMonth: string,
    payload: { accountId: string; amount: string; effectiveDate: string },
    idempotencyKey?: string,
  ): Promise<CardInvoicePaymentDto> {
    return this.request(`wallets/${walletId}/cards/${cardId}/invoices/${closingMonth}/payments`, {
      method: 'POST',
      body: payload,
      idempotent: true,
      idempotencyKey,
    });
  }

  moveCardPurchaseInvoice(
    walletId: string,
    cardId: string,
    purchaseId: string,
    payload: { targetClosingMonth: string; reason: string; version: number },
    idempotencyKey?: string,
  ): Promise<CardPurchaseDto> {
    return this.request(
      `wallets/${walletId}/cards/${cardId}/purchases/${purchaseId}/move-invoice`,
      {
        method: 'POST',
        body: payload,
        idempotent: true,
        idempotencyKey,
      },
    );
  }

  // ---- Visao mensal ----
  getMonthlyOverview(walletId: string, month: string): Promise<MonthlyOverviewDto> {
    return this.request(`wallets/${walletId}/monthly-overview?month=${month}`);
  }

  listMonthlyOverviewItems(
    walletId: string,
    month: string,
    page = 0,
    size = 100,
  ): Promise<MonthlyOverviewPageDto> {
    return this.request(
      `wallets/${walletId}/monthly-overview/items?month=${month}&page=${page}&size=${size}`,
    );
  }

  private isUnrefreshedAuthPath(path: string): boolean {
    const clean = path.replace(/^\//, '');
    return (
      clean === 'auth/login' ||
      clean === 'auth/register' ||
      clean === 'auth/refresh' ||
      clean === 'auth/logout' ||
      clean === 'auth/csrf'
    );
  }

  private url(path: string): string {
    const origin = globalThis.location?.origin ?? 'http://localhost';
    const relative = path.replace(/^\/api\/v1\//, '').replace(/^\//, '');
    return new URL(relative, new URL(this.base, origin)).toString();
  }

  private async toApiError(response: Response): Promise<ApiError> {
    const correlationId = response.headers.get('X-Correlation-ID');
    try {
      const body = (await response.json()) as ApiProblem;
      return new ApiError(
        {
          ...body,
          status: body.status ?? response.status,
          title: body.title ?? response.statusText,
        },
        correlationId,
      );
    } catch {
      return new ApiError(
        { status: response.status, title: response.statusText },
        correlationId,
      );
    }
  }
}

import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { ApiClient } from './api-client.service';
import {
  GOAL_CODES,
  centsToDecimal,
  decimalToCents,
  displayNameFromEmail,
  goalCodeToIndex,
  lastDayOfMonth,
  strongEtag,
  todayInZone,
  translateApiError,
} from './api-mappers';
import {
  BankAccountDto,
  CardDetailDto,
  CardInvoiceDetailDto,
  CashTransactionDto,
  CategoryDto,
  MonthlyOverviewDto,
  SubcategoryDto,
  TransactionSeriesDto,
  TransferDto,
  UserProfileDto,
} from './api-types';
import { DemoModeService } from './demo-mode.service';
import { DEMO_DATE, onMonth, shiftMonth, sum } from './format';
import {
  Account,
  CardPayment,
  CardPurchase,
  Category,
  CreditCard,
  Invoice,
  Member,
  PriceAlertItem,
  Transaction,
  TxMode,
  Wallet,
} from './models';
import { PeriodService } from './period.service';
import { seedWallets } from './seed';

const STORAGE_KEY = 'orbita-angular-v1';
const ACTIVE_WALLET_SESSION_KEY = 'orbita-active-wallet-id';

interface PersistedState {
  wallets: Wallet[];
  active: string;
}

interface SeriesCacheEntry {
  seriesId: string;
  mode: Exclude<TxMode, 'single'>;
  count: number | null;
  frequency: number | null;
  cat: string;
  sub: string;
  subId: string | null;
  goal: number | null;
  account: string;
  raiseDate?: string;
  raiseAmount?: number;
  version: number;
  etag: string;
  occurrenceIndexByTxId: Map<string, number>;
}

function emptyWallet(): Wallet {
  return {
    id: '',
    name: 'Carregando carteira...',
    role: 'Admin',
    goals: [0, 0, 0, 0, 0, 100],
    categories: [],
    accounts: [],
    members: [],
    tx: [],
    cards: [],
    zoneId: 'America/Sao_Paulo',
    totalBalance: 0,
    alerts: [],
  };
}

/**
 * Estado central das carteiras:
 * - Modo integrado (padrao): sincronizado com a Carteira API (/api/v1), sem persistir dados financeiros em localStorage.
 * - Modo demonstracao explicito (?demo=1): fixtures locais deterministicas.
 */
@Injectable({ providedIn: 'root' })
export class WalletStore {
  private readonly demo = inject(DemoModeService);
  private readonly api = inject(ApiClient);
  private readonly periodService = inject(PeriodService);

  private readonly state = signal<PersistedState>(this.loadInitialState());
  private readonly overviews = signal<Record<string, MonthlyOverviewDto>>({});
  private currentUser: UserProfileDto | null = null;
  private loadedPeriod = '';
  private loadedWalletId = '';

  private readonly seriesCache = new Map<string, SeriesCacheEntry>();
  private readonly settlementByTx = new Map<string, string>();

  readonly loading = signal(false);
  readonly loadError = signal('');
  readonly initialized = signal(false);

  readonly wallets = computed(() => this.state().wallets);
  readonly wallet = computed<Wallet>(
    () =>
      this.state().wallets.find((w) => w.id === this.state().active) ??
      this.state().wallets[0] ??
      emptyWallet(),
  );
  readonly isAdmin = computed(() => this.wallet().role === 'Admin');

  constructor() {
    effect(() => {
      const period = this.periodService.period();
      if (this.demo.isDemo() || !this.initialized()) return;
      const activeId = this.wallet().id;
      if (!activeId) return;
      if (period !== this.loadedPeriod || activeId !== this.loadedWalletId) {
        void this.refreshPeriodOnly(activeId, period);
      }
    });
  }

  private loadInitialState(): PersistedState {
    if (!this.demo.isDemo()) {
      return { wallets: [emptyWallet()], active: '' };
    }
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as PersistedState | null;
      if (stored?.wallets?.length) return stored;
    } catch {
      /* usa fixtures */
    }
    return { wallets: seedWallets(), active: 'personal' };
  }

  /** Persiste e notifica leitores no modo demonstracao; no modo integrado apenas propaga sinal em memoria. */
  commit(): void {
    const next = structuredClone(this.state());
    if (this.demo.isDemo()) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* armazenamento indisponivel */
      }
    }
    this.state.set(next);
  }

  setActive(id: string): void {
    if (this.demo.isDemo()) {
      this.state.update((s) => ({ ...s, active: id }));
      this.commit();
      return;
    }
    if (!id || id === this.state().active) return;
    try {
      sessionStorage.setItem(ACTIVE_WALLET_SESSION_KEY, id);
    } catch {
      /* ignorado */
    }
    this.state.update((s) => ({ ...s, active: id }));
    void this.refreshActiveWallet();
  }

  removeActiveWallet(): boolean {
    const s = this.state();
    if (s.wallets.length <= 1) return false;
    const wallets = s.wallets.filter((w) => w.id !== s.active);
    this.state.set({ wallets, active: wallets[0].id });
    this.commit();
    return true;
  }

  reset(): void {
    if (this.demo.isDemo()) {
      this.state.set({ wallets: seedWallets(), active: 'personal' });
      this.commit();
      return;
    }
    this.clearRemote();
  }

  clearRemote(): void {
    this.currentUser = null;
    this.loadedPeriod = '';
    this.loadedWalletId = '';
    this.initialized.set(false);
    this.loading.set(false);
    this.loadError.set('');
    this.overviews.set({});
    this.seriesCache.clear();
    this.settlementByTx.clear();
    this.state.set({ wallets: [emptyWallet()], active: '' });
  }

  // ---- Bootstrap e sincronizacao HTTP (modo integrado) ----
  async bootstrapForUser(user: UserProfileDto): Promise<void> {
    if (this.demo.isDemo()) return;
    this.currentUser = user;
    this.loading.set(true);
    this.loadError.set('');
    try {
      let walletDtos = await this.api.fetchAllPages((p, s) => this.api.listWallets(p, s, false));
      if (!walletDtos.length) {
        const created = await this.api.createWallet('Carteira pessoal', 'America/Sao_Paulo');
        walletDtos = [created.data];
      }
      let storedActive = '';
      try {
        storedActive = sessionStorage.getItem(ACTIVE_WALLET_SESSION_KEY) ?? '';
      } catch {
        /* ignorado */
      }
      const activeId = walletDtos.some((w) => w.id === storedActive)
        ? storedActive
        : walletDtos[0].id;
      try {
        sessionStorage.setItem(ACTIVE_WALLET_SESSION_KEY, activeId);
      } catch {
        /* ignorado */
      }

      const shells: Wallet[] = walletDtos.map((dto) => ({
        ...emptyWallet(),
        id: dto.id,
        name: dto.name,
        ownerId: dto.ownerId,
        zoneId: dto.zoneId,
        version: dto.version,
        etag: strongEtag(null, dto.version),
        role: dto.ownerId === user.id ? 'Admin' : 'Membro',
      }));
      this.state.set({ wallets: shells, active: activeId });
      const activeDto = walletDtos.find((w) => w.id === activeId) ?? walletDtos[0];
      this.periodService.syncZone(activeDto.zoneId);
      await this.refreshActiveWallet(this.periodService.period());
      this.initialized.set(true);
    } catch (err) {
      this.loadError.set(translateApiError(err, 'Não foi possível carregar sua carteira na API.'));
      throw err;
    } finally {
      this.loading.set(false);
    }
  }

  async retryLoad(): Promise<void> {
    if (this.currentUser) {
      await this.bootstrapForUser(this.currentUser);
    }
  }

  async reloadWalletListAndActive(): Promise<void> {
    if (this.demo.isDemo() || !this.currentUser) return;
    await this.bootstrapForUser(this.currentUser);
  }

  async refreshActiveWallet(period = this.periodService.period()): Promise<void> {
    if (this.demo.isDemo()) return;
    const walletId = this.state().active;
    const user = this.currentUser;
    if (!walletId || !user) return;

    this.loading.set(true);
    this.loadError.set('');
    try {
      const [
        walletMeta,
        firstAccountsPage,
        categoryDtos,
        targetsMeta,
        memberDtos,
        cardDtos,
        alertDtos,
      ] = await Promise.all([
        this.api.getWallet(walletId),
        this.api.listBankAccounts(walletId, 0, 100, false),
        this.api.fetchAllPages((p, s) => this.api.listCategories(walletId, p, s, false)),
        this.api.getBudgetTargets(walletId),
        this.api.fetchAllPages((p, s) => this.api.listWalletMembers(walletId, p, s)),
        this.api.listCards(walletId),
        this.api.listActiveAlerts(walletId),
      ]);

      const allAccountDtos: BankAccountDto[] = [...firstAccountsPage.items];
      let accPage = 1;
      while (allAccountDtos.length < firstAccountsPage.total && accPage < 50) {
        const nextAcc = await this.api.listBankAccounts(walletId, accPage, 100, false);
        if (!nextAcc.items.length) break;
        allAccountDtos.push(...nextAcc.items);
        accPage++;
      }

      const subLists = await Promise.all(
        categoryDtos.map((cat) =>
          this.api.fetchAllPages((p, s) => this.api.listSubcategories(walletId, cat.id, p, s, false)),
        ),
      );
      const categories = categoryDtos.map((cat, idx) => this.mapCategory(cat, subLists[idx]));

      const cardDetails = await Promise.all(
        cardDtos.map((card) => this.api.getCard(walletId, card.id)),
      );
      const cards = cardDetails.map((detail) => this.mapCardDetail(detail.data, detail.etag, categories));

      const alerts = await this.resolveAlerts(walletId, alertDtos);
      const accounts = allAccountDtos.map((a) => this.mapAccount(a));
      const goals = this.mapGoals(targetsMeta.data.targets);
      const isOwner = walletMeta.data.ownerId === user.id;
      const members = this.mapMembers(walletMeta.data.ownerId, user, memberDtos);

      const periodData = await this.fetchPeriodBundle(walletId, period, categories);

      this.overviews.update((prev) => ({ ...prev, ...periodData.overviews }));
      this.loadedWalletId = walletId;
      this.loadedPeriod = period;

      const updated: Wallet = {
        id: walletMeta.data.id,
        name: walletMeta.data.name,
        ownerId: walletMeta.data.ownerId,
        zoneId: walletMeta.data.zoneId,
        role: isOwner ? 'Admin' : 'Membro',
        version: walletMeta.data.version,
        etag: strongEtag(walletMeta.etag, walletMeta.data.version),
        goals,
        goalsVersion: targetsMeta.data.version,
        goalsEtag: strongEtag(targetsMeta.etag, targetsMeta.data.version),
        categories,
        accounts,
        totalBalance: decimalToCents(firstAccountsPage.walletBalance),
        members,
        tx: periodData.transactions,
        cards,
        alerts,
      };

      this.periodService.syncZone(updated.zoneId ?? 'America/Sao_Paulo');
      this.state.update((s) => ({
        ...s,
        wallets: s.wallets.map((w) => (w.id === walletId ? updated : w)),
      }));
    } catch (err) {
      this.loadError.set(translateApiError(err, 'Falha ao atualizar os dados da carteira.'));
    } finally {
      this.loading.set(false);
    }
  }

  async refreshPeriodOnly(walletId: string, period: string): Promise<void> {
    if (this.demo.isDemo() || !walletId) return;
    this.loading.set(true);
    this.loadError.set('');
    try {
      const categories = this.wallet().categories;
      const periodData = await this.fetchPeriodBundle(walletId, period, categories);
      this.overviews.update((prev) => ({ ...prev, ...periodData.overviews }));
      this.loadedWalletId = walletId;
      this.loadedPeriod = period;
      this.state.update((s) => ({
        ...s,
        wallets: s.wallets.map((w) =>
          w.id === walletId ? { ...w, tx: periodData.transactions } : w,
        ),
      }));
    } catch (err) {
      this.loadError.set(translateApiError(err, 'Falha ao carregar movimentações do período.'));
    } finally {
      this.loading.set(false);
    }
  }

  async ensureCardInvoice(cardId: string, closingMonth: string): Promise<void> {
    if (this.demo.isDemo()) return;
    const walletId = this.wallet().id;
    const card = this.findCard(cardId);
    if (!walletId || !card || card.invoicesByClosing?.[closingMonth]) return;
    try {
      const detail = await this.api.getCardInvoice(walletId, cardId, closingMonth);
      const mapped = this.mapInvoiceDetail(detail, this.wallet().categories);
      this.state.update((s) => ({
        ...s,
        wallets: s.wallets.map((w) =>
          w.id !== walletId
            ? w
            : {
                ...w,
                cards: w.cards.map((c) =>
                  c.id !== cardId
                    ? c
                    : {
                        ...c,
                        invoicesByClosing: { ...(c.invoicesByClosing ?? {}), [closingMonth]: mapped },
                        invoicesByDue: mapped.dueMonth
                          ? { ...(c.invoicesByDue ?? {}), [mapped.dueMonth]: mapped }
                          : c.invoicesByDue,
                      },
                ),
              },
        ),
      }));
    } catch {
      /* ciclo vazio calculado localmente */
    }
  }

  registerSeries(
    dto: TransactionSeriesDto,
    etagHeader: string | null,
    meta: {
      cat?: string;
      sub?: string;
      subId?: string | null;
      goal?: number | null;
      account?: string;
      frequency?: number | null;
      raiseDate?: string;
      raiseAmount?: number;
    } = {},
  ): void {
    const prev = this.seriesCache.get(dto.id);
    const occMap = new Map<string, number>(prev?.occurrenceIndexByTxId ?? []);
    for (const occ of dto.occurrences) {
      if (occ.id) occMap.set(occ.id, occ.index);
    }
    this.seriesCache.set(dto.id, {
      seriesId: dto.id,
      mode: dto.mode === 'INSTALLMENTS' ? 'installment' : 'repeat',
      count: dto.count,
      frequency: meta.frequency ?? prev?.frequency ?? 1,
      cat: meta.cat ?? prev?.cat ?? '',
      sub: meta.sub ?? prev?.sub ?? '',
      subId: meta.subId !== undefined ? meta.subId : (prev?.subId ?? null),
      goal: meta.goal !== undefined ? meta.goal : (prev?.goal ?? null),
      account: meta.account ?? prev?.account ?? '',
      raiseDate: meta.raiseDate ?? prev?.raiseDate,
      raiseAmount: meta.raiseAmount ?? prev?.raiseAmount,
      version: dto.version,
      etag: strongEtag(etagHeader, dto.version),
      occurrenceIndexByTxId: occMap,
    });
  }

  registerSettlement(transactionId: string, settlementId: string): void {
    this.settlementByTx.set(transactionId, settlementId);
  }

  async resolveSettlementId(transactionId: string, accountId?: string): Promise<string | undefined> {
    const cached = this.settlementByTx.get(transactionId);
    if (cached) return cached;
    const walletId = this.wallet().id;
    if (!walletId) return undefined;
    const accountsToCheck = accountId
      ? [accountId]
      : this.wallet().accounts.map((a) => a.id);
    for (const accId of accountsToCheck) {
      try {
        const entries = await this.api.fetchAllPages((p, s) =>
          this.api.listBankEntries(walletId, accId, { page: p, size: s }),
        );
        const match = entries
          .filter((e) => e.entryType.includes('SETTLEMENT') && !e.entryType.includes('REVERS'))
          .at(-1);
        if (match && entries.some((e) => e.referenceId === transactionId)) {
          return match.referenceId;
        }
      } catch {
        /* ignora conta inacessivel */
      }
    }
    return undefined;
  }

  monthlyOverview(month: string): MonthlyOverviewDto | undefined {
    return this.overviews()[month];
  }

  // ---- Consultas de dominio ----
  catName(key: string): string {
    return this.wallet().categories.find((c) => c.id === key)?.name || '—';
  }
  accountName(key: string | undefined): string {
    return this.wallet().accounts.find((a) => a.id === key)?.name || '—';
  }
  findCard(key: string): CreditCard | undefined {
    return this.wallet().cards.find((c) => c.id === key);
  }
  findTx(key: string): Transaction | undefined {
    return this.wallet().tx.find((t) => t.id === key);
  }

  status(row: Pick<Transaction, 'paidAt' | 'due' | 'overdue' | 'statusCode'>): 'paid' | 'late' | 'pending' {
    if (row.statusCode === 'SETTLED' || row.paidAt) return 'paid';
    if (!this.demo.isDemo() && row.overdue !== undefined) {
      return row.overdue ? 'late' : 'pending';
    }
    const refDate = this.demo.isDemo()
      ? DEMO_DATE
      : todayInZone(this.wallet().zoneId ?? 'America/Sao_Paulo');
    return row.due < refDate ? 'late' : 'pending';
  }

  invoice(card: CreditCard, month: string): Invoice {
    if (!this.demo.isDemo()) {
      const remote = card.invoicesByClosing?.[month] ?? card.invoicesByDue?.[month];
      if (remote) return remote;
    }
    const purchases = card.purchases.filter((p) => p.month === month);
    const payments = card.payments.filter((p) => p.month === month);
    const total = sum(purchases.map((p) => p.amount));
    const paid = sum(payments.map((p) => p.amount));
    const due = onMonth(month, card.due);
    const close =
      card.closing > card.due
        ? onMonth(shiftMonth(month, -1), card.closing)
        : onMonth(month, card.closing);
    const refDate = this.demo.isDemo()
      ? DEMO_DATE
      : todayInZone(this.wallet().zoneId ?? 'America/Sao_Paulo');
    return {
      purchases,
      payments,
      total,
      paid,
      open: Math.max(0, total - paid),
      due,
      close,
      closingMonth: month,
      dueMonth: due.slice(0, 7),
      label:
        total > 0 && paid >= total
          ? 'Paga'
          : paid > 0
            ? 'Paga parcialmente'
            : refDate >= close
              ? 'Fechada'
              : 'Aberta',
    };
  }

  invoiceForDueMonth(card: CreditCard, dueMonth: string): Invoice {
    if (!this.demo.isDemo() && card.invoicesByDue) {
      return card.invoicesByDue[dueMonth] ?? this.emptyCalculatedInvoice(card, dueMonth);
    }
    return this.invoice(card, dueMonth);
  }

  private emptyCalculatedInvoice(card: CreditCard, dueMonth: string): Invoice {
    const due = onMonth(dueMonth, card.due);
    const closingMonth = card.closing > card.due ? shiftMonth(dueMonth, -1) : dueMonth;
    const close = onMonth(closingMonth, card.closing);
    const refDate = todayInZone(this.wallet().zoneId ?? 'America/Sao_Paulo');
    return {
      purchases: [],
      payments: [],
      total: 0,
      paid: 0,
      open: 0,
      due,
      close,
      closingMonth,
      dueMonth,
      label: refDate >= close ? 'Fechada' : 'Aberta',
    };
  }

  creditUsed(card: CreditCard): number {
    if (!this.demo.isDemo() && card.usedLimit !== undefined) {
      return card.usedLimit;
    }
    return sum([...new Set(card.purchases.map((p) => p.month))].map((m) => this.invoice(card, m).open));
  }

  balance(account: Account, through = '9999-12-31'): number {
    if (!this.demo.isDemo() && through === '9999-12-31' && account.currentBalance !== undefined) {
      return account.currentBalance;
    }
    const w = this.wallet();
    const rows = w.tx.filter((r) => r.paidAt && r.paidAt <= through);
    const movements = sum(
      rows.map((row) => {
        const debit = row.account === account.id;
        if (row.type === 'transfer') {
          return (row.destination === account.id ? row.amount : 0) - (debit ? row.amount : 0);
        }
        return debit ? (row.type === 'in' ? row.amount : -row.amount) : 0;
      }),
    );
    const cardPayments = sum(
      w.cards.flatMap((c) =>
        c.payments.filter((p) => p.account === account.id && p.date <= through).map((p) => p.amount),
      ),
    );
    return account.initial + movements - cardPayments;
  }

  totalBalance(): number {
    if (!this.demo.isDemo() && this.wallet().totalBalance !== undefined) {
      return this.wallet().totalBalance!;
    }
    return sum(this.wallet().accounts.map((a) => this.balance(a)));
  }

  summary(month: string) {
    const w = this.wallet();
    const rows = w.tx.filter((r) => r.due.startsWith(month));
    if (!this.demo.isDemo()) {
      const ov = this.overviews()[month];
      if (ov) {
        const incoming = decimalToCents(ov.plannedIncome);
        const outgoing = decimalToCents(ov.plannedExpenseWithProjections);
        const balanceAtDate = decimalToCents(ov.balanceTotal);
        const openIncome = sum(
          rows
            .filter((r) => r.type === 'in' && !r.paidAt)
            .map((r) => r.remainingAmount ?? r.amount),
        );
        const openExpense = decimalToCents(ov.openCashExpense) + decimalToCents(ov.openInvoices);
        const predicted = balanceAtDate + openIncome - openExpense;
        return { rows, incoming, outgoing, predicted };
      }
    }
    const incoming = sum(rows.filter((r) => r.type === 'in').map((r) => r.amount));
    const invoices = w.cards.map((c) => this.invoice(c, month));
    const outgoing =
      sum(rows.filter((r) => r.type === 'out').map((r) => r.amount)) + sum(invoices.map((b) => b.total));
    const baseline = sum(w.accounts.map((a) => this.balance(a, onMonth(month, 31))));
    const predicted =
      baseline +
      sum(
        rows
          .filter((r) => !r.paidAt && r.type !== 'transfer')
          .map((r) => (r.type === 'in' ? r.amount : -r.amount)),
      ) -
      sum(invoices.map((b) => b.open));
    return { rows, incoming, outgoing, predicted };
  }

  // ---- Mapeadores internos DTO -> UI ----
  private mapCategory(cat: CategoryDto, subs: SubcategoryDto[]): Category {
    const activeSubs = subs.filter((s) => !s.archived);
    return {
      id: cat.id,
      name: cat.name,
      subs: activeSubs.map((s) => s.name),
      subItems: activeSubs.map((s) => ({
        id: s.id,
        name: s.name,
        version: s.version,
        etag: strongEtag(null, s.version),
      })),
      version: cat.version,
      etag: strongEtag(null, cat.version),
    };
  }

  private mapAccount(dto: BankAccountDto): Account {
    return {
      id: dto.id,
      name: dto.name,
      kind: 'Conta ativa',
      initial: decimalToCents(dto.openingBalance),
      openingDate: dto.openingDate,
      currentBalance: decimalToCents(dto.currentBalance),
      negativeBalance: dto.negativeBalance,
      status: dto.status,
      version: dto.version,
      etag: strongEtag(null, dto.version),
    };
  }

  private mapGoals(targets: { code: string; percentage: string }[]): number[] {
    return GOAL_CODES.map((code) => {
      const found = targets.find((t) => t.code === code);
      return found ? Math.round(Number(found.percentage)) : 0;
    });
  }

  private mapMembers(
    ownerId: string,
    currentUser: UserProfileDto,
    members: { userId: string; email: string }[],
  ): Member[] {
    const ownerRow: Member =
      ownerId === currentUser.id
        ? {
            id: 'me',
            name: currentUser.email,
            email: currentUser.email,
            role: 'Admin',
          }
        : {
            id: ownerId,
            name: 'Administrador da carteira',
            role: 'Admin',
          };
    const others: Member[] = members.map((m) => ({
      id: m.userId === currentUser.id ? 'me' : m.userId,
      name: m.email,
      email: m.email,
      role: 'Membro',
    }));
    return [ownerRow, ...others];
  }

  private mapCardDetail(
    dto: CardDetailDto,
    etag: string | null,
    categories: Category[],
  ): CreditCard {
    const invoicesByClosing: Record<string, Invoice> = {};
    const invoicesByDue: Record<string, Invoice> = {};
    const allPurchases: CardPurchase[] = [];
    const allPayments: CardPayment[] = [];

    for (const invDetail of dto.invoices) {
      const mapped = this.mapInvoiceDetail(invDetail, categories);
      invoicesByClosing[invDetail.invoice.closingMonth] = mapped;
      invoicesByDue[invDetail.invoice.dueMonth] = mapped;
      allPurchases.push(...mapped.purchases);
      allPayments.push(...mapped.payments);
    }

    return {
      id: dto.id,
      name: dto.name,
      brand: 'Cartão de crédito',
      digits: '',
      limit: decimalToCents(dto.creditLimit),
      usedLimit: decimalToCents(dto.usedLimit),
      availableLimit: decimalToCents(dto.availableLimit),
      overLimit: dto.overLimit,
      configurationEffectiveFrom: dto.configurationEffectiveFrom,
      closing: dto.closingDay,
      due: dto.dueDay,
      account: '',
      version: dto.version,
      etag: strongEtag(etag, dto.version),
      purchases: allPurchases,
      payments: allPayments,
      invoicesByClosing,
      invoicesByDue,
    };
  }

  private mapInvoiceDetail(
    detail: CardInvoiceDetailDto,
    categories: Category[],
  ): Invoice {
    const inv = detail.invoice;
    const total = decimalToCents(inv.confirmedTotal);
    const open = decimalToCents(inv.openBalance);
    const paid = Math.max(0, total - open);

    const purchases: CardPurchase[] = detail.purchases.map((p) => {
      const cat = categories.find((c) => c.id === p.categoryId);
      const subName = cat?.subItems?.find((s) => s.id === p.subcategoryId)?.name;
      return {
        id: p.id,
        title: p.description,
        amount: decimalToCents(p.amount),
        date: p.purchaseDate,
        month: inv.closingMonth,
        closingMonth: inv.closingMonth,
        cat: p.categoryId ?? '',
        sub: subName,
        subId: p.subcategoryId,
        goal: goalCodeToIndex(p.goalCode) ?? 0,
        part: p.installments > 1 ? `${p.installmentNumber}/${p.installments}` : undefined,
        version: p.version,
        etag: strongEtag(null, p.version),
      };
    });

    const payments: CardPayment[] = detail.payments
      .filter((pay) => !pay.reversed)
      .map((pay) => ({
        id: pay.id,
        month: inv.closingMonth,
        amount: decimalToCents(pay.amount),
        account: pay.accountId,
        date: pay.effectiveDate,
        reversed: pay.reversed,
      }));

    const label =
      inv.paymentStatus === 'PAID'
        ? 'Paga'
        : inv.paymentStatus === 'PARTIAL'
          ? 'Paga parcialmente'
          : inv.cycleStatus === 'CLOSED'
            ? 'Fechada'
            : 'Aberta';

    return {
      purchases,
      payments,
      total,
      paid,
      open,
      due: inv.dueDate,
      close: inv.closingDate,
      closingMonth: inv.closingMonth,
      dueMonth: inv.dueMonth,
      cycleStatus: inv.cycleStatus,
      paymentStatus: inv.paymentStatus,
      overdue: inv.overdue,
      label,
    };
  }

  private async resolveAlerts(
    walletId: string,
    alerts: {
      id: string;
      seriesId: string;
      firstOccurrenceDate: string;
      previousAmount: string;
      newAmount: string;
    }[],
  ): Promise<PriceAlertItem[]> {
    if (!alerts.length) return [];
    const items = await Promise.all(
      alerts.map(async (alert) => {
        let title = 'Recorrência';
        try {
          const seriesMeta = await this.api.getTransactionSeries(walletId, alert.seriesId);
          this.registerSeries(seriesMeta.data, seriesMeta.etag, {
            raiseDate: alert.firstOccurrenceDate,
            raiseAmount: decimalToCents(alert.newAmount),
          });
          title = seriesMeta.data.description;
        } catch {
          /* usa fallback */
        }
        return {
          id: alert.id,
          seriesId: alert.seriesId,
          title,
          amount: decimalToCents(alert.previousAmount),
          raiseAmount: decimalToCents(alert.newAmount),
          raiseDate: alert.firstOccurrenceDate,
        };
      }),
    );
    return items;
  }

  private async fetchPeriodBundle(
    walletId: string,
    period: string,
    categories: Category[],
  ): Promise<{
    overviews: Record<string, MonthlyOverviewDto>;
    transactions: Transaction[];
  }> {
    const months = Array.from({ length: 6 }, (_, i) => shiftMonth(period, i - 5));
    const existingOverviews = this.overviews();
    const monthsToFetch = months.filter((m) => m === period || !existingOverviews[m]);

    const from = `${period}-01`;
    const to = lastDayOfMonth(period);

    const [fetchedOverviews, cashDtos, overviewItems, transferDtos] = await Promise.all([
      Promise.all(monthsToFetch.map((m) => this.api.getMonthlyOverview(walletId, m))),
      this.api.fetchAllPages((p, s) =>
        this.api.listTransactions(walletId, { plannedFrom: from, plannedTo: to, page: p, size: s }),
      ),
      this.api.fetchAllPages((p, s) => this.api.listMonthlyOverviewItems(walletId, period, p, s)),
      this.api.fetchAllPages((p, s) => this.api.listTransfers(walletId, p, s)),
    ]);

    const overviewMap: Record<string, MonthlyOverviewDto> = {};
    for (const ov of fetchedOverviews) {
      overviewMap[ov.month] = ov;
    }

    const materialized = cashDtos
      .filter((tx) => tx.status !== 'CANCELLED')
      .map((tx) => this.mapCashTransaction(tx, categories));

    const forecastItems = overviewItems.filter((item) => item.kind === 'CASH_SERIES_FORECAST');
    const seriesIds = [
      ...new Set(
        forecastItems
          .map((item) => /\/transaction-series\/([^/?]+)/.exec(item.detailPath)?.[1] ?? '')
          .filter(Boolean),
      ),
    ];

    const seriesDetails = await Promise.all(
      seriesIds.map(async (sid) => {
        const res = await this.api.getTransactionSeries(walletId, sid, { from, to });
        this.registerSeries(res.data, res.etag);
        return res;
      }),
    );

    const materializedIds = new Set(materialized.map((t) => t.id));
    const projectedRows: Transaction[] = [];
    for (const sMeta of seriesDetails) {
      const sDto = sMeta.data;
      const cached = this.seriesCache.get(sDto.id);
      for (const occ of sDto.occurrences) {
        if (occ.cancelled) continue;
        if (!occ.plannedDate.startsWith(period)) continue;
        if (occ.id && materializedIds.has(occ.id)) continue;
        projectedRows.push({
          id: occ.id ?? `forecast:${sDto.id}:${occ.index}`,
          type: sDto.type === 'INCOME' ? 'in' : 'out',
          title: sDto.description,
          amount: decimalToCents(occ.amount),
          remainingAmount: decimalToCents(occ.amount),
          settledAmount: 0,
          due: occ.plannedDate,
          paidAt: null,
          account: cached?.account ?? '',
          cat: cached?.cat ?? '',
          sub: cached?.sub ?? '',
          subId: cached?.subId ?? null,
          goal: cached?.goal ?? null,
          mode: sDto.mode === 'INSTALLMENTS' ? 'installment' : 'repeat',
          part:
            sDto.mode === 'INSTALLMENTS' && sDto.count
              ? `${occ.index}/${sDto.count}`
              : undefined,
          count: sDto.count ?? undefined,
          frequency: cached?.frequency ?? 1,
          series: sDto.id,
          raiseDate: cached?.raiseDate,
          raiseAmount: cached?.raiseAmount,
          projected: true,
          occurrenceIndex: occ.index,
          seriesVersion: sDto.version,
          seriesEtag: strongEtag(sMeta.etag, sDto.version),
          statusCode: 'PENDING',
          overdue: occ.plannedDate < todayInZone(this.wallet().zoneId ?? 'America/Sao_Paulo'),
        });
      }
    }

    const transfers = transferDtos
      .filter((t) => !t.reversed && t.effectiveDate.startsWith(period))
      .map((t) => this.mapTransfer(t));

    return {
      overviews: overviewMap,
      transactions: [...materialized, ...projectedRows, ...transfers],
    };
  }

  private mapCashTransaction(dto: CashTransactionDto, categories: Category[]): Transaction {
    const cat = categories.find((c) => c.id === dto.categoryId);
    const subName = cat?.subItems?.find((s) => s.id === dto.subcategoryId)?.name;

    let seriesInfo: { entry: SeriesCacheEntry; index: number } | undefined;
    for (const entry of this.seriesCache.values()) {
      const idx = entry.occurrenceIndexByTxId.get(dto.id);
      if (idx !== undefined) {
        seriesInfo = { entry, index: idx };
        break;
      }
    }

    const mode: TxMode = seriesInfo ? seriesInfo.entry.mode : 'single';
    const part =
      seriesInfo?.entry.mode === 'installment' && seriesInfo.entry.count
        ? `${seriesInfo.index}/${seriesInfo.entry.count}`
        : undefined;

    return {
      id: dto.id,
      type: dto.type === 'INCOME' ? 'in' : 'out',
      title: dto.description,
      amount: decimalToCents(dto.amount),
      settledAmount: decimalToCents(dto.settledAmount),
      remainingAmount: decimalToCents(dto.remainingAmount),
      due: dto.plannedDate,
      paidAt: dto.status === 'SETTLED' ? (dto.settledDate ?? dto.lastSettlementDate ?? dto.plannedDate) : null,
      account: dto.suggestedAccountId ?? '',
      cat: dto.categoryId ?? '',
      sub: subName,
      subId: dto.subcategoryId ?? null,
      goal: goalCodeToIndex(dto.goalCode),
      mode,
      part,
      count: seriesInfo?.entry.count ?? undefined,
      frequency: seriesInfo?.entry.frequency ?? null,
      series: seriesInfo?.entry.seriesId,
      raiseDate: seriesInfo?.entry.raiseDate,
      raiseAmount: seriesInfo?.entry.raiseAmount,
      occurrenceIndex: seriesInfo?.index,
      seriesVersion: seriesInfo?.entry.version,
      seriesEtag: seriesInfo?.entry.etag,
      statusCode: dto.status,
      overdue: dto.overdue,
      projected: false,
      version: dto.version,
      etag: strongEtag(null, dto.version),
    };
  }

  private mapTransfer(dto: TransferDto): Transaction {
    return {
      id: dto.id,
      type: 'transfer',
      title: 'Transferência',
      amount: decimalToCents(dto.amount),
      due: dto.effectiveDate,
      paidAt: dto.effectiveDate,
      account: dto.sourceAccountId,
      destination: dto.destinationAccountId,
      cat: '',
      sub: '',
      goal: null,
      mode: 'single',
      reversed: dto.reversed,
      reversalDate: dto.reversalDate ?? null,
    };
  }

  /** Utilitario exposto para formatacao de valores e usuario atual. */
  readonly formatDecimal = centsToDecimal;
  currentUserDisplayName(): string {
    return this.currentUser ? displayNameFromEmail(this.currentUser.email) : 'Usuário';
  }
}

import { Injectable, computed, signal } from '@angular/core';
import { CreditCard, Invoice, Wallet, Account, Transaction } from './models';
import { DEMO_DATE, onMonth, shiftMonth, sum } from './format';
import { seedWallets } from './seed';

const STORAGE_KEY = 'orbita-angular-v1';

interface PersistedState {
  wallets: Wallet[];
  active: string;
}

/**
 * Estado simulado das carteiras. Ponto unico de troca para a futura integracao HTTP:
 * os servicos das funcionalidades dependem apenas desta API.
 */
@Injectable({ providedIn: 'root' })
export class WalletStore {
  private readonly state = signal<PersistedState>(this.load());

  readonly wallets = computed(() => this.state().wallets);
  readonly wallet = computed<Wallet>(
    () => this.state().wallets.find((w) => w.id === this.state().active) ?? this.state().wallets[0],
  );
  readonly isAdmin = computed(() => this.wallet().role === 'Admin');

  private load(): PersistedState {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as PersistedState | null;
      if (stored?.wallets?.length) return stored;
    } catch {
      /* usa fixtures */
    }
    return { wallets: seedWallets(), active: 'personal' };
  }

  /** Persiste e notifica leitores depois de mutar a carteira ativa. */
  commit(): void {
    const next = structuredClone(this.state());
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* armazenamento indisponivel */
    }
    this.state.set(next);
  }

  setActive(id: string): void {
    this.state.update((s) => ({ ...s, active: id }));
    this.commit();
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
    this.state.set({ wallets: seedWallets(), active: 'personal' });
    this.commit();
  }

  // ---- consultas de dominio ----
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

  status(row: Pick<Transaction, 'paidAt' | 'due'>): 'paid' | 'late' | 'pending' {
    return row.paidAt ? 'paid' : row.due < DEMO_DATE ? 'late' : 'pending';
  }

  invoice(card: CreditCard, month: string): Invoice {
    const purchases = card.purchases.filter((p) => p.month === month);
    const payments = card.payments.filter((p) => p.month === month);
    const total = sum(purchases.map((p) => p.amount));
    const paid = sum(payments.map((p) => p.amount));
    const due = onMonth(month, card.due);
    const close =
      card.closing > card.due
        ? onMonth(shiftMonth(month, -1), card.closing)
        : onMonth(month, card.closing);
    return {
      purchases, payments, total, paid, open: Math.max(0, total - paid), due, close,
      label: total > 0 && paid >= total ? 'Paga' : paid > 0 ? 'Paga parcialmente' : DEMO_DATE >= close ? 'Fechada' : 'Aberta',
    };
  }

  creditUsed(card: CreditCard): number {
    return sum([...new Set(card.purchases.map((p) => p.month))].map((m) => this.invoice(card, m).open));
  }

  balance(account: Account, through = '9999-12-31'): number {
    const w = this.wallet();
    const rows = w.tx.filter((r) => r.paidAt && r.paidAt <= through);
    const movements = sum(
      rows.map((row) => {
        const debit = row.account === account.id;
        if (row.type === 'transfer') return (row.destination === account.id ? row.amount : 0) - (debit ? row.amount : 0);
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
    return sum(this.wallet().accounts.map((a) => this.balance(a)));
  }

  summary(month: string) {
    const w = this.wallet();
    const rows = w.tx.filter((r) => r.due.startsWith(month));
    const incoming = sum(rows.filter((r) => r.type === 'in').map((r) => r.amount));
    const invoices = w.cards.map((c) => this.invoice(c, month));
    const outgoing =
      sum(rows.filter((r) => r.type === 'out').map((r) => r.amount)) + sum(invoices.map((b) => b.total));
    const baseline = sum(w.accounts.map((a) => this.balance(a, onMonth(month, 31))));
    const predicted =
      baseline +
      sum(rows.filter((r) => !r.paidAt && r.type !== 'transfer').map((r) => (r.type === 'in' ? r.amount : -r.amount))) -
      sum(invoices.map((b) => b.open));
    return { rows, incoming, outgoing, predicted };
  }
}

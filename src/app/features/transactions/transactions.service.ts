import { Injectable, computed, inject, signal } from '@angular/core';
import { PeriodService } from '../../core/period.service';
import { WalletStore } from '../../core/wallet.store';
import { TxFilters, TxRow } from '../../core/models';
import { DEMO_MONTH, newId } from '../../core/format';

export const FILTER_KEYS = ['search', 'status', 'type', 'account', 'goal'] as const;

/** Estado de interface e consultas de Movimentacoes (dados vem do WalletStore simulado). */
@Injectable({ providedIn: 'root' })
export class TransactionsService {
  private readonly store = inject(WalletStore);
  private readonly periodService = inject(PeriodService);

  readonly period = this.periodService.period;
  readonly filters = signal<TxFilters>({});
  private readonly selectedIds = signal<ReadonlySet<string>>(new Set());

  /** Movimentacoes do mes mais faturas de cartao consolidadas (sem somar a fatura duas vezes). */
  readonly rows = computed<TxRow[]>(() => {
    const period = this.period();
    const wallet = this.store.wallet();
    const bills: TxRow[] = wallet.cards.flatMap((card) => {
      const bill = this.store.invoice(card, period);
      return bill.total
        ? [{
            id: 'bill-' + card.id, card: card.id, type: 'out' as const, title: 'Fatura · ' + card.name,
            amount: bill.total, due: bill.due, paidAt: bill.open === 0 ? (bill.payments.at(-1)?.date ?? null) : null,
            account: card.account, cat: '', goal: null, mode: 'single' as const, bill,
          }]
        : [];
    });
    return [...this.store.summary(period).rows, ...bills].sort((a, b) => b.due.localeCompare(a.due));
  });

  readonly filteredRows = computed<TxRow[]>(() => {
    const f = this.filters();
    const query = (f.search ?? '').trim().toLocaleLowerCase('pt-BR');
    return this.rows().filter((row) => {
      const rowStatus = row.bill?.open === 0 ? 'paid' : this.store.status(row);
      const goals = row.bill ? row.bill.purchases.map((p) => String(p.goal)) : [String(row.goal)];
      return (
        (!query ||
          [row.title, this.store.catName(row.cat), row.sub, this.store.accountName(row.account)].some((v) =>
            v?.toLocaleLowerCase('pt-BR').includes(query),
          )) &&
        (!f.status || f.status === rowStatus) &&
        (!f.type || f.type === row.type) &&
        (!f.account || f.account === row.account || f.account === row.destination) &&
        (!f.goal || goals.includes(f.goal))
      );
    });
  });

  /** Totais do periodo conforme os filtros (fatura entra uma unica vez, sem somar suas compras). */
  readonly totals = computed(() => {
    const rows = this.filteredRows();
    const incoming = rows.filter((r) => r.type === 'in').reduce((t, r) => t + r.amount, 0);
    const outgoing = rows.filter((r) => r.type === 'out').reduce((t, r) => t + r.amount, 0);
    return { incoming, outgoing };
  });

  static selectable(row: TxRow): boolean {
    return !row.paidAt && row.type !== 'transfer';
  }

  readonly selectableIds = computed(() => new Set(this.filteredRows().filter(TransactionsService.selectable).map((r) => r.id)));
  /** Selecao coerente com filtros e mes visiveis. */
  readonly selected = computed(() => new Set([...this.selectedIds()].filter((id) => this.selectableIds().has(id))));
  readonly activeFilterCount = computed(
    () => FILTER_KEYS.filter((k) => this.filters()[k]).length + Number(this.period() !== DEMO_MONTH),
  );

  toggle(id: string, on: boolean): void {
    const next = new Set(this.selected());
    if (on) next.add(id);
    else next.delete(id);
    this.selectedIds.set(next);
  }
  toggleAll(on: boolean): void {
    this.selectedIds.set(on ? new Set(this.selectableIds()) : new Set());
  }
  clearSelection(): void {
    this.selectedIds.set(new Set());
  }

  setPeriod(period: string): void {
    if (period !== this.period()) this.clearSelection();
    this.periodService.period.set(period);
  }
  stepMonth(offset: number): void {
    this.periodService.step(offset);
    this.clearSelection();
  }
  apply(period: string, filters: TxFilters): void {
    this.setPeriod(period);
    this.filters.set(filters);
  }
  clearFilters(): void {
    this.apply(DEMO_MONTH, {});
  }

  /** Linhas elegiveis para confirmar (pagar/receber) a partir de um conjunto de linhas. */
  eligible(rows: TxRow[]): TxRow[] {
    return rows.filter((r) => !r.paidAt);
  }

  settle(ids: string[], date: string): { error?: string; count: number } {
    const rows = this.rows().filter((r) => ids.includes(r.id) && !r.paidAt);
    if (rows.some((r) => r.bill && !this.store.wallet().accounts.some((a) => a.id === r.account))) {
      return { error: 'Selecione uma conta no pagamento individual da fatura.', count: 0 };
    }
    for (const row of rows) {
      if (row.bill) {
        this.store.findCard(row.card!)!.payments.push({
          id: newId(), account: row.account, amount: row.bill.open, month: this.period(), date,
        });
      } else {
        this.store.findTx(row.id)!.paidAt = date;
      }
    }
    this.clearSelection();
    this.store.commit();
    return { count: rows.length };
  }
}

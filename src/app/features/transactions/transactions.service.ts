import { Injectable, computed, inject, signal } from '@angular/core';
import { ApiClient } from '../../core/api-client.service';
import { centsToDecimal, translateApiError } from '../../core/api-mappers';
import { DemoModeService } from '../../core/demo-mode.service';
import { newId } from '../../core/format';
import { TxFilters, TxRow } from '../../core/models';
import { PeriodService } from '../../core/period.service';
import { WalletStore } from '../../core/wallet.store';

export const FILTER_KEYS = ['search', 'status', 'type', 'account', 'goal'] as const;

export interface SettleBatchOptions {
  monthMode?: 'out' | 'in';
  fallbackAccountId?: string;
  idempotencyKey?: string;
}

/** Estado de interface, filtros e liquidacao em lote de Movimentacoes (integrado e demo). */
@Injectable({ providedIn: 'root' })
export class TransactionsService {
  private readonly store = inject(WalletStore);
  private readonly periodService = inject(PeriodService);
  private readonly demo = inject(DemoModeService);
  private readonly api = inject(ApiClient);

  readonly period = this.periodService.period;
  readonly filters = signal<TxFilters>({});
  private readonly selectedIds = signal<ReadonlySet<string>>(new Set());

  /** Movimentacoes do mes mais faturas de cartao consolidadas pelo mes de vencimento (sem somar a fatura duas vezes). */
  readonly rows = computed<TxRow[]>(() => {
    const period = this.period();
    const wallet = this.store.wallet();
    const bills: TxRow[] = wallet.cards.flatMap((card) => {
      const bill = this.store.invoiceForDueMonth(card, period);
      return bill.total
        ? [
            {
              id: 'bill-' + card.id,
              card: card.id,
              type: 'out' as const,
              title: 'Fatura · ' + card.name,
              amount: bill.total,
              due: bill.due,
              paidAt: bill.open === 0 ? (bill.payments.at(-1)?.date ?? bill.due) : null,
              account: card.account,
              cat: '',
              goal: null,
              mode: 'single' as const,
              bill,
            },
          ]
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
    return !row.paidAt && row.type !== 'transfer' && !row.projected;
  }

  readonly selectableIds = computed(() => new Set(this.filteredRows().filter(TransactionsService.selectable).map((r) => r.id)));
  /** Selecao coerente com filtros e mes visiveis. */
  readonly selected = computed(() => new Set([...this.selectedIds()].filter((id) => this.selectableIds().has(id))));
  readonly activeFilterCount = computed(
    () =>
      FILTER_KEYS.filter((k) => this.filters()[k]).length +
      Number(this.period() !== this.periodService.defaultMonth()),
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
    this.periodService.setPeriod(period);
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
    this.apply(this.periodService.defaultMonth(), {});
  }

  /** Linhas elegiveis para confirmar (pagar/receber) a partir de um conjunto de linhas. */
  eligible(rows: TxRow[]): TxRow[] {
    return rows.filter((r) => !r.paidAt && r.type !== 'transfer');
  }

  async settle(
    ids: string[],
    date: string,
    options: SettleBatchOptions = {},
  ): Promise<{ error?: string; count: number }> {
    const rows = this.rows().filter((r) => ids.includes(r.id) && !r.paidAt && r.type !== 'transfer');
    if (this.demo.isDemo()) {
      if (rows.some((r) => r.bill && !this.store.wallet().accounts.some((a) => a.id === r.account))) {
        return { error: 'Selecione uma conta no pagamento individual da fatura.', count: 0 };
      }
      for (const row of rows) {
        if (row.bill) {
          this.store.findCard(row.card!)!.payments.push({
            id: newId(),
            account: row.account,
            amount: row.bill.open,
            month: this.period(),
            date,
          });
        } else {
          this.store.findTx(row.id)!.paidAt = date;
        }
      }
      this.clearSelection();
      this.store.commit();
      return { count: rows.length };
    }

    const walletId = this.store.wallet().id;
    if (!walletId) return { error: 'Carteira não carregada.', count: 0 };
    const activeAccounts = this.store.wallet().accounts;
    if (!activeAccounts.length) {
      return { error: 'Cadastre ao menos uma conta bancária ativa antes de confirmar.', count: 0 };
    }

    const billRows = rows.filter((r) => !!r.bill && (r.bill.open ?? 0) > 0);
    const cashRows = rows.filter((r) => !r.bill);
    if (billRows.some((r) => !r.account && !options.fallbackAccountId)) {
      return { error: 'Selecione uma conta bancária para o pagamento.', count: 0 };
    }

    const defaultAccountId =
      options.fallbackAccountId ||
      cashRows.find((r) => r.account)?.account ||
      activeAccounts[0]?.id;
    if (!defaultAccountId) {
      return { error: 'Selecione uma conta bancária ativa.', count: 0 };
    }

    const baseKey = options.idempotencyKey ?? newId();
    let confirmedCount = 0;

    try {
      if (options.monthMode) {
        const apiType = options.monthMode === 'in' ? 'INCOME' : 'EXPENSE';
        const batchRes = await this.api.settleTransactionBatch(
          walletId,
          {
            type: apiType,
            month: this.period(),
            accountId: defaultAccountId,
            effectiveDate: date,
          },
          `${baseKey}:month:${apiType}`,
        );
        confirmedCount += batchRes.count;
      } else {
        const materializedCash = cashRows.filter((r) => !r.projected);
        const expenseRows = materializedCash.filter((r) => r.type === 'out');
        const incomeRows = materializedCash.filter((r) => r.type === 'in');

        if (expenseRows.length) {
          const overrides = expenseRows
            .filter((r) => r.account && r.account !== defaultAccountId)
            .map((r) => ({ id: r.id, accountId: r.account, effectiveDate: date }));
          const res = await this.api.settleTransactionBatch(
            walletId,
            {
              type: 'EXPENSE',
              ids: expenseRows.map((r) => r.id),
              accountId: defaultAccountId,
              effectiveDate: date,
              ...(overrides.length ? { overrides } : {}),
            },
            `${baseKey}:ids:EXPENSE`,
          );
          confirmedCount += res.count;
        }

        if (incomeRows.length) {
          const overrides = incomeRows
            .filter((r) => r.account && r.account !== defaultAccountId)
            .map((r) => ({ id: r.id, accountId: r.account, effectiveDate: date }));
          const res = await this.api.settleTransactionBatch(
            walletId,
            {
              type: 'INCOME',
              ids: incomeRows.map((r) => r.id),
              accountId: defaultAccountId,
              effectiveDate: date,
              ...(overrides.length ? { overrides } : {}),
            },
            `${baseKey}:ids:INCOME`,
          );
          confirmedCount += res.count;
        }
      }

      for (const billRow of billRows) {
        const closingMonth = billRow.bill!.closingMonth ?? this.period();
        await this.api.payCardInvoice(
          walletId,
          billRow.card!,
          closingMonth,
          {
            accountId: billRow.account || defaultAccountId,
            amount: centsToDecimal(billRow.bill!.open),
            effectiveDate: date,
          },
          `${baseKey}:bill:${billRow.card}:${closingMonth}`,
        );
        confirmedCount++;
      }

      this.clearSelection();
      await this.store.refreshActiveWallet(this.period());
      return { count: confirmedCount };
    } catch (err) {
      return { error: translateApiError(err, 'Não foi possível confirmar as movimentações.'), count: 0 };
    }
  }
}

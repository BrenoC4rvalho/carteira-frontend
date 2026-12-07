import { Injectable, inject } from '@angular/core';
import { WalletStore } from '../../core/wallet.store';
import { Transaction, TxType } from '../../core/models';
import { addMonths, newId, toCents } from '../../core/format';

/** Valores do formulario de movimentacao (modelo da tela, independente do futuro contrato HTTP). */
export interface MovementValues {
  type: Exclude<TxType, 'transfer'>;
  amount: number;
  due: string;
  title: string;
  account: string;
  cat: string;
  sub: string;
  goal: string;
  paid: boolean;
  mode: 'single' | 'installment' | 'repeat';
  count: number;
  frequency: string;
  raise: boolean;
  raiseMethod: 'date' | 'offset';
  raiseDate: string;
  raiseMonths: number;
  raiseAmount: number | null;
}

export type SaveResult =
  | { ok: true; message: string }
  | { ok: false; error: string }
  | { ok: 'scope'; commit: (scope: 'one' | 'future') => string };

@Injectable({ providedIn: 'root' })
export class MovementService {
  private readonly store = inject(WalletStore);

  /** Prévia "N × valor" de parcelas. */
  installmentPreview(amount: number | null, count: number | null, fmt: (cents: number) => string): string {
    const total = toCents(amount ?? 0);
    const n = Number(count);
    if (n >= 2 && total >= n) {
      const unit = Math.floor(total / n);
      const rest = total % n;
      return rest ? n - rest + ' × ' + fmt(unit) + ' + ' + rest + ' × ' + fmt(unit + 1) : n + ' × ' + fmt(unit);
    }
    return 'Informe o valor total e a quantidade.';
  }

  save(d: MovementValues, existingId?: string): SaveResult {
    const existing = existingId ? this.store.findTx(existingId) : undefined;
    if (!d.title.trim()) return { ok: false, error: 'Informe uma descrição.' };
    const mode = d.mode;
    const raiseDate =
      mode === 'repeat' && d.type === 'out' && d.raise
        ? d.raiseMethod === 'offset' ? addMonths(d.due, +d.raiseMonths) : d.raiseDate
        : '';
    const amount = toCents(d.amount);
    const raiseAmount = raiseDate ? toCents(d.raiseAmount ?? 0) : 0;
    const isRaisedOccurrence = !!existing?.raiseDate && existing.due >= existing.raiseDate;
    if (raiseDate && !isRaisedOccurrence && (raiseDate <= d.due || raiseAmount <= amount)) {
      return { ok: false, error: 'Informe uma data posterior e um novo valor maior que o valor atual.' };
    }
    if (mode === 'installment' && !existing && amount < +d.count) {
      return { ok: false, error: 'O valor total deve permitir ao menos R$ 0,01 por parcela.' };
    }
    const row: Transaction = {
      id: existing?.id || newId(), type: d.type, title: d.title.trim(), amount, due: d.due,
      paidAt: d.paid ? (existing?.paidAt && existing.due === d.due ? existing.paidAt : d.due) : null,
      account: d.account, destination: '', cat: d.cat, sub: d.sub,
      goal: d.type === 'out' ? +d.goal : null, mode,
      part: existing?.part, count: existing?.count,
      frequency: mode === 'repeat' ? +d.frequency : null, raiseDate, raiseAmount,
    };
    if (existing?.series && existing.mode === 'repeat') {
      return { ok: 'scope', commit: (scope) => this.commit(row, existing, scope === 'one' ? 'one' : 'future', d.count) };
    }
    return { ok: true, message: this.commit(row, existing, 'future', d.count) };
  }

  private commit(row: Transaction, existing: Transaction | undefined, scope: 'one' | 'future', count: number): string {
    const w = this.store.wallet();
    const entries = w.tx;
    if (existing) entries.splice(entries.indexOf(existing), 1);
    if (row.mode === 'installment' && !existing) {
      const n = +count;
      const unit = Math.floor(row.amount / n);
      const rest = row.amount % n;
      for (let i = 0; i < n; i++) {
        entries.push({
          ...row, id: newId(), due: addMonths(row.due, i), paidAt: i === 0 ? row.paidAt : null,
          amount: unit + (i < rest ? 1 : 0), part: i + 1 + '/' + n, count: n,
        });
      }
    } else {
      row.series = row.mode === 'repeat' ? (existing?.series || newId()) : undefined;
      entries.push(row);
      if (scope === 'future' && existing?.series) {
        w.tx = entries.filter((i) => i.id === row.id || i.series !== existing.series || i.due <= existing.due || i.paidAt);
      }
      if (row.mode === 'repeat' && scope === 'future') {
        const retained = new Set(w.tx.filter((i) => i.series === row.series).map((i) => i.due));
        const step = row.frequency || 1;
        for (let i = step; i <= 24; i += step) {
          const due = addMonths(row.due, i);
          if (!retained.has(due)) {
            w.tx.push({
              ...row, id: newId(), due, paidAt: null,
              amount: row.raiseDate && due >= row.raiseDate ? (row.raiseAmount ?? row.amount) : row.amount,
            });
          }
        }
      }
    }
    this.store.commit();
    return existing ? 'Movimentação atualizada.' : 'Movimentação criada.';
  }

  cancelInstallment(id: string): string {
    const w = this.store.wallet();
    w.tx = w.tx.filter((r) => r.id !== id);
    this.store.commit();
    return 'Parcela cancelada.';
  }
}

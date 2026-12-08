import { Injectable, inject } from '@angular/core';
import { ApiClient } from '../../core/api-client.service';
import {
  centsToDecimal,
  decimalToCents,
  goalIndexToCode,
  strongEtag,
  todayInZone,
  translateApiError,
} from '../../core/api-mappers';
import { ApiError } from '../../core/api-types';
import { DemoModeService } from '../../core/demo-mode.service';
import { addMonths, newId, toCents } from '../../core/format';
import { Transaction, TxType } from '../../core/models';
import { WalletStore } from '../../core/wallet.store';

/** Valores do formulario de movimentacao (modelo da tela). */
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

export type ActionResult = { ok: true; message: string } | { ok: false; error: string };

export type SaveResult =
  | { ok: true; message: string }
  | { ok: false; error: string }
  | { ok: 'scope'; commit: (scope: 'one' | 'future') => Promise<ActionResult> };

@Injectable({ providedIn: 'root' })
export class MovementService {
  private readonly store = inject(WalletStore);
  private readonly demo = inject(DemoModeService);
  private readonly api = inject(ApiClient);

  /** Previa "N x valor" de parcelas. */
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

  async save(d: MovementValues, existingId?: string, idempotencyKey?: string): Promise<SaveResult> {
    const existing = existingId ? this.store.findTx(existingId) : undefined;
    if (!d.title.trim()) return { ok: false, error: 'Informe uma descrição.' };
    const mode = d.mode;
    const raiseDate =
      mode === 'repeat' && d.type === 'out' && d.raise
        ? d.raiseMethod === 'offset'
          ? addMonths(d.due, +d.raiseMonths)
          : d.raiseDate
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

    if (this.demo.isDemo()) {
      const row: Transaction = {
        id: existing?.id || newId(),
        type: d.type,
        title: d.title.trim(),
        amount,
        due: d.due,
        paidAt: d.paid ? (existing?.paidAt && existing.due === d.due ? existing.paidAt : d.due) : null,
        account: d.account,
        destination: '',
        cat: d.cat,
        sub: d.sub,
        goal: d.type === 'out' ? +d.goal : null,
        mode,
        part: existing?.part,
        count: existing?.count,
        frequency: mode === 'repeat' ? +d.frequency : null,
        raiseDate,
        raiseAmount,
      };
      if (existing?.series && existing.mode === 'repeat') {
        return {
          ok: 'scope',
          commit: async (scope) => ({
            ok: true,
            message: this.commitDemo(row, existing, scope === 'one' ? 'one' : 'future', d.count),
          }),
        };
      }
      return { ok: true, message: this.commitDemo(row, existing, 'future', d.count) };
    }

    return this.saveIntegrated(d, existing, amount, raiseDate, raiseAmount, idempotencyKey ?? newId());
  }

  private async saveIntegrated(
    d: MovementValues,
    existing: Transaction | undefined,
    amountCents: number,
    raiseDate: string,
    raiseAmountCents: number,
    idempotencyKey: string,
  ): Promise<SaveResult> {
    const wallet = this.store.wallet();
    if (!wallet.id) return { ok: false, error: 'Carteira não carregada.' };

    const catObj = wallet.categories.find((c) => c.id === d.cat);
    const subId = d.sub
      ? (catObj?.subItems?.find((s) => s.name === d.sub || s.id === d.sub)?.id ?? undefined)
      : undefined;
    const goalCode = d.type === 'out' ? (goalIndexToCode(d.goal) ?? undefined) : undefined;
    const today = todayInZone(wallet.zoneId ?? 'America/Sao_Paulo');
    const selectedAccount = wallet.accounts.find((a) => a.id === d.account);
    const effectiveSettlementDate = this.computeSettlementDate(d.due, today, selectedAccount?.openingDate);

    if (!existing) {
      try {
        if (d.mode === 'single') {
          const created = await this.api.createTransaction(
            wallet.id,
            {
              description: d.title.trim(),
              type: d.type === 'in' ? 'INCOME' : 'EXPENSE',
              amount: centsToDecimal(amountCents),
              plannedDate: d.due,
              ...(d.account ? { suggestedAccountId: d.account } : {}),
              ...(goalCode ? { goalCode } : {}),
              ...(d.cat ? { categoryId: d.cat } : {}),
              ...(subId ? { subcategoryId: subId } : {}),
              ...(d.paid && d.account
                ? {
                    initialSettlement: {
                      accountId: d.account,
                      amount: centsToDecimal(amountCents),
                      effectiveDate: effectiveSettlementDate,
                    },
                  }
                : {}),
            },
            idempotencyKey,
          );
          await this.store.refreshActiveWallet();
          return { ok: true, message: created.data ? 'Movimentação criada.' : 'Movimentação criada.' };
        }

        if (d.mode === 'installment') {
          const series = await this.api.createTransactionSeries(
            wallet.id,
            {
              mode: 'INSTALLMENTS',
              type: d.type === 'in' ? 'INCOME' : 'EXPENSE',
              description: d.title.trim(),
              totalAmount: centsToDecimal(amountCents),
              count: +d.count,
              firstDate: d.due,
              ...(goalCode ? { goalCode } : {}),
              ...(d.cat ? { categoryId: d.cat } : {}),
              ...(subId ? { subcategoryId: subId } : {}),
              ...(d.account ? { suggestedAccountId: d.account } : {}),
            },
            idempotencyKey,
          );
          this.store.registerSeries(series.data, series.etag, {
            cat: d.cat,
            sub: d.sub,
            subId: subId ?? null,
            goal: d.type === 'out' ? +d.goal : null,
            account: d.account,
          });
          const firstOcc = series.data.occurrences[0];
          if (d.paid && d.account && firstOcc?.id) {
            const settlement = await this.api.createSettlement(
              wallet.id,
              firstOcc.id,
              {
                accountId: d.account,
                amount: firstOcc.amount,
                effectiveDate: effectiveSettlementDate,
              },
              `${idempotencyKey}:first`,
            );
            this.store.registerSettlement(firstOcc.id, settlement.id);
          }
          await this.store.refreshActiveWallet();
          return { ok: true, message: 'Movimentação criada.' };
        }

        // mode === 'repeat'
        if (d.paid) {
          return {
            ok: false,
            error:
              'Séries recorrentes são criadas como projeções na API e não podem nascer já liquidadas. Desmarque "Já foi pago/recebido?" e confirme pelo lote mensal.',
          };
        }
        const interval = this.mapFrequency(d.frequency);
        const series = await this.api.createTransactionSeries(
          wallet.id,
          {
            mode: 'RECURRING',
            type: d.type === 'in' ? 'INCOME' : 'EXPENSE',
            description: d.title.trim(),
            amount: centsToDecimal(amountCents),
            firstDate: d.due,
            intervalUnit: interval.intervalUnit,
            intervalCount: interval.intervalCount,
            ...(goalCode ? { goalCode } : {}),
            ...(d.cat ? { categoryId: d.cat } : {}),
            ...(subId ? { subcategoryId: subId } : {}),
            ...(d.account ? { suggestedAccountId: d.account } : {}),
          },
          idempotencyKey,
        );
        let seriesEtag = strongEtag(series.etag, series.data.version);
        if (raiseDate && raiseAmountCents > 0) {
          const priceRes = await this.api.scheduleTransactionSeriesPriceChange(
            wallet.id,
            series.data.id,
            {
              newAmount: centsToDecimal(raiseAmountCents),
              effectiveFrom: raiseDate,
            },
            seriesEtag,
          );
          seriesEtag = strongEtag(priceRes.etag, priceRes.data.version);
        }
        this.store.registerSeries(series.data, seriesEtag, {
          cat: d.cat,
          sub: d.sub,
          subId: subId ?? null,
          goal: d.type === 'out' ? +d.goal : null,
          account: d.account,
          frequency: +d.frequency,
          raiseDate: raiseDate || undefined,
          raiseAmount: raiseAmountCents || undefined,
        });
        await this.store.refreshActiveWallet();
        return { ok: true, message: 'Movimentação criada.' };
      } catch (err) {
        return { ok: false, error: translateApiError(err, 'Não foi possível criar a movimentação.') };
      }
    }

    // Edicao de movimentacao existente
    if (existing.type !== d.type) {
      return {
        ok: false,
        error: 'A API não permite alterar o tipo (Saída/Entrada) de uma movimentação já criada.',
      };
    }

    if (existing.series && existing.mode === 'repeat') {
      return {
        ok: 'scope',
        commit: async (scope) =>
          this.editRecurringIntegrated(
            wallet.id,
            existing,
            d,
            amountCents,
            raiseDate,
            raiseAmountCents,
            subId,
            effectiveSettlementDate,
            today,
            scope,
            idempotencyKey,
          ),
      };
    }

    if (existing.projected) {
      return {
        ok: false,
        error: 'Esta projeção ainda não foi materializada para edição individual.',
      };
    }

    return this.editMaterializedIntegrated(
      wallet.id,
      existing,
      d,
      amountCents,
      subId,
      effectiveSettlementDate,
      today,
      idempotencyKey,
    );
  }

  private async editRecurringIntegrated(
    walletId: string,
    existing: Transaction,
    d: MovementValues,
    amountCents: number,
    raiseDate: string,
    raiseAmountCents: number,
    subId: string | undefined,
    effectiveSettlementDate: string,
    today: string,
    scope: 'one' | 'future',
    idempotencyKey: string,
  ): Promise<ActionResult> {
    if (scope === 'one' && !existing.projected) {
      return this.editMaterializedIntegrated(
        walletId,
        existing,
        d,
        amountCents,
        subId,
        effectiveSettlementDate,
        today,
        idempotencyKey,
      );
    }

    const classificationChanged =
      d.title.trim() !== existing.title ||
      (existing.cat && d.cat !== existing.cat) ||
      (existing.goal !== null && String(existing.goal) !== d.goal);
    if (classificationChanged) {
      return {
        ok: false,
        error:
          'A API de séries recorrentes permite alterar apenas valor, data e periodicidade nas ocorrências projetadas.',
      };
    }
    if (d.paid) {
      return {
        ok: false,
        error: 'Ocorrências projetadas são liquidadas pelo lote mensal em Movimentações.',
      };
    }

    try {
      const seriesMeta = await this.api.getTransactionSeries(walletId, existing.series!);
      let etag = strongEtag(seriesMeta.etag, seriesMeta.data.version);
      const index = existing.occurrenceIndex ?? 1;
      const interval = this.mapFrequency(d.frequency);

      const updated = await this.api.changeTransactionSeriesOccurrence(
        walletId,
        existing.series!,
        index,
        scope === 'one'
          ? {
              scope: 'THIS_ONLY',
              action: 'EDIT',
              amount: centsToDecimal(amountCents),
              plannedDate: d.due,
            }
          : {
              scope: 'THIS_AND_FUTURE',
              action: 'EDIT',
              amount: centsToDecimal(amountCents),
              plannedDate: d.due,
              intervalUnit: interval.intervalUnit,
              intervalCount: interval.intervalCount,
            },
        etag,
      );
      etag = strongEtag(updated.etag, updated.data.version);

      if (scope === 'future' && raiseDate && raiseAmountCents > 0) {
        const priceRes = await this.api.scheduleTransactionSeriesPriceChange(
          walletId,
          existing.series!,
          {
            newAmount: centsToDecimal(raiseAmountCents),
            effectiveFrom: raiseDate,
          },
          etag,
        );
        etag = strongEtag(priceRes.etag, priceRes.data.version);
      }

      this.store.registerSeries(updated.data, etag, {
        frequency: +d.frequency,
        raiseDate: raiseDate || existing.raiseDate,
        raiseAmount: raiseAmountCents || existing.raiseAmount,
      });
      await this.store.refreshActiveWallet();
      const preserved = updated.data.protectedOccurrenceIds?.length ?? 0;
      return {
        ok: true,
        message: preserved
          ? `Movimentação atualizada (${preserved} ocorrência(s) anterior/paga preservada(s)).`
          : 'Movimentação atualizada.',
      };
    } catch (err) {
      return { ok: false, error: translateApiError(err, 'Não foi possível atualizar a recorrência.') };
    }
  }

  private async editMaterializedIntegrated(
    walletId: string,
    existing: Transaction,
    d: MovementValues,
    amountCents: number,
    subId: string | undefined,
    effectiveSettlementDate: string,
    today: string,
    idempotencyKey: string,
  ): Promise<ActionResult> {
    try {
      let txMeta = await this.api.getTransaction(walletId, existing.id);
      const wasSettled = txMeta.data.status === 'SETTLED' || txMeta.data.status === 'PARTIAL';

      if (wasSettled && !d.paid) {
        const settlementId = await this.store.resolveSettlementId(existing.id, existing.account);
        if (!settlementId) {
          return {
            ok: false,
            error:
              'A API não expõe o ID da baixa desta movimentação para reverter o pagamento isoladamente. Use o cancelamento para estornar.',
          };
        }
        await this.api.reverseSettlement(
          walletId,
          existing.id,
          settlementId,
          today,
          `${idempotencyKey}:rev`,
        );
        txMeta = await this.api.getTransaction(walletId, existing.id);
      }

      const goalCode = d.type === 'out' ? goalIndexToCode(d.goal) : null;
      await this.api.updateTransaction(
        walletId,
        existing.id,
        {
          description: d.title.trim(),
          plannedDate: d.due,
          suggestedAccountId: d.account || null,
          goalCode,
          categoryId: d.cat || null,
          subcategoryId: subId ?? null,
          amount: centsToDecimal(amountCents),
        },
        strongEtag(txMeta.etag, txMeta.data.version),
      );

      if (!wasSettled && d.paid) {
        if (!d.account) {
          return { ok: false, error: 'Selecione uma conta bancária para confirmar o pagamento.' };
        }
        const refreshed = await this.api.getTransaction(walletId, existing.id);
        const remaining = decimalToCents(refreshed.data.remainingAmount);
        if (remaining > 0) {
          const settlement = await this.api.createSettlement(
            walletId,
            existing.id,
            {
              accountId: d.account,
              amount: centsToDecimal(remaining),
              effectiveDate: effectiveSettlementDate,
            },
            `${idempotencyKey}:settle`,
          );
          this.store.registerSettlement(existing.id, settlement.id);
        }
      }

      await this.store.refreshActiveWallet();
      return { ok: true, message: 'Movimentação atualizada.' };
    } catch (err) {
      return { ok: false, error: translateApiError(err, 'Não foi possível atualizar a movimentação.') };
    }
  }

  async cancelInstallment(id: string): Promise<ActionResult> {
    if (this.demo.isDemo()) {
      const w = this.store.wallet();
      w.tx = w.tx.filter((r) => r.id !== id);
      this.store.commit();
      return { ok: true, message: 'Parcela cancelada.' };
    }

    const wallet = this.store.wallet();
    const row = this.store.findTx(id);
    if (!wallet.id || !row) return { ok: false, error: 'Movimentação não encontrada.' };
    const today = todayInZone(wallet.zoneId ?? 'America/Sao_Paulo');

    try {
      if (row.series && row.occurrenceIndex && !row.paidAt) {
        try {
          const seriesMeta = await this.api.getTransactionSeries(wallet.id, row.series);
          await this.api.changeTransactionSeriesOccurrence(
            wallet.id,
            row.series,
            row.occurrenceIndex,
            { scope: 'THIS_ONLY', action: 'CANCEL' },
            strongEtag(seriesMeta.etag, seriesMeta.data.version),
          );
          await this.store.refreshActiveWallet();
          return { ok: true, message: row.mode === 'installment' ? 'Parcela cancelada.' : 'Movimentação cancelada.' };
        } catch (err) {
          if (!(err instanceof ApiError && err.code === 'OCCURRENCE_PROTECTED' && !row.projected)) {
            throw err;
          }
        }
      }

      if (row.projected) {
        return { ok: false, error: 'Não foi possível cancelar esta projeção sem série associada.' };
      }

      const txMeta = await this.api.getTransaction(wallet.id, row.id);
      await this.api.cancelTransaction(
        wallet.id,
        row.id,
        today,
        strongEtag(txMeta.etag, txMeta.data.version),
      );
      await this.store.refreshActiveWallet();
      return { ok: true, message: row.mode === 'installment' ? 'Parcela cancelada.' : 'Movimentação cancelada.' };
    } catch (err) {
      return { ok: false, error: translateApiError(err, 'Não foi possível cancelar a movimentação.') };
    }
  }

  private mapFrequency(freq: string): { intervalUnit: 'MONTH' | 'YEAR'; intervalCount: number } {
    const n = Number(freq);
    if (n === 12) return { intervalUnit: 'YEAR', intervalCount: 1 };
    return { intervalUnit: 'MONTH', intervalCount: Math.max(1, n || 1) };
  }

  private computeSettlementDate(plannedDate: string, today: string, openingDate?: string): string {
    let effective = plannedDate <= today ? plannedDate : today;
    if (openingDate && effective < openingDate) {
      effective = openingDate <= today ? openingDate : today;
    }
    return effective;
  }

  private commitDemo(
    row: Transaction,
    existing: Transaction | undefined,
    scope: 'one' | 'future',
    count: number,
  ): string {
    const w = this.store.wallet();
    const entries = w.tx;
    if (existing) entries.splice(entries.indexOf(existing), 1);
    if (row.mode === 'installment' && !existing) {
      const n = +count;
      const unit = Math.floor(row.amount / n);
      const rest = row.amount % n;
      for (let i = 0; i < n; i++) {
        entries.push({
          ...row,
          id: newId(),
          due: addMonths(row.due, i),
          paidAt: i === 0 ? row.paidAt : null,
          amount: unit + (i < rest ? 1 : 0),
          part: i + 1 + '/' + n,
          count: n,
        });
      }
    } else {
      row.series = row.mode === 'repeat' ? (existing?.series || newId()) : undefined;
      entries.push(row);
      if (scope === 'future' && existing?.series) {
        w.tx = entries.filter(
          (i) => i.id === row.id || i.series !== existing.series || i.due <= existing.due || i.paidAt,
        );
      }
      if (row.mode === 'repeat' && scope === 'future') {
        const retained = new Set(w.tx.filter((i) => i.series === row.series).map((i) => i.due));
        const step = row.frequency || 1;
        for (let i = step; i <= 24; i += step) {
          const due = addMonths(row.due, i);
          if (!retained.has(due)) {
            w.tx.push({
              ...row,
              id: newId(),
              due,
              paidAt: null,
              amount: row.raiseDate && due >= row.raiseDate ? (row.raiseAmount ?? row.amount) : row.amount,
            });
          }
        }
      }
    }
    this.store.commit();
    return existing ? 'Movimentação atualizada.' : 'Movimentação criada.';
  }
}

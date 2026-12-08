import { Injectable, computed, inject } from '@angular/core';
import { ApiClient } from '../../core/api-client.service';
import { centsToDecimal, strongEtag, translateApiError } from '../../core/api-mappers';
import { CardConfigPreviewDto } from '../../core/api-types';
import { DemoModeService } from '../../core/demo-mode.service';
import { formatDate, nameMonth, newId, toCents } from '../../core/format';
import { CardPurchase, CreditCard, Invoice } from '../../core/models';
import { WalletStore } from '../../core/wallet.store';

export interface PurchaseFilters {
  category?: string;
  installment?: '' | 'installment' | 'single';
}

export type CardsResult = { ok: true; message: string } | { ok: false; error: string };

const normalizeSearch = (value: string): string =>
  value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR');

@Injectable({ providedIn: 'root' })
export class CardsService {
  private readonly store = inject(WalletStore);
  private readonly demo = inject(DemoModeService);
  private readonly api = inject(ApiClient);

  readonly wallet = this.store.wallet;
  readonly isAdmin = this.store.isAdmin;
  readonly canEditCard = computed(() => !this.demo.isDemo() || this.store.isAdmin());
  readonly cards = computed(() => this.store.wallet().cards);
  readonly accounts = computed(() => this.store.wallet().accounts);
  readonly categories = computed(() => this.store.wallet().categories);

  findCard(id: string): CreditCard | undefined {
    return this.store.findCard(id);
  }

  invoice(card: CreditCard, month: string): Invoice {
    return this.store.invoice(card, month);
  }

  ensureInvoiceLoaded(cardId: string, closingMonth: string): Promise<void> {
    return this.store.ensureCardInvoice(cardId, closingMonth);
  }

  creditUsed(card: CreditCard): number {
    return this.store.creditUsed(card);
  }

  availableLimit(card: CreditCard): number {
    if (!this.demo.isDemo() && card.availableLimit !== undefined) {
      return card.availableLimit;
    }
    return card.limit - this.creditUsed(card);
  }

  catName(id: string): string {
    return this.store.catName(id);
  }

  filterPurchases(purchases: CardPurchase[], query: string, filters: PurchaseFilters): CardPurchase[] {
    const search = normalizeSearch(query.trim());
    return purchases
      .filter(
        (item) =>
          (!filters.category || filters.category === item.cat) &&
          (!filters.installment || filters.installment === (item.part ? 'installment' : 'single')) &&
          (!search ||
            [item.title, this.catName(item.cat), item.sub ?? ''].some((v) =>
              normalizeSearch(v).includes(search),
            )),
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  async previewCycle(
    cardId: string,
    closing: number,
    due: number,
  ): Promise<CardConfigPreviewDto | null> {
    if (this.demo.isDemo()) return null;
    const walletId = this.wallet().id;
    if (!walletId) return null;
    try {
      return await this.api.previewCardConfiguration(walletId, cardId, closing, due);
    } catch {
      return null;
    }
  }

  async editCard(
    cardId: string,
    values: { name?: string; limit: number; closing: number; due: number },
  ): Promise<CardsResult> {
    if (this.demo.isDemo()) {
      if (!this.isAdmin()) return { ok: false, error: 'Ação disponível para administradores.' };
      const card = this.findCard(cardId);
      if (!card) return { ok: false, error: 'Cartão não encontrado.' };
      const limit = toCents(values.limit);
      const closing = Number(values.closing);
      const due = Number(values.due);
      if (!Number.isSafeInteger(limit) || limit <= 0) {
        return { ok: false, error: 'Informe um limite maior que zero.' };
      }
      if ([closing, due].some((d) => !Number.isInteger(d) || d < 1 || d > 31)) {
        return { ok: false, error: 'Informe dias entre 1 e 31.' };
      }
      Object.assign(card, { limit, closing, due });
      this.store.commit();
      return { ok: true, message: 'Cartão atualizado.' };
    }

    const wallet = this.wallet();
    const card = this.findCard(cardId);
    if (!wallet.id || !card) return { ok: false, error: 'Cartão não encontrado.' };
    const limit = toCents(values.limit);
    const closing = Number(values.closing);
    const due = Number(values.due);
    if (!Number.isSafeInteger(limit) || limit <= 0) {
      return { ok: false, error: 'Informe um limite maior que zero.' };
    }
    if ([closing, due].some((d) => !Number.isInteger(d) || d < 1 || d > 31)) {
      return { ok: false, error: 'Informe dias entre 1 e 31.' };
    }

    try {
      const current = await this.api.getCard(wallet.id, cardId);
      const cycleChanged =
        closing !== current.data.closingDay || due !== current.data.dueDay;
      if (cycleChanged) {
        await this.api.previewCardConfiguration(wallet.id, cardId, closing, due);
      }
      const trimmedName = values.name?.trim();
      const updated = await this.api.updateCard(
        wallet.id,
        cardId,
        {
          ...(trimmedName ? { name: trimmedName } : {}),
          creditLimit: centsToDecimal(limit),
          ...(cycleChanged ? { closingDay: closing, dueDay: due } : {}),
        },
        strongEtag(current.etag, current.data.version),
      );
      await this.store.refreshActiveWallet();
      if (cycleChanged && updated.data.configurationEffectiveFrom) {
        return {
          ok: true,
          message:
            'Cartão atualizado · novo ciclo a partir de ' +
            formatDate(updated.data.configurationEffectiveFrom) +
            '.',
        };
      }
      return { ok: true, message: 'Cartão atualizado.' };
    } catch (err) {
      return { ok: false, error: translateApiError(err, 'Não foi possível atualizar o cartão.') };
    }
  }

  async payInvoice(
    cardId: string,
    month: string,
    values: { amount: number; account: string; date: string },
    idempotencyKey?: string,
  ): Promise<CardsResult> {
    const card = this.findCard(cardId);
    if (!card) return { ok: false, error: 'Cartão não encontrado.' };
    if (!values.account) return { ok: false, error: 'Selecione uma conta bancária.' };
    if (!values.date) return { ok: false, error: 'Informe a data do pagamento.' };
    const bill = this.invoice(card, month);
    const amount = toCents(values.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > bill.open) {
      return { ok: false, error: 'O valor deve ser maior que zero e respeitar o saldo em aberto.' };
    }

    if (this.demo.isDemo()) {
      card.payments.push({
        id: newId(),
        account: values.account,
        amount,
        month,
        date: values.date,
      });
      this.store.commit();
      return { ok: true, message: amount === bill.open ? 'Fatura paga.' : 'Pagamento parcial registrado.' };
    }

    const wallet = this.wallet();
    if (!wallet.id) return { ok: false, error: 'Carteira não carregada.' };
    try {
      const closingMonth = bill.closingMonth ?? month;
      await this.api.payCardInvoice(
        wallet.id,
        cardId,
        closingMonth,
        {
          accountId: values.account,
          amount: centsToDecimal(amount),
          effectiveDate: values.date,
        },
        idempotencyKey ?? newId(),
      );
      await this.store.refreshActiveWallet();
      return { ok: true, message: amount === bill.open ? 'Fatura paga.' : 'Pagamento parcial registrado.' };
    } catch (err) {
      return { ok: false, error: translateApiError(err, 'Não foi possível pagar a fatura.') };
    }
  }

  async movePurchase(
    cardId: string,
    purchaseId: string,
    targetMonth: string,
    reason = 'Ajuste de ciclo da fatura',
    idempotencyKey?: string,
  ): Promise<CardsResult> {
    const card = this.findCard(cardId);
    const item = card?.purchases.find((p) => p.id === purchaseId);
    if (!card || !item) return { ok: false, error: 'Compra não encontrada.' };

    if (this.demo.isDemo()) {
      const bill = this.invoice(card, item.month);
      if (bill.paid > bill.total - item.amount) {
        return { ok: false, error: 'O valor já pago ficaria maior que o total da fatura de origem.' };
      }
      item.month = targetMonth;
      this.store.commit();
      return { ok: true, message: 'Compra movida para ' + nameMonth(targetMonth) + '.' };
    }

    const wallet = this.wallet();
    if (!wallet.id) return { ok: false, error: 'Carteira não carregada.' };
    const trimmedReason = reason.trim();
    if (!trimmedReason) return { ok: false, error: 'Informe o motivo para mover a compra.' };

    try {
      await this.api.moveCardPurchaseInvoice(
        wallet.id,
        cardId,
        purchaseId,
        {
          targetClosingMonth: targetMonth,
          reason: trimmedReason,
          version: item.version ?? 0,
        },
        idempotencyKey ?? newId(),
      );
      await this.store.refreshActiveWallet();
      return { ok: true, message: 'Compra movida para ' + nameMonth(targetMonth) + '.' };
    } catch (err) {
      return { ok: false, error: translateApiError(err, 'Não foi possível mover o lançamento.') };
    }
  }
}

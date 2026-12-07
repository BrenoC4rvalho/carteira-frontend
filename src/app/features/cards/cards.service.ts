import { Injectable, computed, inject } from '@angular/core';
import { WalletStore } from '../../core/wallet.store';
import { CardPurchase, CreditCard, Invoice } from '../../core/models';
import { nameMonth, newId, toCents } from '../../core/format';

export interface PurchaseFilters {
  category?: string;
  installment?: '' | 'installment' | 'single';
}

const normalizeSearch = (value: string): string =>
  value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR');

@Injectable({ providedIn: 'root' })
export class CardsService {
  private readonly store = inject(WalletStore);

  readonly wallet = this.store.wallet;
  readonly isAdmin = this.store.isAdmin;
  readonly cards = computed(() => this.store.wallet().cards);
  readonly accounts = computed(() => this.store.wallet().accounts);
  readonly categories = computed(() => this.store.wallet().categories);

  findCard(id: string): CreditCard | undefined {
    return this.store.findCard(id);
  }

  invoice(card: CreditCard, month: string): Invoice {
    return this.store.invoice(card, month);
  }

  creditUsed(card: CreditCard): number {
    return this.store.creditUsed(card);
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

  editCard(cardId: string, values: { limit: number; closing: number; due: number }): { ok: true; message: string } | { ok: false; error: string } {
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

  payInvoice(
    cardId: string,
    month: string,
    values: { amount: number; account: string; date: string },
  ): { ok: true; message: string } | { ok: false; error: string } {
    const card = this.findCard(cardId);
    if (!card) return { ok: false, error: 'Cartão não encontrado.' };
    if (!values.account) return { ok: false, error: 'Selecione uma conta bancária.' };
    if (!values.date) return { ok: false, error: 'Informe a data do pagamento.' };
    const bill = this.invoice(card, month);
    const amount = toCents(values.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > bill.open) {
      return { ok: false, error: 'O valor deve ser maior que zero e respeitar o saldo em aberto.' };
    }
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

  movePurchase(cardId: string, purchaseId: string, targetMonth: string): { ok: true; message: string } | { ok: false; error: string } {
    const card = this.findCard(cardId);
    const item = card?.purchases.find((p) => p.id === purchaseId);
    if (!card || !item) return { ok: false, error: 'Compra não encontrada.' };
    const bill = this.invoice(card, item.month);
    if (bill.paid > bill.total - item.amount) {
      return { ok: false, error: 'O valor já pago ficaria maior que o total da fatura de origem.' };
    }
    item.month = targetMonth;
    this.store.commit();
    return { ok: true, message: 'Compra movida para ' + nameMonth(targetMonth) + '.' };
  }
}

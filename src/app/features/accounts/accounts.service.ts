import { Injectable, computed, inject } from '@angular/core';
import { WalletStore } from '../../core/wallet.store';
import { Account, Transaction } from '../../core/models';
import { newId, toCents } from '../../core/format';

export const ACCOUNT_KINDS = ['Corrente', 'Poupança', 'Investimento', 'Dinheiro'] as const;

export interface AccountFormValues {
  name: string;
  kind: string;
  initial: number;
}

export interface TransferFormValues {
  amount: number;
  due: string;
  title: string;
  account: string;
  destination: string;
  paid: boolean;
}

@Injectable({ providedIn: 'root' })
export class AccountsService {
  private readonly store = inject(WalletStore);

  readonly wallet = this.store.wallet;
  readonly isAdmin = this.store.isAdmin;
  readonly accounts = computed(() => this.store.wallet().accounts);
  readonly totalBalance = computed(() => this.store.totalBalance());

  balance(account: Account): number {
    return this.store.balance(account);
  }

  findAccount(id: string): Account | undefined {
    return this.accounts().find((a) => a.id === id);
  }

  saveAccount(values: AccountFormValues, existingId?: string): { ok: true; message: string } | { ok: false; error: string } {
    if (!this.isAdmin()) return { ok: false, error: 'Ação disponível para administradores.' };
    const name = values.name.trim();
    if (!name) return { ok: false, error: 'Informe o nome da conta.' };
    if (!Number.isFinite(values.initial)) return { ok: false, error: 'Informe um saldo inicial válido.' };
    const w = this.store.wallet();
    const item: Account = {
      id: existingId || newId(),
      name,
      kind: values.kind || 'Corrente',
      initial: toCents(values.initial),
    };
    const previous = existingId ? w.accounts.find((a) => a.id === existingId) : undefined;
    if (previous) Object.assign(previous, item);
    else w.accounts.push(item);
    this.store.commit();
    return { ok: true, message: 'Conta salva.' };
  }

  deleteAccount(id: string): { ok: true; message: string } | { ok: false; error: string } {
    if (!this.isAdmin()) return { ok: false, error: 'Ação disponível para administradores.' };
    const w = this.store.wallet();
    const referenced =
      w.tx.some((r) => r.account === id || r.destination === id) ||
      w.cards.some((c) => c.account === id || c.payments.some((p) => p.account === id));
    if (referenced) {
      return { ok: false, error: 'Esta conta possui vínculos com movimentações ou cartões.' };
    }
    w.accounts = w.accounts.filter((a) => a.id !== id);
    this.store.commit();
    return { ok: true, message: 'Conta excluída.' };
  }

  saveTransfer(values: TransferFormValues, existingId?: string): { ok: true; message: string } | { ok: false; error: string } {
    const title = values.title.trim();
    if (!title) return { ok: false, error: 'Informe uma descrição.' };
    const amount = toCents(values.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: 'Informe um valor válido maior que zero.' };
    }
    if (!values.account || !values.destination) {
      return { ok: false, error: 'Selecione as contas de origem e destino.' };
    }
    if (values.account === values.destination) {
      return { ok: false, error: 'Escolha contas diferentes para origem e destino.' };
    }
    if (!values.due) return { ok: false, error: 'Informe a data da transferência.' };

    const w = this.store.wallet();
    const existing = existingId ? w.tx.find((r) => r.id === existingId) : undefined;
    const row: Transaction = {
      id: existing?.id || newId(),
      type: 'transfer',
      title,
      amount,
      due: values.due,
      paidAt: values.paid ? (existing?.paidAt && existing.due === values.due ? existing.paidAt : values.due) : null,
      account: values.account,
      destination: values.destination,
      cat: '',
      sub: '',
      goal: null,
      mode: 'single',
      frequency: null,
      raiseDate: '',
      raiseAmount: 0,
    };
    if (existing) w.tx.splice(w.tx.indexOf(existing), 1, row);
    else w.tx.push(row);
    this.store.commit();
    return { ok: true, message: existing ? 'Movimentação atualizada.' : 'Movimentação criada.' };
  }
}

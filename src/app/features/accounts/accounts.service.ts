import { Injectable, computed, inject } from '@angular/core';
import { ApiClient } from '../../core/api-client.service';
import {
  centsToDecimal,
  decimalToCents,
  strongEtag,
  todayInZone,
  translateApiError,
} from '../../core/api-mappers';
import { DemoModeService } from '../../core/demo-mode.service';
import { newId, toCents } from '../../core/format';
import { Account, Transaction } from '../../core/models';
import { WalletStore } from '../../core/wallet.store';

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

export type AccountsResult = { ok: true; message: string } | { ok: false; error: string };

@Injectable({ providedIn: 'root' })
export class AccountsService {
  private readonly store = inject(WalletStore);
  private readonly demo = inject(DemoModeService);
  private readonly api = inject(ApiClient);

  readonly wallet = this.store.wallet;
  readonly isAdmin = this.store.isAdmin;
  readonly canEditAccounts = computed(() => !this.demo.isDemo() || this.store.isAdmin());
  readonly accounts = computed(() => this.store.wallet().accounts);
  readonly totalBalance = computed(() => this.store.totalBalance());

  balance(account: Account): number {
    return this.store.balance(account);
  }

  findAccount(id: string): Account | undefined {
    return this.accounts().find((a) => a.id === id);
  }

  async saveAccount(
    values: AccountFormValues,
    existingId?: string,
    idempotencyKey?: string,
  ): Promise<AccountsResult> {
    if (this.demo.isDemo()) {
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

    const name = values.name.trim();
    if (!name) return { ok: false, error: 'Informe o nome da conta.' };
    if (!Number.isFinite(values.initial)) return { ok: false, error: 'Informe um saldo inicial válido.' };
    const wallet = this.store.wallet();
    if (!wallet.id) return { ok: false, error: 'Carteira não carregada.' };

    try {
      if (!existingId) {
        await this.api.createBankAccount(
          wallet.id,
          {
            name,
            openingBalance: centsToDecimal(toCents(values.initial)),
            openingDate: todayInZone(wallet.zoneId ?? 'America/Sao_Paulo'),
            confirmOpening: true,
          },
          idempotencyKey ?? newId(),
        );
      } else {
        const current = await this.api.getBankAccount(wallet.id, existingId);
        const originalCents = decimalToCents(current.data.openingBalance);
        if (toCents(values.initial) !== originalCents) {
          return {
            ok: false,
            error: 'O saldo inicial de uma conta já aberta é imutável na API.',
          };
        }
        await this.api.renameBankAccount(
          wallet.id,
          existingId,
          name,
          strongEtag(current.etag, current.data.version),
        );
      }
      await this.store.refreshActiveWallet();
      return { ok: true, message: 'Conta salva.' };
    } catch (err) {
      return { ok: false, error: translateApiError(err, 'Não foi possível salvar a conta.') };
    }
  }

  async deleteAccount(id: string): Promise<AccountsResult> {
    if (!this.isAdmin()) return { ok: false, error: 'Ação disponível para administradores.' };
    if (this.demo.isDemo()) {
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

    const wallet = this.store.wallet();
    if (!wallet.id) return { ok: false, error: 'Carteira não carregada.' };
    try {
      const current = await this.api.getBankAccount(wallet.id, id);
      await this.api.archiveBankAccount(
        wallet.id,
        id,
        strongEtag(current.etag, current.data.version),
      );
      await this.store.refreshActiveWallet();
      return { ok: true, message: 'Conta excluída.' };
    } catch (err) {
      return { ok: false, error: translateApiError(err, 'Não foi possível arquivar a conta.') };
    }
  }

  async saveTransfer(
    values: TransferFormValues,
    existingId?: string,
    idempotencyKey?: string,
  ): Promise<AccountsResult> {
    const title = values.title.trim();
    if (this.demo.isDemo() && !title) return { ok: false, error: 'Informe uma descrição.' };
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

    if (this.demo.isDemo()) {
      const w = this.store.wallet();
      const existing = existingId ? w.tx.find((r) => r.id === existingId) : undefined;
      const row: Transaction = {
        id: existing?.id || newId(),
        type: 'transfer',
        title,
        amount,
        due: values.due,
        paidAt: values.paid
          ? existing?.paidAt && existing.due === values.due
            ? existing.paidAt
            : values.due
          : null,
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

    if (existingId) {
      return {
        ok: false,
        error: 'A API não possui operação para editar uma transferência existente. Utilize o estorno.',
      };
    }
    if (!values.paid) {
      return {
        ok: false,
        error: 'A API registra transferências imediatamente e não suporta transferência pendente.',
      };
    }

    const wallet = this.store.wallet();
    if (!wallet.id) return { ok: false, error: 'Carteira não carregada.' };
    try {
      await this.api.createTransfer(
        wallet.id,
        {
          sourceAccountId: values.account,
          destinationAccountId: values.destination,
          amount: centsToDecimal(amount),
          effectiveDate: values.due,
        },
        idempotencyKey ?? newId(),
      );
      await this.store.refreshActiveWallet();
      return { ok: true, message: 'Movimentação criada.' };
    } catch (err) {
      return { ok: false, error: translateApiError(err, 'Não foi possível registrar a transferência.') };
    }
  }

  async reverseTransfer(transferId: string, idempotencyKey?: string): Promise<AccountsResult> {
    if (this.demo.isDemo()) {
      const w = this.store.wallet();
      w.tx = w.tx.filter((t) => t.id !== transferId);
      this.store.commit();
      return { ok: true, message: 'Transferência estornada.' };
    }
    const wallet = this.store.wallet();
    if (!wallet.id) return { ok: false, error: 'Carteira não carregada.' };
    try {
      await this.api.reverseTransfer(
        wallet.id,
        transferId,
        todayInZone(wallet.zoneId ?? 'America/Sao_Paulo'),
        idempotencyKey ?? newId(),
      );
      await this.store.refreshActiveWallet();
      return { ok: true, message: 'Transferência estornada.' };
    } catch (err) {
      return { ok: false, error: translateApiError(err, 'Não foi possível estornar a transferência.') };
    }
  }
}

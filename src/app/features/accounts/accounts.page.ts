import { Component, effect, inject, signal } from '@angular/core';
import { IconDirective } from '../../shared/ui/icon/icon.directive';
import { BadgeComponent, TileIconComponent } from '../../shared/ui/misc/misc.components';
import { ConfirmDialogComponent } from '../../shared/ui/confirm/confirm-dialog.component';
import { MoneyPipe } from '../../shared/ui/money.pipe';
import { UiRequests } from '../../core/ui-requests.service';
import { ToastService } from '../../core/toast.service';
import { AccountsService } from './accounts.service';
import { AccountDialogComponent } from './account-dialog.component';
import { TransferDialogComponent } from './transfer-dialog.component';

@Component({
  selector: 'app-accounts-page',
  imports: [
    IconDirective,
    BadgeComponent,
    TileIconComponent,
    ConfirmDialogComponent,
    MoneyPipe,
    AccountDialogComponent,
    TransferDialogComponent,
  ],
  template: `
    <div class="page-head">
      <div>
        <h1>Contas bancárias</h1>
        <p class="subtitle">Acompanhe os saldos e transfira valores entre suas contas.</p>
      </div>
      <div class="buttons">
        <button type="button" class="btn" (click)="openTransfer()">
          <svg appIcon="swap"></svg>Nova transferência
        </button>
        @if (service.canEditAccounts()) {
          <button type="button" class="primary" (click)="accountModal.set({ open: true })">
            <svg appIcon="plus"></svg>Nova conta
          </button>
        }
      </div>
    </div>

    <section class="card panel detail-top">
      <div class="section-head">
        <div>
          <h2>Saldo total das contas</h2>
          <p class="subtitle">{{ service.accounts().length }} contas em {{ service.wallet().name }}</p>
        </div>
      </div>
      <p class="big money" data-testid="accounts-total">{{ service.totalBalance() | money }}</p>
    </section>

    <div class="cards-grid">
      @for (account of service.accounts(); track account.id) {
        <article class="card bank-card" [attr.data-account]="account.id">
          <div class="section-head bank-card-heading">
            <app-tile-icon icon="bank" tone="warm" />
            <h2 class="grow">{{ account.name }}</h2>
            <app-badge [text]="account.kind" />
          </div>
          <p class="subtitle">Saldo atual</p>
          <p class="big money" [attr.data-testid]="'balance-' + account.id">{{ service.balance(account) | money }}</p>
          @if (service.canEditAccounts()) {
            <div class="buttons card-actions">
              <button type="button" class="btn" [attr.aria-label]="'Editar conta ' + account.name" (click)="accountModal.set({ open: true, id: account.id })">
                <svg appIcon="pencil"></svg>Editar conta
              </button>
              @if (service.isAdmin()) {
                <button type="button" class="btn danger" [attr.aria-label]="'Excluir conta ' + account.name" (click)="openDelete(account.id)">
                  Excluir
                </button>
              }
            </div>
          }
        </article>
      } @empty {
        <div class="card panel blank">Nenhuma conta cadastrada.</div>
      }
    </div>

    @if (accountModal(); as modal) {
      <app-account-dialog [accountId]="modal.id" (closed)="accountModal.set(null)" />
    }
    @if (transferModal(); as modal) {
      <app-transfer-dialog
        [transferId]="modal.id"
        (closed)="closeTransfer()"
        (requestNewAccount)="accountModal.set({ open: true })"
      />
    }
    @if (deletingId(); as id) {
      <app-confirm-dialog
        title="Excluir conta"
        description="Confirme a exclusão da conta selecionada."
        [error]="deleteError()"
        (confirmed)="confirmDelete(id)"
        (closed)="deletingId.set(null)"
      />
    }
  `,
})
export class AccountsPage {
  protected readonly service = inject(AccountsService);
  private readonly requests = inject(UiRequests);
  private readonly toast = inject(ToastService);

  protected readonly accountModal = signal<{ open: true; id?: string } | null>(null);
  protected readonly transferModal = signal<{ open: true; id?: string } | null>(null);
  protected readonly deletingId = signal<string | null>(null);
  protected readonly deleteError = signal('');

  constructor() {
    effect(() => {
      const req = this.requests.transfer();
      if (req) this.transferModal.set({ open: true, id: req.id });
    });
  }

  protected openTransfer(id?: string): void {
    this.transferModal.set({ open: true, id });
  }

  protected closeTransfer(): void {
    this.transferModal.set(null);
    this.requests.transfer.set(null);
  }

  protected openDelete(id: string): void {
    this.deleteError.set('');
    this.deletingId.set(id);
  }

  protected async confirmDelete(id: string): Promise<void> {
    const res = await this.service.deleteAccount(id);
    if (!res.ok) {
      this.deleteError.set(res.error);
      return;
    }
    this.deletingId.set(null);
    this.toast.notify(res.message);
  }
}

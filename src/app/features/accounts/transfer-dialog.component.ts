import { Component, ElementRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { DemoModeService } from '../../core/demo-mode.service';
import { newId } from '../../core/format';
import { PeriodService } from '../../core/period.service';
import { ToastService } from '../../core/toast.service';
import { WalletStore } from '../../core/wallet.store';
import { DialogComponent } from '../../shared/ui/dialog/dialog.component';
import { FieldComponent } from '../../shared/ui/field/field.component';
import { IconDirective } from '../../shared/ui/icon/icon.directive';
import { AccountsService } from './accounts.service';

const notBlank: ValidatorFn = (c: AbstractControl) =>
  typeof c.value === 'string' && !c.value.trim() ? { required: true } : null;

/** Formulario de transferencia exclusivo da tela Contas bancarias (Spec 04). */
@Component({
  selector: 'app-transfer-dialog',
  imports: [ReactiveFormsModule, DialogComponent, FieldComponent, IconDirective],
  template: `
    <app-dialog [title]="existing() ? (demo.isDemo() ? 'Editar transferência' : 'Detalhes da transferência') : 'Nova transferência'" (closed)="closed.emit()" #dlg>
      @if (!existing() && accounts().length < 2) {
        <div class="stack">
          <p class="blank">Cadastre ao menos duas contas bancárias para realizar uma transferência.</p>
          <div class="dialog-foot">
            <button type="button" class="btn" (click)="dlg.close()">Fechar</button>
            @if (canCreateAccount()) {
              <button type="button" class="primary" (click)="dlg.close(); requestNewAccount.emit()">
                <svg appIcon="plus"></svg>Nova conta
              </button>
            }
          </div>
        </div>
      } @else {
        <form class="stack" data-form="movement" [formGroup]="form" (ngSubmit)="submit(dlg)" novalidate>
          @if (!demo.isDemo()) {
            <p class="notice" data-testid="transfer-api-notice">
              {{
                existing()
                  ? 'A API não possui edição de transferências. Para desfazer o lançamento nas contas, utilize Estornar transferência.'
                  : 'A API efetiva a transferência imediatamente entre as contas e não armazena descrição personalizada.'
              }}
            </p>
          }

          <div class="form-grid movement-grid">
            <app-field label="Valor (R$)" icon="currency" [required]="true" span="amount" [error]="err('amount')">
              <input type="number" step="0.01" min="0.01" formControlName="amount" placeholder="0,00" [attr.aria-invalid]="invalid('amount')" />
            </app-field>
            <app-field label="Data da transferência" icon="calendar" [required]="true" [error]="err('due')">
              <input type="date" formControlName="due" [attr.aria-invalid]="invalid('due')" />
            </app-field>
            <app-field label="Descrição" icon="list" [required]="demo.isDemo()" span="span2" [error]="err('title')">
              <input formControlName="title" maxlength="100" placeholder="Ex. Reserva de emergência" [attr.aria-invalid]="invalid('title')" />
            </app-field>
            <app-field label="Conta de origem" icon="bank" [required]="true" [error]="err('account')">
              <select formControlName="account" [attr.aria-invalid]="invalid('account')">
                <option value="">Selecione</option>
                @for (a of accounts(); track a.id) {
                  <option [value]="a.id">{{ a.name }}</option>
                }
              </select>
            </app-field>
            <app-field label="Conta de destino" icon="bank" [required]="true" [error]="err('destination')">
              <select formControlName="destination" [attr.aria-invalid]="invalid('destination')">
                <option value="">Selecione</option>
                @for (a of accounts(); track a.id) {
                  <option [value]="a.id">{{ a.name }}</option>
                }
              </select>
            </app-field>
          </div>

          <div class="movement-payment">
            <label class="switch">
              <input type="checkbox" formControlName="paid" aria-describedby="transfer-payment-help" />Transferência concluída?
            </label>
            <span class="payment-info" title="Ative se o valor já foi transferido entre as contas." aria-hidden="true">
              <svg appIcon="info"></svg>
            </span>
            <span class="movement-help" id="transfer-payment-help">Ative se o valor já foi transferido entre as contas.</span>
          </div>

          <p class="form-error" role="alert">{{ error() }}</p>
          <div class="dialog-foot">
            <button type="button" class="btn" (click)="dlg.close()">{{ readOnlyTransfer() ? 'Fechar' : 'Cancelar' }}</button>
            @if (readOnlyTransfer()) {
              <button type="button" class="btn danger" [disabled]="busy()" (click)="reverse(dlg)">
                Estornar transferência
              </button>
            } @else {
              <button type="submit" class="primary" [disabled]="busy()">
                <svg appIcon="check"></svg>{{ existing() ? 'Salvar alterações' : 'Criar transferência' }}
              </button>
            }
          </div>
        </form>
      }
    </app-dialog>
  `,
})
export class TransferDialogComponent implements OnInit {
  private readonly store = inject(WalletStore);
  private readonly service = inject(AccountsService);
  private readonly period = inject(PeriodService);
  protected readonly demo = inject(DemoModeService);
  private readonly toast = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly fb = inject(FormBuilder).nonNullable;

  readonly transferId = input<string | undefined>(undefined);
  readonly closed = output<void>();
  readonly requestNewAccount = output<void>();

  protected readonly accounts = this.service.accounts;
  protected readonly canCreateAccount = this.service.canEditAccounts;
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  private idempotencyKey = newId();
  private reverseKey = newId();
  private lastSignature = '';

  protected readonly existing = computed(() => {
    const id = this.transferId();
    const row = id ? this.store.findTx(id) : undefined;
    return row?.type === 'transfer' ? row : undefined;
  });
  protected readonly readOnlyTransfer = computed(() => !this.demo.isDemo() && !!this.existing());

  protected readonly form = this.fb.group({
    amount: this.fb.control<number | null>(null, [Validators.required, Validators.min(0.01)]),
    due: this.fb.control('', [Validators.required]),
    title: this.fb.control('', this.demo.isDemo() ? [Validators.required, notBlank] : []),
    account: this.fb.control('', [Validators.required]),
    destination: this.fb.control('', [Validators.required]),
    paid: this.fb.control(true),
  });

  ngOnInit(): void {
    const row = this.existing();
    const p = this.period.period();
    const defaultMonth = this.period.defaultMonth();
    const defaultDate = this.period.defaultDate();
    this.form.reset({
      amount: row ? row.amount / 100 : null,
      due: row?.due ?? (p === defaultMonth ? defaultDate : p + '-01'),
      title: row?.title ?? (this.demo.isDemo() ? '' : 'Transferência'),
      account: row?.account ?? this.accounts()[0]?.id ?? '',
      destination: row?.destination ?? '',
      paid: row ? !!row.paidAt : true,
    });
    if (!this.demo.isDemo()) {
      this.form.controls.title.disable({ emitEvent: false });
      this.form.controls.paid.disable({ emitEvent: false });
      if (row) {
        this.form.disable({ emitEvent: false });
      }
    }
  }

  protected invalid(name: keyof typeof this.form.controls): boolean | null {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty) ? true : null;
  }

  protected err(name: keyof typeof this.form.controls): string {
    const c = this.form.controls[name];
    if (!(c.invalid && (c.touched || c.dirty))) return '';
    if (c.errors?.['min']) return 'Informe um valor válido maior que zero.';
    return name === 'account' || name === 'destination' ? 'Selecione uma opção.' : 'Campo obrigatório.';
  }

  protected async submit(dlg: DialogComponent): Promise<void> {
    this.error.set('');
    if (this.readOnlyTransfer()) return;
    const raw = this.form.getRawValue();
    if (raw.account && raw.destination && raw.account === raw.destination) {
      this.form.markAllAsTouched();
      this.error.set('Escolha contas diferentes para origem e destino.');
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Corrija os campos destacados.');
      queueMicrotask(() => this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }

    const sig = `${raw.amount}|${raw.due}|${raw.account}|${raw.destination}|${this.existing()?.id ?? 'new'}`;
    if (sig !== this.lastSignature) {
      this.idempotencyKey = newId();
      this.lastSignature = sig;
    }

    this.busy.set(true);
    try {
      const res = await this.service.saveTransfer(
        {
          amount: raw.amount ?? 0,
          due: raw.due,
          title: raw.title,
          account: raw.account,
          destination: raw.destination,
          paid: raw.paid,
        },
        this.existing()?.id,
        this.idempotencyKey,
      );
      if (!res.ok) {
        this.error.set(res.error);
        return;
      }
      dlg.close();
      this.toast.notify(res.message);
    } finally {
      this.busy.set(false);
    }
  }

  protected async reverse(dlg: DialogComponent): Promise<void> {
    const row = this.existing();
    if (!row) return;
    this.error.set('');
    this.busy.set(true);
    try {
      const res = await this.service.reverseTransfer(row.id, this.reverseKey);
      if (!res.ok) {
        this.error.set(res.error);
        return;
      }
      dlg.close();
      this.toast.notify(res.message);
    } finally {
      this.busy.set(false);
    }
  }
}

import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DemoModeService } from '../../core/demo-mode.service';
import { newId } from '../../core/format';
import { TxRow } from '../../core/models';
import { PeriodService } from '../../core/period.service';
import { ToastService } from '../../core/toast.service';
import { WalletStore } from '../../core/wallet.store';
import { DialogComponent } from '../../shared/ui/dialog/dialog.component';
import { MoneyPipe } from '../../shared/ui/money.pipe';
import { TransactionsService } from './transactions.service';

/** Confirmacao em lote (pagar/receber) de movimentacoes em aberto. */
@Component({
  selector: 'app-settle-dialog',
  imports: [DialogComponent, ReactiveFormsModule, MoneyPipe],
  template: `
    <app-dialog title="Confirmar movimentações" (closed)="closed.emit()" #dlg>
      <form class="stack" data-form="settle" [formGroup]="form" (ngSubmit)="confirm(dlg)" novalidate>
        <p>{{ rows().length }} {{ rows().length === 1 ? 'movimentação' : 'movimentações' }} · <strong>{{ pending() | money }}</strong></p>
        <label class="field"><span>Data de confirmação</span><input type="date" formControlName="date" /></label>
        @if (needsAccountSelect()) {
          <label class="field"><span>Conta bancária</span>
            <select formControlName="account">
              <option value="">Selecione</option>
              @for (a of accounts(); track a.id) {
                <option [value]="a.id">{{ a.name }}</option>
              }
            </select>
          </label>
        }
        <p class="form-error" role="alert">{{ error() }}</p>
        <div class="dialog-foot">
          <button type="button" class="btn" (click)="dlg.close()">Cancelar</button>
          <button type="submit" class="primary" [disabled]="busy()">Confirmar</button>
        </div>
      </form>
    </app-dialog>
  `,
})
export class SettleDialogComponent implements OnInit {
  private readonly tx = inject(TransactionsService);
  private readonly store = inject(WalletStore);
  private readonly periodService = inject(PeriodService);
  private readonly demo = inject(DemoModeService);
  private readonly toast = inject(ToastService);

  readonly rows = input.required<TxRow[]>();
  readonly monthMode = input<'out' | 'in' | undefined>(undefined);
  readonly closed = output<void>();

  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly accounts = computed(() => this.store.wallet().accounts);
  protected readonly needsAccountSelect = computed(
    () => !this.demo.isDemo() && this.rows().some((r) => !r.account),
  );

  private idempotencyKey = newId();
  private lastPayloadSignature = '';

  protected readonly form = inject(FormBuilder).nonNullable.group({
    date: [this.periodService.defaultDate(), Validators.required],
    account: [''],
  });

  ngOnInit(): void {
    this.form.reset({
      date: this.periodService.defaultDate(),
      account: this.accounts()[0]?.id ?? '',
    });
  }

  protected pending(): number {
    return this.rows().reduce(
      (total, r) => total + (r.bill ? r.bill.open : (r.remainingAmount ?? r.amount)),
      0,
    );
  }

  protected async confirm(dlg: DialogComponent): Promise<void> {
    this.error.set('');
    const raw = this.form.getRawValue();
    if (!raw.date) return void this.error.set('Informe a data de confirmação.');
    if (this.needsAccountSelect() && !raw.account) {
      return void this.error.set('Selecione uma conta bancária.');
    }

    const sig = `${raw.date}|${raw.account}|${this.monthMode() ?? 'ids'}|${this.rows().map((r) => r.id).join(',')}`;
    if (sig !== this.lastPayloadSignature) {
      this.idempotencyKey = newId();
      this.lastPayloadSignature = sig;
    }

    this.busy.set(true);
    try {
      const result = await this.tx.settle(
        this.rows().map((r) => r.id),
        raw.date,
        {
          monthMode: this.monthMode(),
          fallbackAccountId: raw.account || undefined,
          idempotencyKey: this.idempotencyKey,
        },
      );
      if (result.error) return void this.error.set(result.error);
      dlg.close();
      this.toast.notify(
        result.count === 1 ? 'Movimentação confirmada.' : result.count + ' movimentações confirmadas.',
      );
    } finally {
      this.busy.set(false);
    }
  }
}

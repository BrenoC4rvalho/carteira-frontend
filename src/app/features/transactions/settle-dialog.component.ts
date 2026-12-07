import { Component, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DialogComponent } from '../../shared/ui/dialog/dialog.component';
import { MoneyPipe } from '../../shared/ui/money.pipe';
import { DEMO_DATE } from '../../core/format';
import { TxRow } from '../../core/models';
import { ToastService } from '../../core/toast.service';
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
        <p class="form-error" role="alert">{{ error() }}</p>
        <div class="dialog-foot">
          <button type="button" class="btn" (click)="dlg.close()">Cancelar</button>
          <button type="submit" class="primary">Confirmar</button>
        </div>
      </form>
    </app-dialog>
  `,
})
export class SettleDialogComponent {
  private readonly tx = inject(TransactionsService);
  private readonly toast = inject(ToastService);
  readonly rows = input.required<TxRow[]>();
  readonly closed = output<void>();
  protected readonly error = signal('');
  protected readonly form = inject(FormBuilder).nonNullable.group({
    date: [DEMO_DATE, Validators.required],
  });

  protected pending(): number {
    return this.rows().reduce((total, r) => total + (r.bill ? r.bill.open : r.amount), 0);
  }

  protected confirm(dlg: DialogComponent): void {
    if (this.form.invalid) return void this.error.set('Informe a data de confirmação.');
    const result = this.tx.settle(this.rows().map((r) => r.id), this.form.getRawValue().date);
    if (result.error) return void this.error.set(result.error);
    dlg.close();
    this.toast.notify(result.count === 1 ? 'Movimentação confirmada.' : result.count + ' movimentações confirmadas.');
  }
}

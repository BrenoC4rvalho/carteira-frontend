import { Component, computed, inject, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { DialogComponent } from '../../shared/ui/dialog/dialog.component';
import { MonthSelectComponent } from '../../shared/ui/misc/misc.components';
import { WalletStore } from '../../core/wallet.store';
import { MACROS, STATUS_LABELS, TYPE_LABELS } from '../../core/format';
import { TransactionsService } from './transactions.service';

@Component({
  selector: 'app-tx-filters-dialog',
  imports: [DialogComponent, ReactiveFormsModule, MonthSelectComponent],
  template: `
    <app-dialog title="Filtros de movimentações" (closed)="closed.emit()" #dlg>
      <form class="stack" data-form="tx-filters" [formGroup]="form" (ngSubmit)="apply(dlg)">
        <div class="form-grid">
          <div class="field span2">
            <span>Período</span>
            <app-month-select [value]="period()" (changed)="period.set($event)" />
          </div>
          <label class="field span2"><span>Buscar</span>
            <input formControlName="search" type="search" placeholder="Buscar por descrição" />
          </label>
          <label class="field"><span>Status</span>
            <select formControlName="status">
              <option value="">Todos</option>
              @for (s of statuses; track s[0]) { <option [value]="s[0]">{{ s[1] }}</option> }
            </select>
          </label>
          <label class="field"><span>Tipo</span>
            <select formControlName="type">
              <option value="">Todos</option>
              @for (t of types; track t[0]) { <option [value]="t[0]">{{ t[1] }}</option> }
            </select>
          </label>
          <label class="field"><span>Conta bancária</span>
            <select formControlName="account">
              <option value="">Todas</option>
              @for (a of accounts(); track a.id) { <option [value]="a.id">{{ a.name }}</option> }
            </select>
          </label>
          <label class="field"><span>Meta</span>
            <select formControlName="goal">
              <option value="">Todas</option>
              @for (g of macros; track $index) { <option [value]="'' + $index">{{ g }}</option> }
            </select>
          </label>
        </div>
        <div class="dialog-foot">
          <button type="button" class="btn" (click)="clear(dlg)">Limpar filtros</button>
          <button type="submit" class="primary">Aplicar filtros</button>
        </div>
      </form>
    </app-dialog>
  `,
})
export class TxFiltersDialogComponent {
  private readonly tx = inject(TransactionsService);
  private readonly store = inject(WalletStore);
  readonly closed = output<void>();

  protected readonly statuses = Object.entries(STATUS_LABELS).filter(([k]) => k !== 'partial');
  protected readonly types = Object.entries(TYPE_LABELS);
  protected readonly macros = MACROS;
  protected readonly accounts = computed(() => this.store.wallet().accounts);
  protected readonly period = signal(this.tx.period());
  protected readonly form = inject(FormBuilder).nonNullable.group({
    search: this.tx.filters().search ?? '',
    status: this.tx.filters().status ?? '',
    type: this.tx.filters().type ?? '',
    account: this.tx.filters().account ?? '',
    goal: this.tx.filters().goal ?? '',
  });

  protected apply(dlg: DialogComponent): void {
    this.tx.apply(this.period(), this.form.getRawValue());
    dlg.close();
  }
  protected clear(dlg: DialogComponent): void {
    this.tx.clearFilters();
    dlg.close();
  }
}

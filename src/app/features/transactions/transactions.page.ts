import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IconDirective } from '../../shared/ui/icon/icon.directive';
import { EmptyStateComponent } from '../../shared/ui/misc/misc.components';
import { MoneyPipe } from '../../shared/ui/money.pipe';
import { UiRequests } from '../../core/ui-requests.service';
import { ToastService } from '../../core/toast.service';
import { nameMonth } from '../../core/format';
import { TxRow } from '../../core/models';
import { TransactionsService } from './transactions.service';
import { TxRowComponent } from './tx-row.component';
import { TxFiltersDialogComponent } from './tx-filters-dialog.component';
import { SettleDialogComponent } from './settle-dialog.component';

interface SettleRequestState {
  rows: TxRow[];
  monthMode?: 'out' | 'in';
}

@Component({
  selector: 'app-transactions-page',
  imports: [IconDirective, EmptyStateComponent, MoneyPipe, TxRowComponent, TxFiltersDialogComponent, SettleDialogComponent],
  template: `
    <div class="page-head">
      <div>
        <h1>Movimentações</h1>
        <p class="subtitle">Consulte entradas, saídas, transferências e faturas do período.</p>
      </div>
      <div class="buttons">
        <button type="button" class="btn" aria-haspopup="dialog" (click)="filtersOpen.set(true)">
          <svg appIcon="filter"></svg>Filtros{{ tx.activeFilterCount() ? ' (' + tx.activeFilterCount() + ')' : '' }}
        </button>
        <button type="button" class="primary desktop-new" (click)="requests.openMovement()">
          <svg appIcon="plus"></svg>Nova movimentação
        </button>
      </div>
    </div>
    <section class="card panel tx-table">
      <div class="section-head">
        <div class="tx-month-nav" role="group" aria-label="Navegação por mês">
          <button type="button" class="icon-btn" aria-label="Mês anterior" title="Mês anterior" (click)="tx.stepMonth(-1)"><svg appIcon="previous"></svg></button>
          <h2>Extrato · {{ monthTitle() }}</h2>
          <button type="button" class="icon-btn" aria-label="Próximo mês" title="Próximo mês" (click)="tx.stepMonth(1)"><svg appIcon="next"></svg></button>
        </div>
        <button type="button" class="primary" [disabled]="!tx.selected().size" (click)="settle(selectedRows())">
          {{ tx.selected().size ? 'Pagar selecionadas (' + tx.selected().size + ')' : 'Pagar selecionadas' }}
        </button>
      </div>
      <dl class="mb-3 flex flex-wrap gap-x-6 gap-y-1 text-sm" aria-label="Totais do período">
        <div class="flex gap-2"><dt class="muted">Entradas</dt><dd class="pos money font-bold" data-testid="total-in">{{ tx.totals().incoming | money }}</dd></div>
        <div class="flex gap-2"><dt class="muted">Saídas</dt><dd class="neg money font-bold" data-testid="total-out">{{ tx.totals().outgoing | money }}</dd></div>
      </dl>
      <div class="tx-heading">
        <label class="select-all-label">
          <input type="checkbox" aria-label="Selecionar todas as movimentações visíveis" [checked]="allSelected()" [indeterminate]="someSelected()" [disabled]="!tx.selectableIds().size" (change)="tx.toggleAll($any($event.target).checked)" />
          <span>Selecionar todas</span>
        </label>
        <span>Movimentação</span><span>Categoria / Conta</span><span>Status</span>
        <span class="right">Valor</span><span class="right">Editar</span>
      </div>
      <div id="tx-list" role="table" aria-label="Movimentações">
        @for (row of tx.filteredRows(); track row.id) {
          <app-tx-row [row]="row" [selected]="tx.selected().has(row.id)" (toggled)="tx.toggle(row.id, $event)" (edit)="edit(row)" />
        } @empty {
          <app-empty-state>Nenhuma movimentação encontrada.</app-empty-state>
        }
      </div>
      <footer class="buttons tx-bulk">
        <button type="button" class="btn" (click)="settle(outRows(), 'out')"><svg appIcon="check"></svg>Pagar todas as despesas do mês</button>
        <button type="button" class="btn" (click)="settle(inRows(), 'in')"><svg appIcon="down"></svg>Receber todas as entradas do mês</button>
      </footer>
    </section>
    @if (filtersOpen()) {
      <app-tx-filters-dialog (closed)="filtersOpen.set(false)" />
    }
    @if (settleRequest(); as req) {
      <app-settle-dialog [rows]="req.rows" [monthMode]="req.monthMode" (closed)="settleRequest.set(null)" />
    }
  `,
})
export class TransactionsPage {
  protected readonly tx = inject(TransactionsService);
  protected readonly requests = inject(UiRequests);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly filtersOpen = signal(false);
  protected readonly settleRequest = signal<SettleRequestState | null>(null);
  protected readonly monthTitle = computed(() => nameMonth(this.tx.period()));
  protected readonly selectedRows = computed(() => this.tx.rows().filter((r) => this.tx.selected().has(r.id)));
  protected readonly outRows = computed(() => this.tx.rows().filter((r) => r.type === 'out'));
  protected readonly inRows = computed(() => this.tx.rows().filter((r) => r.type === 'in'));
  protected readonly allSelected = computed(
    () => this.tx.selectableIds().size > 0 && this.tx.selected().size === this.tx.selectableIds().size,
  );
  protected readonly someSelected = computed(
    () => this.tx.selected().size > 0 && this.tx.selected().size < this.tx.selectableIds().size,
  );

  protected settle(rows: TxRow[], monthMode?: 'out' | 'in'): void {
    const eligible = this.tx.eligible(rows);
    if (!eligible.length) return this.toast.notify('Nenhuma movimentação em aberto para confirmar.');
    this.settleRequest.set({ rows: eligible, monthMode });
  }

  /** Transferencias so se editam em Contas bancarias. */
  protected edit(row: TxRow): void {
    if (row.card) return void this.router.navigate(['/cartoes', row.card]);
    if (row.type === 'transfer') {
      this.requests.openTransfer(row.id);
      return void this.router.navigateByUrl('/contas');
    }
    this.requests.openMovement(row.type, row.id);
  }
}

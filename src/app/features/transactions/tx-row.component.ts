import { Component, computed, inject, input, output } from '@angular/core';
import { TxRow } from '../../core/models';
import { WalletStore } from '../../core/wallet.store';
import { MACROS, STATUS_LABELS, formatDate } from '../../core/format';
import { IconDirective } from '../../shared/ui/icon/icon.directive';
import { IconName } from '../../shared/ui/icon/icons';
import { BadgeComponent, TileIconComponent } from '../../shared/ui/misc/misc.components';
import { MoneyPipe } from '../../shared/ui/money.pipe';
import { TransactionsService } from './transactions.service';

/** Linha responsiva de movimentacao (grade de 4 areas no celular, 6 colunas em desktop). */
@Component({
  selector: 'app-tx-row',
  imports: [IconDirective, BadgeComponent, TileIconComponent, MoneyPipe],
  host: { class: 'contents' },
  template: `
    <div class="tx" role="row">
      <input
        type="checkbox"
        [attr.aria-label]="'Selecionar ' + row().title"
        [title]="row().projected ? 'Projeção recorrente — confirmada pelos botões de lote mensal' : ''"
        [checked]="selected()"
        [disabled]="!selectable()"
        (change)="toggled.emit($any($event.target).checked)"
      />
      <div class="item-main">
        <app-tile-icon [icon]="glyph()" [tone]="row().type === 'in' ? 'green' : row().card ? 'warm' : ''" />
        <div class="grow">
          <strong>{{ row().title }}</strong>
          @if (row().mode === 'repeat' || row().mode === 'installment') {
            <span [title]="row().mode === 'repeat' ? 'Recorrente' : 'Parcela ' + row().part" [attr.aria-label]="row().mode === 'repeat' ? 'Recorrente' : 'Parcelada'"><svg appIcon="repeat"></svg></span>
          }
          @if (row().raiseDate) {
            <span class="warm-text" title="Reajuste programado"><svg appIcon="bell"></svg></span>
          }
          <div class="muted">{{ dateLabel() }}{{ row().part ? ' · ' + row().part : '' }}</div>
        </div>
      </div>
      <div class="tx-detail">{{ category() }}<br />{{ account() }}{{ goal() ? ' · ' + goal() : '' }}</div>
      <div class="tx-status"><app-badge [text]="badge().text" [kind]="badge().kind" /></div>
      <div class="tx-amount money" [class.pos]="row().type === 'in'" [class.neg]="row().type === 'out'">
        {{ row().type === 'in' ? '+ ' : row().type === 'out' ? '− ' : '' }}{{ row().amount | money }}
      </div>
      <div class="tx-actions">
        <button type="button" class="mini" title="Editar" [attr.aria-label]="'Editar ' + row().title" (click)="edit.emit()">
          <svg appIcon="pencil"></svg>
        </button>
      </div>
    </div>
  `,
})
export class TxRowComponent {
  private readonly store = inject(WalletStore);
  readonly row = input.required<TxRow>();
  readonly selected = input(false);
  readonly toggled = output<boolean>();
  readonly edit = output<void>();

  protected readonly selectable = computed(() => TransactionsService.selectable(this.row()));
  protected readonly dateLabel = computed(() => formatDate(this.row().paidAt || this.row().due));
  protected readonly glyph = computed<IconName>(() => {
    const r = this.row();
    return r.card ? 'card' : r.type === 'transfer' ? 'swap' : r.type === 'in' ? 'down' : 'up';
  });
  protected readonly goal = computed(() => (this.row().goal === null ? '' : (MACROS[this.row().goal!] ?? '')));
  protected readonly category = computed(() => {
    const r = this.row();
    if (r.type === 'transfer') return 'Transferência';
    if (r.bill) return 'Fatura de cartão';
    return this.store.catName(r.cat) + (r.sub ? ' / ' + r.sub : '');
  });
  protected readonly account = computed(() => {
    const r = this.row();
    return r.type === 'transfer'
      ? this.store.accountName(r.account) + ' → ' + this.store.accountName(r.destination)
      : this.store.accountName(r.account);
  });
  protected readonly badge = computed(() => {
    const r = this.row();
    if ((r.bill && r.bill.open > 0 && r.bill.paid > 0) || r.statusCode === 'PARTIAL') {
      return { text: STATUS_LABELS.partial, kind: 'pending' };
    }
    const s = this.store.status(r);
    return { text: STATUS_LABELS[s], kind: s };
  });
}

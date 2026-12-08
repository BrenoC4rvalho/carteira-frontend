import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BadgeComponent, MonthSelectComponent, ProgressComponent, TileIconComponent } from '../../shared/ui/misc/misc.components';
import { MoneyPipe } from '../../shared/ui/money.pipe';
import { PeriodService } from '../../core/period.service';
import { ToastService } from '../../core/toast.service';
import { CreditCard } from '../../core/models';
import { CardsService } from './cards.service';
import { CardPaymentDialogComponent } from './card-dialogs.component';

@Component({
  selector: 'app-cards-page',
  imports: [
    RouterLink,
    BadgeComponent,
    MonthSelectComponent,
    ProgressComponent,
    TileIconComponent,
    MoneyPipe,
    CardPaymentDialogComponent,
  ],
  template: `
    <div class="page-head">
      <div>
        <h1>Cartões de crédito</h1>
        <p class="subtitle">Consulte faturas, limites e vencimentos por cartão.</p>
      </div>
      <div class="buttons">
        <app-month-select [value]="period.period()" (changed)="period.setPeriod($event)" />
      </div>
    </div>

    <div class="cards-grid">
      @for (card of service.cards(); track card.id) {
        @let bill = service.invoice(card, period.period());
        @let used = service.creditUsed(card);
        @let available = service.availableLimit(card);
        <article class="card credit-card" [attr.data-card]="card.id">
          <div class="card-face">
            <app-tile-icon icon="card" tone="warm" />
            <app-badge [text]="card.digits ? card.brand + ' · •• ' + card.digits : card.brand" />
          </div>
          <h2>{{ card.name }}</h2>
          <p class="subtitle">Fatura atual em aberto</p>
          <p class="big money" [attr.data-testid]="'card-open-' + card.id">{{ bill.open | money }}</p>
          <div class="card-data">
            <span>Utilizado {{ used | money }}</span>
            <span>Disponível {{ available | money }}</span>
          </div>
          <app-progress [value]="card.limit > 0 ? (used / card.limit) * 100 : 0" />
          <div class="card-data">
            <span>Fechamento dia {{ card.closing }}</span>
            <span>Vencimento dia {{ card.due }}</span>
          </div>
          <div class="buttons card-actions">
            <a class="btn" [routerLink]="['/cartoes', card.id]">Ver detalhes</a>
            <button type="button" class="primary" [disabled]="!bill.open" (click)="openPayment(card)">
              Pagar fatura
            </button>
          </div>
        </article>
      } @empty {
        <div class="card panel blank">Nenhum cartão disponível nesta carteira.</div>
      }
    </div>

    @if (payingCardId(); as id) {
      <app-card-payment-dialog [cardId]="id" [month]="period.period()" (closed)="payingCardId.set(null)" />
    }
  `,
})
export class CardsPage {
  protected readonly service = inject(CardsService);
  protected readonly period = inject(PeriodService);
  private readonly toast = inject(ToastService);

  protected readonly payingCardId = signal<string | null>(null);

  protected openPayment(card: CreditCard): void {
    const bill = this.service.invoice(card, this.period.period());
    if (!bill.open) {
      this.toast.notify('Esta fatura não possui saldo em aberto.');
      return;
    }
    this.payingCardId.set(card.id);
  }
}

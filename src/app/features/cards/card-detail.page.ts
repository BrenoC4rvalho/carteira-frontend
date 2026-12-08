import { Component, ElementRef, HostListener, OnInit, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IconDirective } from '../../shared/ui/icon/icon.directive';
import { BadgeComponent, ProgressComponent, TileIconComponent } from '../../shared/ui/misc/misc.components';
import { StatCardComponent } from '../../shared/ui/misc/stat-card.component';
import { BrDatePipe, MoneyPipe } from '../../shared/ui/money.pipe';
import { PeriodService } from '../../core/period.service';
import { CardPurchase } from '../../core/models';
import { MONTH_NAMES, money, nameMonth, shiftMonth } from '../../core/format';
import { WalletStore } from '../../core/wallet.store';
import { CardsService, PurchaseFilters } from './cards.service';
import {
  CardPaymentDialogComponent,
  EditCardDialogComponent,
  MovePurchaseDialogComponent,
  PurchaseFiltersDialogComponent,
} from './card-dialogs.component';

const CHART_MONTHS = 6;

@Component({
  selector: 'app-card-detail-page',
  imports: [
    RouterLink,
    IconDirective,
    BadgeComponent,
    ProgressComponent,
    TileIconComponent,
    StatCardComponent,
    MoneyPipe,
    BrDatePipe,
    CardPaymentDialogComponent,
    EditCardDialogComponent,
    PurchaseFiltersDialogComponent,
    MovePurchaseDialogComponent,
  ],
  template: `
    @if (card(); as c) {
      @let b = bill()!;
      @let used = service.creditUsed(c);
      @let available = service.availableLimit(c);
      <div class="page-head card-detail-heading">
        <div class="card-detail-name">
          <a class="icon-btn" routerLink="/cartoes" aria-label="Voltar para cartões" title="Voltar para cartões">
            <svg appIcon="back"></svg>
          </a>
          <div>
            <h1>{{ c.name }}</h1>
            <div class="card-detail-meta">
              <p class="subtitle">{{ c.digits ? c.brand + ' · Final ' + c.digits : c.brand }}</p>
              <app-badge [text]="b.label" [kind]="b.label === 'Paga' ? 'paid' : b.paid ? 'pending' : ''" />
            </div>
          </div>
        </div>
        <div class="buttons">
          @if (service.canEditCard()) {
            <button type="button" class="icon-btn" aria-label="Editar cartão" title="Editar cartão" (click)="editingCard.set(true)">
              <svg appIcon="pencil"></svg>
            </button>
          }
          <button
            type="button"
            class="primary icon-btn"
            aria-label="Pagar fatura"
            title="Pagar fatura"
            [disabled]="!b.open"
            (click)="payingCard.set(true)"
          >
            <svg appIcon="wallet"></svg>
          </button>
        </div>
      </div>

      <section class="card panel detail-top">
        <div class="section-head invoice-header">
          <div class="tx-month-nav" role="group" aria-label="Navegação por mês">
            <button type="button" class="icon-btn" aria-label="Mês anterior" title="Mês anterior" (click)="stepMonth(-1)">
              <svg appIcon="previous"></svg>
            </button>
            <h2>Fatura · {{ billMonthTitle() }}</h2>
            <button type="button" class="icon-btn" aria-label="Próximo mês" title="Próximo mês" (click)="stepMonth(1)">
              <svg appIcon="next"></svg>
            </button>
          </div>
          <div class="invoice-view" role="group" aria-label="Visualização da fatura">
            <button
              type="button"
              class="btn"
              [class.active]="billMode() === 'summary'"
              [attr.aria-pressed]="billMode() === 'summary'"
              (click)="billMode.set('summary')"
            >
              <svg appIcon="list"></svg>Resumo
            </button>
            <button
              type="button"
              class="btn"
              [class.active]="billMode() === 'chart'"
              [attr.aria-pressed]="billMode() === 'chart'"
              (click)="billMode.set('chart')"
            >
              <svg appIcon="bars"></svg>Gráfico
            </button>
          </div>
          <p class="subtitle invoice-dates">
            Fechamento {{ b.close | brDate }} · Vencimento {{ b.due | brDate }}
          </p>
        </div>

        @if (billMode() === 'chart') {
          <div class="invoice-chart" role="group" aria-label="Gastos por mês de fatura">
            @for (pt of chartPoints(); track pt.month) {
              <button
                type="button"
                class="invoice-bar"
                [class.active]="pt.month === billMonth()"
                [attr.aria-pressed]="pt.month === billMonth()"
                [attr.aria-label]="pt.fullLabel"
                (click)="selectMonth(pt.month)"
              >
                <span class="invoice-bar-track">
                  <strong>{{ pt.total | money }}</strong>
                  @if (pt.total > 0) {
                    <i aria-hidden="true" [style.--bar-ratio]="pt.ratio"></i>
                  }
                </span>
                <span class="invoice-bar-label">{{ pt.shortLabel }}</span>
              </button>
            }
          </div>
        } @else {
          <div class="tiles">
            <app-stat-card label="Total da fatura" [value]="b.total" note="Compras deste ciclo" icon="card" />
            <app-stat-card label="Total pago" [value]="b.paid" note="Pagamentos registrados" icon="check" tone="green" />
            <app-stat-card label="Em aberto" [value]="b.open" note="Valor restante da fatura" icon="wallet" tone="warm" />
          </div>
          <div class="card-data">
            <span>Limite total {{ c.limit | money }}</span>
            <span>Usado {{ used | money }}</span>
            <span>Disponível {{ available | money }}</span>
          </div>
          <app-progress [value]="c.limit > 0 ? (used / c.limit) * 100 : 0" />
        }
      </section>

      <section class="card panel purchase-ledger" aria-labelledby="purchase-title">
        <div class="section-head purchase-header">
          <div>
            <h2 id="purchase-title">Lançamentos do cartão</h2>
            <p class="subtitle">
              {{ billMonthTitle() }} · {{ b.purchases.length }} {{ b.purchases.length === 1 ? 'compra' : 'compras' }}
            </p>
          </div>
          <div class="purchase-tools">
            <input
              name="purchase-search"
              type="search"
              aria-label="Pesquisar lançamentos"
              placeholder="Pesquisar lançamentos"
              [value]="query()"
              (input)="query.set($any($event.target).value)"
            />
            <button type="button" class="btn" aria-haspopup="dialog" (click)="filtersOpen.set(true)">
              <svg appIcon="filter"></svg>Filtros{{ activeFiltersCount() ? ' (' + activeFiltersCount() + ')' : '' }}
            </button>
          </div>
        </div>

        <table class="purchase-table">
          <thead>
            <tr>
              <th scope="col">Descrição</th>
              <th scope="col">Categoria</th>
              <th scope="col">Data</th>
              <th scope="col">Valor</th>
            </tr>
          </thead>
          <tbody id="purchase-rows">
            @for (item of filteredPurchases(); track item.id) {
              <tr>
                <td class="purchase-description">
                  <div class="purchase-name">
                    <app-tile-icon icon="card" tone="warm" />
                    <div>
                      <strong>{{ item.title }}</strong>
                      @if (item.part) {
                        <app-badge [text]="item.part" />
                      }
                    </div>
                  </div>
                </td>
                <td class="purchase-category">
                  {{ service.catName(item.cat) }}
                  @if (item.sub) {
                    <small>{{ item.sub }}</small>
                  }
                </td>
                <td class="purchase-date">
                  <time [attr.datetime]="item.date">{{ item.date | brDate }}</time>
                </td>
                <td class="purchase-value">
                  <div class="purchase-amount">
                    <strong>{{ item.amount | money }}</strong>
                    <details class="action-dropdown" #menu>
                      <summary class="icon-btn" [attr.aria-label]="'Ações de ' + item.title" [title]="'Ações de ' + item.title">
                        <svg appIcon="dots"></svg>
                      </summary>
                      <div class="action-menu">
                        <button type="button" class="mini" (click)="menu.open = false; movingPurchase.set(item)">
                          <svg appIcon="swap"></svg>Mover para outra fatura
                        </button>
                      </div>
                    </details>
                  </div>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="4" class="blank">
                  {{ b.purchases.length ? 'Nenhum lançamento corresponde à pesquisa ou aos filtros.' : 'Nenhuma compra nesta fatura.' }}
                </td>
              </tr>
            }
          </tbody>
        </table>
      </section>

      @if (payingCard()) {
        <app-card-payment-dialog [cardId]="c.id" [month]="billMonth()" (closed)="payingCard.set(false)" />
      }
      @if (editingCard()) {
        <app-edit-card-dialog [cardId]="c.id" (closed)="editingCard.set(false)" />
      }
      @if (filtersOpen()) {
        <app-purchase-filters-dialog
          [current]="filters()"
          (applied)="filters.set($event)"
          (closed)="filtersOpen.set(false)"
        />
      }
      @if (movingPurchase(); as item) {
        <app-move-purchase-dialog [cardId]="c.id" [purchase]="item" (closed)="movingPurchase.set(null)" />
      }
    }
  `,
})
export class CardDetailPage implements OnInit {
  protected readonly service = inject(CardsService);
  private readonly store = inject(WalletStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly period = inject(PeriodService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly cardId = signal('');
  protected readonly billMonth = signal(this.period.period());
  protected readonly chartStart = signal(shiftMonth(this.period.period(), -4));
  protected readonly billMode = signal<'summary' | 'chart'>('summary');
  protected readonly query = signal('');
  protected readonly filters = signal<PurchaseFilters>({});

  protected readonly payingCard = signal(false);
  protected readonly editingCard = signal(false);
  protected readonly filtersOpen = signal(false);
  protected readonly movingPurchase = signal<CardPurchase | null>(null);

  protected readonly card = computed(() => this.service.findCard(this.cardId()));
  protected readonly bill = computed(() => {
    const c = this.card();
    return c ? this.service.invoice(c, this.billMonth()) : null;
  });
  protected readonly billMonthTitle = computed(() => nameMonth(this.billMonth()));
  protected readonly activeFiltersCount = computed(
    () => Object.values(this.filters()).filter(Boolean).length,
  );
  protected readonly filteredPurchases = computed(() => {
    const b = this.bill();
    return b ? this.service.filterPurchases(b.purchases, this.query(), this.filters()) : [];
  });
  protected readonly chartPoints = computed(() => {
    const c = this.card();
    if (!c) return [];
    const pts = Array.from({ length: CHART_MONTHS }, (_, i) => {
      const month = shiftMonth(this.chartStart(), i);
      const total = this.service.invoice(c, month).total;
      return { month, total };
    });
    const scale = Math.max(1, ...pts.map((p) => p.total));
    return pts.map(({ month, total }) => ({
      month,
      total,
      ratio: total / scale,
      shortLabel: MONTH_NAMES[Number(month.slice(5, 7)) - 1].slice(0, 3) + '/' + month.slice(0, 4),
      fullLabel: nameMonth(month) + ' · ' + money(total),
    }));
  });

  constructor() {
    effect(() => {
      if (!this.store.loading() && this.cardId() && !this.card()) {
        void this.router.navigateByUrl('/cartoes');
      }
    });
  }

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = params.get('id') ?? '';
      this.cardId.set(id);
      const m = this.period.period();
      this.billMonth.set(m);
      this.chartStart.set(shiftMonth(m, -4));
      this.query.set('');
      this.filters.set({});
      if (id) void this.service.ensureInvoiceLoaded(id, m);
    });
  }

  protected stepMonth(offset: number): void {
    this.selectMonth(shiftMonth(this.billMonth(), offset));
  }

  protected selectMonth(month: string): void {
    this.billMonth.set(month);
    if (month < this.chartStart()) this.chartStart.set(month);
    const last = shiftMonth(this.chartStart(), CHART_MONTHS - 1);
    if (month > last) this.chartStart.set(shiftMonth(month, 1 - CHART_MONTHS));
    const id = this.cardId();
    if (id) void this.service.ensureInvoiceLoaded(id, month);
  }

  @HostListener('document:click', ['$event'])
  protected onDocClick(event: MouseEvent): void {
    const openMenu = this.host.nativeElement.querySelector<HTMLDetailsElement>('.action-dropdown[open]');
    if (openMenu && !openMenu.contains(event.target as Node)) openMenu.open = false;
  }

  @HostListener('document:keydown.escape')
  protected onEsc(): void {
    const openMenu = this.host.nativeElement.querySelector<HTMLDetailsElement>('.action-dropdown[open]');
    if (openMenu) {
      openMenu.open = false;
      openMenu.querySelector('summary')?.focus();
    }
  }
}

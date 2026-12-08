import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GOAL_CODES, decimalToCents } from '../../core/api-mappers';
import { DemoModeService } from '../../core/demo-mode.service';
import { MACROS, MONTH_NAMES, money, nameMonth, shiftMonth, sum } from '../../core/format';
import { PeriodService } from '../../core/period.service';
import { UiRequests } from '../../core/ui-requests.service';
import { WalletStore } from '../../core/wallet.store';
import { IconDirective } from '../../shared/ui/icon/icon.directive';
import { MonthSelectComponent, ProgressComponent, TileIconComponent } from '../../shared/ui/misc/misc.components';
import { StatCardComponent } from '../../shared/ui/misc/stat-card.component';
import { BrDatePipe, MoneyPipe } from '../../shared/ui/money.pipe';

const tickFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const formatTick = (cents: number): string =>
  cents === 0
    ? 'R$ 0'
    : cents >= 100000
      ? 'R$ ' + tickFormatter.format(cents / 100000) + ' mil'
      : money(cents);

@Component({
  selector: 'app-dashboard-page',
  imports: [
    RouterLink,
    IconDirective,
    MonthSelectComponent,
    ProgressComponent,
    TileIconComponent,
    StatCardComponent,
    MoneyPipe,
    BrDatePipe,
  ],
  template: `
    <div class="page-head">
      <div>
        <h1>Visão geral</h1>
        <p class="subtitle">Acompanhe o que entra, o que sai e como estão suas metas.</p>
      </div>
      <div class="buttons">
        <app-month-select [value]="period.period()" (changed)="period.setPeriod($event)" />
        <button type="button" class="primary desktop-new" (click)="requests.openMovement()">
          <svg appIcon="plus"></svg>Nova movimentação
        </button>
      </div>
    </div>

    <div class="tiles">
      <app-stat-card
        label="Saldo consolidado"
        [value]="totalBalance()"
        [note]="'Em ' + wallet().accounts.length + ' contas bancárias'"
        icon="wallet"
        tone="warm"
      />
      <app-stat-card
        label="Entradas do mês"
        [value]="stats().incoming"
        note="Receitas previstas e recebidas"
        icon="down"
        tone="green"
      />
      <app-stat-card
        label="Saídas do mês"
        [value]="stats().outgoing"
        note="Despesas e faturas consolidadas"
        icon="up"
        tone="red"
      />
      <app-stat-card
        label="Balanço previsto"
        [value]="stats().predicted"
        note="Saldo projetado para o fim do mês"
        icon="trend"
      />
    </div>

    @if (alerts().length) {
      <section class="alert">
        <app-tile-icon icon="bell" tone="warm" />
        <div>
          <h2>Reajuste no próximo mês</h2>
          @for (row of alerts(); track row.id) {
            <p>
              <strong>{{ row.title }}</strong> passará de {{ row.amount | money }} para
              <strong>{{ row.raiseAmount! | money }}</strong> na cobrança de {{ row.raiseDate | brDate }}.
            </p>
          }
        </div>
      </section>
    }

    <div class="dash-grid">
      <section class="card panel">
        <div class="section-head">
          <div>
            <h2>Fluxo de caixa</h2>
            <p class="subtitle">Entradas e saídas nos últimos seis meses</p>
          </div>
        </div>
        <div class="legend">
          <span class="key" style="--swatch:#ff782c">Entradas</span>
          <span class="key" style="--swatch:#626476">Saídas</span>
        </div>
        <div class="chart">
          <div class="axis">
            @for (t of chartData().ticks; track $index) {
              <span>{{ t }}</span>
            }
          </div>
          <div class="plot">
            <div class="grid-lines">
              @for (t of chartData().ticks; track $index) {
                <i></i>
              }
            </div>
            @for (c of chartData().clusters; track c.month) {
              <div class="cluster" [class.current]="c.current" [title]="c.label">
                <div class="bars">
                  <i style="--swatch:#ff782c" [style.--bar]="c.inPct + '%'"></i>
                  <i style="--swatch:#626476" [style.--bar]="c.outPct + '%'"></i>
                </div>
                <button type="button" [attr.aria-label]="c.label" (click)="period.setPeriod(c.month)">
                  {{ c.short }}
                </button>
              </div>
            }
          </div>
        </div>
      </section>

      <section class="card panel">
        <div class="section-head">
          <div>
            <h2>Metas do mês</h2>
            <p class="subtitle">Percentual da receita · gasto / meta</p>
          </div>
          <a class="mini" routerLink="/configuracoes" fragment="goal-settings">Ver metas</a>
        </div>
        <div class="goals">
          @for (g of goalRows(); track g.name) {
            <div>
              <div class="goal-meta">
                <strong>{{ g.name }}</strong>
                <span><b [class.over]="g.over">{{ g.actualLabel }}</b> / {{ g.target }}%</span>
              </div>
              <app-progress [value]="g.progress" [target]="g.target" [color]="g.over ? '#fa807d' : ''" />
            </div>
          }
        </div>
      </section>
    </div>

    <div class="dash-grid bottom-grid">
      <section class="card panel">
        <div class="section-head">
          <div>
            <h2>Faturas de cartão</h2>
            <p class="subtitle">Valores em aberto no mês</p>
          </div>
          <a class="mini" routerLink="/cartoes">Ver cartões</a>
        </div>
        @if (cardBills().length) {
          <div class="rows">
            @for (item of cardBills(); track item.id) {
              <div class="row">
                <app-tile-icon icon="card" tone="warm" />
                <div class="grow">
                  <p>{{ item.name }}</p>
                  <small>Vence em {{ item.due | brDate }}</small>
                </div>
                <div class="right">
                  <p class="money">{{ item.open | money }}</p>
                  <small>{{ item.label }}</small>
                </div>
                <a class="icon-btn" [routerLink]="['/cartoes', item.id]" [attr.aria-label]="'Abrir fatura de ' + item.name">
                  <svg appIcon="dots"></svg>
                </a>
              </div>
            }
          </div>
        } @else {
          <p class="blank">Nenhum cartão nesta carteira.</p>
        }
      </section>

      <section class="card panel">
        <div class="section-head">
          <div>
            <h2>Próximas despesas</h2>
            <p class="subtitle">Contas em aberto no mês</p>
          </div>
          <a class="mini" routerLink="/movimentacoes">Ver extrato</a>
        </div>
        @for (row of upcoming(); track row.id) {
          <div class="row">
            <app-tile-icon [icon]="row.mode === 'repeat' ? 'repeat' : 'wallet'" />
            <div class="grow">
              <p>{{ row.title }}</p>
              <small>{{ row.due | brDate }}</small>
            </div>
            <p class="money">{{ row.amount | money }}</p>
          </div>
        } @empty {
          <p class="blank">Nenhuma despesa a vencer.</p>
        }
      </section>
    </div>
  `,
})
export class DashboardPage {
  private readonly store = inject(WalletStore);
  private readonly demo = inject(DemoModeService);
  protected readonly period = inject(PeriodService);
  protected readonly requests = inject(UiRequests);

  protected readonly wallet = this.store.wallet;
  protected readonly totalBalance = computed(() => this.store.totalBalance());
  protected readonly stats = computed(() => this.store.summary(this.period.period()));

  protected readonly alerts = computed(() => {
    if (!this.demo.isDemo()) {
      return this.wallet().alerts ?? [];
    }
    const nextMonth = shiftMonth(this.period.period(), 1);
    const matches = this.wallet().tx.filter(
      (r) => r.raiseDate?.startsWith(nextMonth) && r.due < r.raiseDate,
    );
    return [...new Map(matches.map((r) => [r.series || r.id, r])).values()];
  });

  protected readonly chartData = computed(() => {
    const p = this.period.period();
    const points = Array.from({ length: 6 }, (_, i) => shiftMonth(p, i - 5));
    const amounts = points.map((m) => this.store.summary(m));
    const maxVal = Math.max(...amounts.flatMap((a) => [a.incoming, a.outgoing]));
    const ceiling = Math.max(400000, Math.ceil(maxVal / 200000) * 200000);
    const ticks = Array.from({ length: 5 }, (_, i) => formatTick((ceiling * (4 - i)) / 4));
    const clusters = points.map((month, i) => {
      const item = amounts[i];
      return {
        month,
        current: month === p,
        short: MONTH_NAMES[Number(month.slice(5, 7)) - 1].slice(0, 3),
        inPct: (item.incoming / ceiling) * 100,
        outPct: (item.outgoing / ceiling) * 100,
        label:
          nameMonth(month) +
          ' · Entradas ' +
          money(item.incoming) +
          ' · Saídas ' +
          money(item.outgoing),
      };
    });
    return { ticks, clusters };
  });

  protected readonly goalRows = computed(() => {
    const p = this.period.period();
    const st = this.stats();
    const w = this.wallet();

    if (!this.demo.isDemo()) {
      const ov = this.store.monthlyOverview(p);
      if (ov) {
        const incoming = decimalToCents(ov.plannedIncome);
        return MACROS.map((name, index) => {
          const code = GOAL_CODES[index];
          const g = ov.goals.find((item) => item.code === code);
          const totalSpend = g
            ? decimalToCents(g.confirmedSpending) + decimalToCents(g.projectedAdditional)
            : 0;
          const target = g ? Math.round(Number(g.percentage)) : w.goals[index];
          const actual = incoming ? Math.round((totalSpend / incoming) * 1000) / 10 : null;
          const over = actual === null ? totalSpend > 0 : actual > target;
          return {
            name,
            target,
            over,
            actualLabel: actual === null ? '—' : actual.toLocaleString('pt-BR') + '%',
            progress: actual ?? (over ? 100 : 0),
          };
        });
      }
    }

    return MACROS.map((name, index) => {
      const txSpend = sum(st.rows.filter((r) => r.type === 'out' && r.goal === index).map((r) => r.amount));
      const cardSpend = sum(
        w.cards.flatMap((c) =>
          this.store.invoice(c, p).purchases.filter((item) => item.goal === index).map((item) => item.amount),
        ),
      );
      const totalSpend = txSpend + cardSpend;
      const actual = st.incoming ? Math.round((totalSpend / st.incoming) * 1000) / 10 : null;
      const target = w.goals[index];
      const over = actual === null ? totalSpend > 0 : actual > target;
      return {
        name,
        target,
        over,
        actualLabel: actual === null ? '—' : actual.toLocaleString('pt-BR') + '%',
        progress: actual ?? (over ? 100 : 0),
      };
    });
  });

  protected readonly cardBills = computed(() => {
    const p = this.period.period();
    return this.wallet().cards.map((card) => {
      const bill = this.store.invoiceForDueMonth(card, p);
      return { id: card.id, name: card.name, due: bill.due, open: bill.open, label: bill.label };
    });
  });

  protected readonly upcoming = computed(() => {
    const refDate = this.period.defaultDate();
    return this.stats()
      .rows.filter((r) => r.type === 'out' && !r.paidAt && r.due >= refDate)
      .sort((a, b) => a.due.localeCompare(b.due))
      .slice(0, 3);
  });
}

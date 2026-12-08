import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CardConfigPreviewDto } from '../../core/api-types';
import { DemoModeService } from '../../core/demo-mode.service';
import { formatDate, nameMonth, newId, shiftMonth } from '../../core/format';
import { CardPurchase } from '../../core/models';
import { PeriodService } from '../../core/period.service';
import { ToastService } from '../../core/toast.service';
import { DialogComponent } from '../../shared/ui/dialog/dialog.component';
import { FieldComponent } from '../../shared/ui/field/field.component';
import { MoneyPipe } from '../../shared/ui/money.pipe';
import { CardsService, PurchaseFilters } from './cards.service';

@Component({
  selector: 'app-card-payment-dialog',
  imports: [ReactiveFormsModule, DialogComponent, FieldComponent, MoneyPipe],
  template: `
    <app-dialog title="Pagar fatura" [subtitle]="subtitle()" (closed)="closed.emit()" #dlg>
      <form class="stack" data-form="card-payment" [formGroup]="form" (ngSubmit)="submit(dlg)" novalidate>
        <p>Em aberto <strong>{{ openAmount() | money }}</strong></p>
        <div class="form-grid">
          <app-field label="Valor do pagamento (R$)" span="amount">
            <input type="number" step="0.01" min="0.01" [max]="openAmount() / 100" formControlName="amount" />
          </app-field>
          <app-field label="Conta bancária">
            <select formControlName="account">
              <option value="">Selecione</option>
              @for (a of service.accounts(); track a.id) {
                <option [value]="a.id">{{ a.name }}</option>
              }
            </select>
          </app-field>
          <app-field label="Data do pagamento">
            <input type="date" formControlName="date" />
          </app-field>
        </div>
        <p class="form-error" role="alert">{{ error() }}</p>
        <div class="dialog-foot">
          <button type="button" class="btn" (click)="dlg.close()">Cancelar</button>
          <button type="submit" class="primary" [disabled]="busy()">Confirmar pagamento</button>
        </div>
      </form>
    </app-dialog>
  `,
})
export class CardPaymentDialogComponent implements OnInit {
  protected readonly service = inject(CardsService);
  private readonly periodService = inject(PeriodService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder).nonNullable;

  readonly cardId = input.required<string>();
  readonly month = input.required<string>();
  readonly closed = output<void>();

  protected readonly error = signal('');
  protected readonly busy = signal(false);
  private idempotencyKey = newId();
  private lastSig = '';

  protected readonly card = computed(() => this.service.findCard(this.cardId()));
  protected readonly openAmount = computed(() => {
    const c = this.card();
    return c ? this.service.invoice(c, this.month()).open : 0;
  });
  protected readonly subtitle = computed(() => (this.card()?.name ?? '') + ' · ' + nameMonth(this.month()));

  protected readonly form = this.fb.group({
    amount: [0, Validators.required],
    account: ['', Validators.required],
    date: [this.periodService.defaultDate(), Validators.required],
  });

  ngOnInit(): void {
    const c = this.card();
    if (c) {
      const open = this.service.invoice(c, this.month()).open;
      this.form.reset({
        amount: Number((open / 100).toFixed(2)),
        account: c.account || this.service.accounts()[0]?.id || '',
        date: this.periodService.defaultDate(),
      });
    }
  }

  protected async submit(dlg: DialogComponent): Promise<void> {
    this.error.set('');
    const raw = this.form.getRawValue();
    const sig = `${raw.amount}|${raw.account}|${raw.date}|${this.cardId()}|${this.month()}`;
    if (sig !== this.lastSig) {
      this.idempotencyKey = newId();
      this.lastSig = sig;
    }

    this.busy.set(true);
    try {
      const res = await this.service.payInvoice(
        this.cardId(),
        this.month(),
        {
          amount: Number(raw.amount),
          account: raw.account,
          date: raw.date,
        },
        this.idempotencyKey,
      );
      if (!res.ok) return void this.error.set(res.error);
      dlg.close();
      this.toast.notify(res.message);
    } finally {
      this.busy.set(false);
    }
  }
}

@Component({
  selector: 'app-edit-card-dialog',
  imports: [ReactiveFormsModule, DialogComponent, FieldComponent],
  template: `
    <app-dialog title="Editar cartão" [subtitle]="card()?.name ?? ''" (closed)="closed.emit()" #dlg>
      <form class="stack" data-form="edit-card" [formGroup]="form" (ngSubmit)="submit(dlg)" novalidate>
        <div class="form-grid">
          @if (!demo.isDemo()) {
            <app-field label="Nome do cartão" span="span2">
              <input formControlName="name" maxlength="100" />
            </app-field>
          }
          <app-field label="Limite total (R$)" span="span2">
            <input type="number" step="0.01" min="0.01" formControlName="limit" />
          </app-field>
          <app-field label="Dia de fechamento">
            <input type="number" min="1" max="31" step="1" formControlName="closing" (change)="refreshPreview()" />
          </app-field>
          <app-field label="Dia de vencimento">
            <input type="number" min="1" max="31" step="1" formControlName="due" (change)="refreshPreview()" />
          </app-field>
        </div>
        @if (preview(); as p) {
          <p class="notice" data-testid="card-cycle-preview">
            Novo ciclo vigora em {{ fmtDate(p.effectiveFrom) }} · 1º fechamento {{ fmtDate(p.firstClosingDate) }} · 1º vencimento {{ fmtDate(p.firstDueDate) }}.
          </p>
        }
        <p class="form-error" role="alert">{{ error() }}</p>
        <div class="dialog-foot">
          <button type="button" class="btn" (click)="dlg.close()">Cancelar</button>
          <button type="submit" class="primary" [disabled]="busy()">Salvar cartão</button>
        </div>
      </form>
    </app-dialog>
  `,
})
export class EditCardDialogComponent implements OnInit {
  private readonly service = inject(CardsService);
  protected readonly demo = inject(DemoModeService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder).nonNullable;

  readonly cardId = input.required<string>();
  readonly closed = output<void>();

  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly preview = signal<CardConfigPreviewDto | null>(null);
  protected readonly fmtDate = formatDate;
  protected readonly card = computed(() => this.service.findCard(this.cardId()));
  protected readonly form = this.fb.group({
    name: [''],
    limit: [0, Validators.required],
    closing: [1, Validators.required],
    due: [10, Validators.required],
  });

  ngOnInit(): void {
    const c = this.card();
    if (c) {
      this.form.reset({
        name: c.name,
        limit: Number((c.limit / 100).toFixed(2)),
        closing: c.closing,
        due: c.due,
      });
    }
  }

  protected async refreshPreview(): Promise<void> {
    if (this.demo.isDemo()) return;
    const c = this.card();
    const raw = this.form.getRawValue();
    const closing = Number(raw.closing);
    const due = Number(raw.due);
    if (!c || (closing === c.closing && due === c.due)) {
      this.preview.set(null);
      return;
    }
    if (closing >= 1 && closing <= 31 && due >= 1 && due <= 31) {
      this.preview.set(await this.service.previewCycle(this.cardId(), closing, due));
    }
  }

  protected async submit(dlg: DialogComponent): Promise<void> {
    this.error.set('');
    const raw = this.form.getRawValue();
    this.busy.set(true);
    try {
      const res = await this.service.editCard(this.cardId(), {
        name: raw.name,
        limit: Number(raw.limit),
        closing: Number(raw.closing),
        due: Number(raw.due),
      });
      if (!res.ok) return void this.error.set(res.error);
      dlg.close();
      this.toast.notify(res.message);
    } finally {
      this.busy.set(false);
    }
  }
}

@Component({
  selector: 'app-purchase-filters-dialog',
  imports: [ReactiveFormsModule, DialogComponent, FieldComponent],
  template: `
    <app-dialog title="Filtros de lançamentos" (closed)="closed.emit()" #dlg>
      <form class="stack" data-form="purchase-filters" [formGroup]="form" (ngSubmit)="submit(dlg)">
        <app-field label="Categoria">
          <select formControlName="category">
            <option value="">Todas</option>
            @for (c of service.categories(); track c.id) {
              <option [value]="c.id">{{ c.name }}</option>
            }
          </select>
        </app-field>
        <app-field label="Parcelamento">
          <select formControlName="installment">
            <option value="">Todos</option>
            <option value="installment">Parceladas</option>
            <option value="single">Sem parcelamento</option>
          </select>
        </app-field>
        <div class="dialog-foot">
          <button type="button" class="btn" (click)="dlg.close()">Cancelar</button>
          <button type="submit" class="primary">Aplicar filtros</button>
        </div>
      </form>
    </app-dialog>
  `,
})
export class PurchaseFiltersDialogComponent implements OnInit {
  protected readonly service = inject(CardsService);
  private readonly fb = inject(FormBuilder).nonNullable;

  readonly current = input.required<PurchaseFilters>();
  readonly applied = output<PurchaseFilters>();
  readonly closed = output<void>();

  protected readonly form = this.fb.group({
    category: [''],
    installment: ['' as '' | 'installment' | 'single'],
  });

  ngOnInit(): void {
    this.form.reset({
      category: this.current().category ?? '',
      installment: this.current().installment ?? '',
    });
  }

  protected submit(dlg: DialogComponent): void {
    this.applied.emit(this.form.getRawValue());
    dlg.close();
  }
}

@Component({
  selector: 'app-move-purchase-dialog',
  imports: [ReactiveFormsModule, DialogComponent, FieldComponent, MoneyPipe],
  template: `
    <app-dialog title="Mover para outra fatura" [subtitle]="'Fatura atual · ' + currentMonthLabel()" (closed)="closed.emit()" #dlg>
      <form class="stack" data-form="move-purchase" [formGroup]="form" (ngSubmit)="submit(dlg)" novalidate>
        <p>{{ purchase().title }} · <strong>{{ purchase().amount | money }}</strong></p>
        <app-field label="Fatura de destino">
          <select formControlName="month">
            @for (opt of monthOptions(); track opt.value) {
              <option [value]="opt.value">{{ opt.label }}</option>
            }
          </select>
        </app-field>
        @if (!demo.isDemo()) {
          <app-field label="Motivo da alteração">
            <input formControlName="reason" maxlength="255" placeholder="Ex. Operadora cobrou no ciclo seguinte" />
          </app-field>
        }
        <p class="form-error" role="alert">{{ error() }}</p>
        <div class="dialog-foot">
          <button type="button" class="btn" (click)="dlg.close()">Cancelar</button>
          <button type="submit" class="primary" [disabled]="busy()">Mover lançamento</button>
        </div>
      </form>
    </app-dialog>
  `,
})
export class MovePurchaseDialogComponent implements OnInit {
  private readonly service = inject(CardsService);
  protected readonly demo = inject(DemoModeService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder).nonNullable;

  readonly cardId = input.required<string>();
  readonly purchase = input.required<CardPurchase>();
  readonly closed = output<void>();

  protected readonly error = signal('');
  protected readonly busy = signal(false);
  private idempotencyKey = newId();
  private lastSig = '';

  protected readonly currentMonthLabel = computed(() => nameMonth(this.purchase().month));
  protected readonly monthOptions = computed(() =>
    [-1, 1].map((offset) => {
      const value = shiftMonth(this.purchase().month, offset);
      return { value, label: nameMonth(value) };
    }),
  );

  protected readonly form = this.fb.group({
    month: ['', Validators.required],
    reason: ['Ajuste de ciclo da fatura'],
  });

  ngOnInit(): void {
    this.form.reset({
      month: shiftMonth(this.purchase().month, 1),
      reason: 'Ajuste de ciclo da fatura',
    });
  }

  protected async submit(dlg: DialogComponent): Promise<void> {
    this.error.set('');
    const raw = this.form.getRawValue();
    const sig = `${this.purchase().id}|${raw.month}|${raw.reason}`;
    if (sig !== this.lastSig) {
      this.idempotencyKey = newId();
      this.lastSig = sig;
    }

    this.busy.set(true);
    try {
      const res = await this.service.movePurchase(
        this.cardId(),
        this.purchase().id,
        raw.month,
        raw.reason,
        this.idempotencyKey,
      );
      if (!res.ok) return void this.error.set(res.error);
      dlg.close();
      this.toast.notify(res.message);
    } finally {
      this.busy.set(false);
    }
  }
}

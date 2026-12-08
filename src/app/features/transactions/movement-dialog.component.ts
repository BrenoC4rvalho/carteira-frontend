import { Component, ElementRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { DemoModeService } from '../../core/demo-mode.service';
import { MACROS, money, newId } from '../../core/format';
import { PeriodService } from '../../core/period.service';
import { ToastService } from '../../core/toast.service';
import { MovementRequest } from '../../core/ui-requests.service';
import { WalletStore } from '../../core/wallet.store';
import { ConfirmDialogComponent } from '../../shared/ui/confirm/confirm-dialog.component';
import { DialogComponent } from '../../shared/ui/dialog/dialog.component';
import { FieldComponent } from '../../shared/ui/field/field.component';
import { IconDirective } from '../../shared/ui/icon/icon.directive';
import { ActionResult, MovementService, MovementValues } from './movement.service';

const notBlank: ValidatorFn = (c: AbstractControl) =>
  typeof c.value === 'string' && !c.value.trim() ? { required: true } : null;

/** Dialogo de Saida/Entrada (criacao e edicao). Transferencia nao existe aqui: fica em Contas bancarias. */
@Component({
  selector: 'app-movement-dialog',
  imports: [ReactiveFormsModule, DialogComponent, FieldComponent, ConfirmDialogComponent, IconDirective],
  template: `
    <app-dialog [title]="title()" (closed)="closed.emit()" #dlg>
      <form class="stack" data-form="movement" [formGroup]="form" (ngSubmit)="submit(dlg)" novalidate>
        <div class="tabs movement-types" role="group" aria-label="Tipo da movimentação">
          <button
            type="button"
            class="btn"
            [class.active]="type() === 'out'"
            [attr.aria-pressed]="type() === 'out'"
            [disabled]="typeLocked() && type() !== 'out'"
            (click)="switchType('out')"
          >
            <svg appIcon="up"></svg>Saída
          </button>
          <button
            type="button"
            class="btn"
            [class.active]="type() === 'in'"
            [attr.aria-pressed]="type() === 'in'"
            [disabled]="typeLocked() && type() !== 'in'"
            (click)="switchType('in')"
          >
            <svg appIcon="down"></svg>Entrada
          </button>
        </div>

        <div class="form-grid movement-grid">
          <app-field [label]="amountLabel()" icon="currency" [required]="true" span="amount" [error]="err('amount')">
            <input type="number" step="0.01" min="0.01" formControlName="amount" placeholder="0,00" [attr.aria-invalid]="invalid('amount')" />
          </app-field>
          <app-field label="Data de pagamento / vencimento" icon="calendar" [required]="true" [error]="err('due')">
            <input type="date" formControlName="due" [attr.aria-invalid]="invalid('due')" />
          </app-field>
          <app-field label="Descrição" icon="list" [required]="true" span="span2" [error]="err('title')">
            <input formControlName="title" maxlength="100" placeholder="Ex. Supermercado da semana" [attr.aria-invalid]="invalid('title')" />
          </app-field>
          <app-field label="Conta bancária" icon="bank" [required]="!isProjectedEdit()" [error]="err('account')">
            <select formControlName="account" [attr.aria-invalid]="invalid('account')">
              <option value="">Selecione</option>
              @for (a of accounts(); track a.id) { <option [value]="a.id">{{ a.name }}</option> }
            </select>
          </app-field>
          <app-field label="Categoria" icon="tag" [required]="!isProjectedEdit()" [error]="err('cat')">
            <select formControlName="cat" [attr.aria-invalid]="invalid('cat')">
              <option value="">Selecione</option>
              @for (c of categories(); track c.id) { <option [value]="c.id">{{ c.name }}</option> }
            </select>
          </app-field>
          <app-field label="Subcategoria" icon="tag" [optional]="true" [span]="type() === 'out' ? '' : 'span2'">
            <select formControlName="sub">
              <option value="">Sem subcategoria</option>
              @for (s of subs(); track s) { <option [value]="s">{{ s }}</option> }
            </select>
          </app-field>
          @if (type() === 'out') {
            <app-field label="Meta vinculada" icon="trend" [required]="!isProjectedEdit()" [error]="err('goal')">
              <select formControlName="goal" [attr.aria-invalid]="invalid('goal')">
                <option value="">Selecione</option>
                @for (g of macros; track $index) { <option [value]="'' + $index">{{ g }}</option> }
              </select>
            </app-field>
          }
        </div>

        <div class="movement-payment">
          <label class="switch">
            <input type="checkbox" formControlName="paid" aria-describedby="movement-payment-help" />Já foi pago/recebido?
          </label>
          <span class="payment-info" title="Ative se o valor já saiu ou entrou na conta bancária." aria-hidden="true"><svg appIcon="info"></svg></span>
          <span class="movement-help" id="movement-payment-help">
            {{
              !demo.isDemo() && mode() === 'repeat'
                ? 'Recorrências são criadas como projeções e confirmadas pelo lote mensal em Movimentações.'
                : 'Ative se o valor já saiu ou entrou na conta bancária.'
            }}
          </span>
        </div>

        <app-field label="Frequência da movimentação" icon="repeat" [required]="!modeLocked()">
          <select formControlName="mode">
            <option value="single">Única</option>
            <option value="installment">Parcelada</option>
            <option value="repeat">Recorrente / Assinatura</option>
          </select>
        </app-field>
        @if (installment()) {
          <div class="form-grid movement-grid">
            <app-field label="Quantidade de parcelas" icon="list" [required]="true" [error]="err('count')">
              <input type="number" min="2" max="60" step="1" formControlName="count" [attr.aria-invalid]="invalid('count')" />
            </app-field>
            <p class="notice" id="installment-preview">{{ preview() }}</p>
          </div>
        }
        @if (mode() === 'repeat') {
          <app-field label="Periodicidade" icon="calendar" [required]="true">
            <select formControlName="frequency">
              <option value="1">Mensal</option>
              <option value="2">Bimestral (2 em 2 meses)</option>
              <option value="12">Anual</option>
            </select>
          </app-field>
          @if (type() === 'out') {
            <label class="switch"><input type="checkbox" formControlName="raise" />Alerta de reajuste de preço</label>
            @if (raise()) {
              <div class="form-grid movement-grid">
                <app-field label="Quando reajustar" icon="calendar" [required]="true">
                  <select formControlName="raiseMethod">
                    <option value="date">A partir de uma data</option>
                    <option value="offset">Após X meses</option>
                  </select>
                </app-field>
                @if (raiseMethod() === 'date') {
                  <app-field label="Data do reajuste" icon="calendar" [required]="true" [error]="err('raiseDate')">
                    <input type="date" formControlName="raiseDate" />
                  </app-field>
                } @else {
                  <app-field label="Após quantos meses?" icon="calendar" [required]="true" [error]="err('raiseMonths')">
                    <input type="number" min="1" max="120" formControlName="raiseMonths" />
                  </app-field>
                }
                <app-field label="Novo valor (R$)" icon="currency" [required]="true" [error]="err('raiseAmount')">
                  <input type="number" step="0.01" min="0.01" formControlName="raiseAmount" />
                </app-field>
              </div>
            }
          }
        }
        @if (canCancelExisting()) {
          <button type="button" class="btn danger" [disabled]="busy()" (click)="confirmCancel.set(true)">
            {{ editInstalled() ? 'Cancelar apenas esta parcela' : 'Cancelar movimentação' }}
          </button>
        }

        <p class="form-error" role="alert">{{ error() }}</p>
        <div class="dialog-foot">
          <button type="button" class="btn" (click)="dlg.close()">Cancelar</button>
          <button type="submit" class="primary" [disabled]="busy()">
            <svg appIcon="check"></svg>{{ existing() ? 'Salvar alterações' : 'Criar movimentação' }}
          </button>
        </div>
      </form>
    </app-dialog>

    @if (scope()) {
      <app-dialog title="Editar recorrência" (closed)="scope.set(null)" #sdlg>
        <form class="stack" data-form="repeat-scope" (submit)="$event.preventDefault(); applyScope(sdlg, dlg)">
          <p class="notice">Selecione quais movimentações recebem as alterações.</p>
          <label class="field"><span>Aplicar alterações</span>
            <select name="scope" [value]="scopeChoice()" (change)="scopeChoice.set($any($event.target).value)">
              <option value="one">Apenas nesta movimentação</option>
              <option value="future">Nesta e em todas as futuras</option>
            </select>
          </label>
          <p class="form-error" role="alert">{{ scopeError() }}</p>
          <div class="dialog-foot">
            <button type="button" class="btn" (click)="sdlg.close()">Cancelar</button>
            <button type="submit" class="primary" [disabled]="busy()">Aplicar</button>
          </div>
        </form>
      </app-dialog>
    }
    @if (confirmCancel()) {
      <app-confirm-dialog
        [title]="editInstalled() ? 'Cancelar parcela' : 'Cancelar movimentação'"
        [description]="
          editInstalled()
            ? 'Esta ação remove a parcela e reverte seu efeito no saldo. As demais parcelas continuam na carteira.'
            : 'Esta ação cancela a movimentação e compensa eventuais baixas ativas no saldo bancário.'
        "
        [error]="cancelError()"
        (confirmed)="cancelPart(dlg)"
        (closed)="confirmCancel.set(false)"
      />
    }
  `,
})
export class MovementDialogComponent implements OnInit {
  private readonly store = inject(WalletStore);
  private readonly service = inject(MovementService);
  private readonly toast = inject(ToastService);
  private readonly period = inject(PeriodService);
  protected readonly demo = inject(DemoModeService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly request = input.required<MovementRequest>();
  readonly closed = output<void>();

  protected readonly macros = MACROS;
  protected readonly accounts = computed(() => this.store.wallet().accounts);
  protected readonly categories = computed(() => this.store.wallet().categories);
  protected readonly error = signal('');
  protected readonly scopeError = signal('');
  protected readonly cancelError = signal('');
  protected readonly busy = signal(false);
  protected readonly scope = signal<{ commit: (s: 'one' | 'future') => Promise<ActionResult> } | null>(null);
  protected readonly scopeChoice = signal<'one' | 'future'>('one');
  protected readonly confirmCancel = signal(false);
  protected readonly type = signal<'out' | 'in'>('out');

  private idempotencyKey = newId();
  private lastPayloadSignature = '';

  protected readonly existing = computed(() => {
    const id = this.request().id;
    return id ? this.store.findTx(id) : undefined;
  });
  protected readonly editInstalled = computed(() => this.existing()?.mode === 'installment');
  protected readonly isProjectedEdit = computed(() => !this.demo.isDemo() && !!this.existing()?.projected);
  protected readonly typeLocked = computed(() => !this.demo.isDemo() && !!this.existing());
  protected readonly modeLocked = computed(
    () => this.editInstalled() || (!this.demo.isDemo() && !!this.existing()),
  );
  protected readonly canCancelExisting = computed(
    () => this.editInstalled() || (!this.demo.isDemo() && !!this.existing()),
  );

  private readonly fb = inject(FormBuilder).nonNullable;
  protected readonly form = this.fb.group({
    amount: this.fb.control<number | null>(null),
    due: this.fb.control(''),
    title: this.fb.control(''),
    account: this.fb.control(''),
    cat: this.fb.control(''),
    sub: this.fb.control(''),
    goal: this.fb.control(''),
    paid: this.fb.control(false),
    mode: this.fb.control<'single' | 'installment' | 'repeat'>('single'),
    count: this.fb.control<number | null>(2),
    frequency: this.fb.control('1'),
    raise: this.fb.control(false),
    raiseMethod: this.fb.control<'date' | 'offset'>('date'),
    raiseDate: this.fb.control(''),
    raiseMonths: this.fb.control<number | null>(1),
    raiseAmount: this.fb.control<number | null>(null),
  });

  private readonly values = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  protected readonly mode = computed(() => this.values().mode ?? this.form.controls.mode.value);
  protected readonly raise = computed(() => !!this.values().raise);
  protected readonly raiseMethod = computed(() => this.values().raiseMethod);
  protected readonly installment = computed(() => this.mode() === 'installment' && !this.existing());
  protected readonly subs = computed(
    () => this.categories().find((c) => c.id === this.values().cat)?.subs ?? [],
  );
  protected readonly preview = computed(() =>
    this.service.installmentPreview(this.values().amount ?? null, this.values().count ?? null, money),
  );
  protected readonly amountLabel = computed(() =>
    this.installment() ? 'Valor total (R$)' : this.editInstalled() ? 'Valor desta parcela (R$)' : 'Valor (R$)',
  );
  protected readonly title = computed(() => (this.existing() ? 'Editar movimentação' : 'Nova movimentação'));

  constructor() {
    this.form.controls.cat.valueChanges.subscribe(() => this.form.controls.sub.setValue(''));
    this.form.controls.mode.valueChanges.subscribe((m) => {
      if (!this.demo.isDemo() && m === 'repeat') {
        this.form.controls.paid.setValue(false, { emitEvent: false });
        this.form.controls.paid.disable({ emitEvent: false });
      } else if (this.form.controls.paid.disabled && !this.isProjectedEdit()) {
        this.form.controls.paid.enable({ emitEvent: false });
      }
      this.refreshValidators();
    });
    this.form.controls.raise.valueChanges.subscribe(() => this.refreshValidators());
    this.form.controls.raiseMethod.valueChanges.subscribe(() => this.refreshValidators());
  }

  ngOnInit(): void {
    this.init(this.request());
  }

  private init(req: MovementRequest): void {
    const row = req.id ? this.store.findTx(req.id) : undefined;
    this.type.set(row ? (row.type === 'in' ? 'in' : 'out') : req.type);
    const period = this.period.period();
    const defaultMonth = this.period.defaultMonth();
    const defaultDate = this.period.defaultDate();
    this.form.reset({
      amount: row ? row.amount / 100 : null,
      due: row?.due ?? (period === defaultMonth ? defaultDate : period + '-01'),
      title: row?.title ?? '',
      account: row?.account ?? this.store.wallet().accounts[0]?.id ?? '',
      cat: row?.cat ?? '',
      sub: '',
      goal: row?.goal === null || row?.goal === undefined ? '' : String(row.goal),
      paid: !!row?.paidAt,
      mode: row?.mode ?? 'single',
      count: row?.count ?? 2,
      frequency: String(row?.frequency ?? 1),
      raise: !!row?.raiseDate,
      raiseMethod: 'date',
      raiseDate: row?.raiseDate ?? '',
      raiseMonths: 1,
      raiseAmount: row?.raiseAmount ? row.raiseAmount / 100 : null,
    });
    this.form.controls.sub.setValue(row?.sub ?? '', { emitEvent: false });
    if (this.modeLocked()) this.form.controls.mode.disable({ emitEvent: false });
    if (!this.demo.isDemo() && (row?.mode === 'repeat' || this.isProjectedEdit())) {
      this.form.controls.paid.disable({ emitEvent: false });
    }
    this.refreshValidators();
  }

  private refreshValidators(): void {
    const c = this.form.controls;
    const out = this.type() === 'out';
    const projected = this.isProjectedEdit();
    const set = (ctrl: AbstractControl, validators: ValidatorFn[]) => {
      ctrl.setValidators(validators);
      ctrl.updateValueAndValidity({ emitEvent: false });
    };
    set(c.amount, [Validators.required, Validators.min(0.01)]);
    set(c.due, [Validators.required]);
    set(c.title, [Validators.required, notBlank]);
    set(c.account, projected ? [] : [Validators.required]);
    set(c.cat, projected ? [] : [Validators.required]);
    set(c.goal, out && !projected ? [Validators.required] : []);
    set(
      c.count,
      c.mode.value === 'installment' && !this.existing()
        ? [Validators.required, Validators.min(2), Validators.max(60)]
        : [],
    );
    const raiseOn = out && c.mode.value === 'repeat' && c.raise.value;
    set(c.raiseDate, raiseOn && c.raiseMethod.value === 'date' ? [Validators.required] : []);
    set(
      c.raiseMonths,
      raiseOn && c.raiseMethod.value === 'offset'
        ? [Validators.required, Validators.min(1), Validators.max(120)]
        : [],
    );
    set(c.raiseAmount, raiseOn ? [Validators.required, Validators.min(0.01)] : []);
  }

  /** Alterna Saida/Entrada preservando campos comuns e limpando os exclusivos da Saida. */
  protected switchType(next: 'out' | 'in'): void {
    if (this.typeLocked() || next === this.type()) return;
    this.type.set(next);
    if (next === 'in') {
      this.form.patchValue({
        goal: '',
        raise: false,
        raiseDate: '',
        raiseAmount: null,
        raiseMethod: 'date',
        raiseMonths: 1,
      });
    }
    this.error.set('');
    this.refreshValidators();
  }

  protected invalid(name: keyof typeof this.form.controls): boolean | null {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty) ? true : null;
  }

  protected err(name: keyof typeof this.form.controls): string {
    const c = this.form.controls[name];
    if (!(c.invalid && (c.touched || c.dirty))) return '';
    if (c.errors?.['min'] || c.errors?.['max']) {
      return name === 'count' ? 'Informe entre 2 e 60 parcelas.' : 'Informe um valor válido maior que zero.';
    }
    return name === 'account' || name === 'cat' || name === 'goal' ? 'Selecione uma opção.' : 'Campo obrigatório.';
  }

  protected async submit(dlg: DialogComponent): Promise<void> {
    this.error.set('');
    this.refreshValidators();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Corrija os campos destacados.');
      queueMicrotask(() => this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    const v = this.form.getRawValue();
    const values: MovementValues = {
      ...v,
      type: this.type(),
      amount: v.amount ?? 0,
      count: v.count ?? 2,
      raiseMonths: v.raiseMonths ?? 1,
      mode: this.existing()?.mode ?? v.mode,
    };

    const sig = JSON.stringify({ values, existingId: this.existing()?.id });
    if (sig !== this.lastPayloadSignature) {
      this.idempotencyKey = newId();
      this.lastPayloadSignature = sig;
    }

    this.busy.set(true);
    try {
      const result = await this.service.save(values, this.existing()?.id, this.idempotencyKey);
      if (result.ok === true) {
        dlg.close();
        this.toast.notify(result.message);
      } else if (result.ok === false) {
        this.error.set(result.error);
      } else {
        this.scopeError.set('');
        this.scopeChoice.set('one');
        this.scope.set({ commit: result.commit });
      }
    } finally {
      this.busy.set(false);
    }
  }

  protected async applyScope(sdlg: DialogComponent, dlg: DialogComponent): Promise<void> {
    this.scopeError.set('');
    this.busy.set(true);
    try {
      const res = await this.scope()!.commit(this.scopeChoice());
      if (!res.ok) {
        this.scopeError.set(res.error);
        return;
      }
      sdlg.close();
      dlg.close();
      this.toast.notify(res.message);
    } finally {
      this.busy.set(false);
    }
  }

  protected async cancelPart(dlg: DialogComponent): Promise<void> {
    this.cancelError.set('');
    this.busy.set(true);
    try {
      const res = await this.service.cancelInstallment(this.existing()!.id);
      if (!res.ok) {
        this.cancelError.set(res.error);
        return;
      }
      this.confirmCancel.set(false);
      dlg.close();
      this.toast.notify(res.message);
    } finally {
      this.busy.set(false);
    }
  }
}

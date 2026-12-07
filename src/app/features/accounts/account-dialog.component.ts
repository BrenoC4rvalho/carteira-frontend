import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DialogComponent } from '../../shared/ui/dialog/dialog.component';
import { FieldComponent } from '../../shared/ui/field/field.component';
import { ToastService } from '../../core/toast.service';
import { ACCOUNT_KINDS, AccountsService } from './accounts.service';

@Component({
  selector: 'app-account-dialog',
  imports: [ReactiveFormsModule, DialogComponent, FieldComponent],
  template: `
    <app-dialog [title]="existing() ? 'Editar conta' : 'Nova conta'" (closed)="closed.emit()" #dlg>
      <form class="stack" data-form="account" [formGroup]="form" (ngSubmit)="submit(dlg)" novalidate>
        <div class="form-grid">
          <app-field label="Nome da conta" [error]="nameError()">
            <input formControlName="name" maxlength="64" placeholder="Ex. Banco Inter" [attr.aria-invalid]="nameInvalid()" />
          </app-field>
          <app-field label="Tipo de conta">
            <select formControlName="kind">
              @for (k of kinds; track k) {
                <option [value]="k">{{ k }}</option>
              }
            </select>
          </app-field>
          <app-field label="Saldo inicial (R$)">
            <input type="number" step="0.01" formControlName="initial" />
          </app-field>
        </div>
        <p class="form-error" role="alert">{{ error() }}</p>
        <div class="dialog-foot">
          <button type="button" class="btn" (click)="dlg.close()">Cancelar</button>
          <button type="submit" class="primary">Salvar conta</button>
        </div>
      </form>
    </app-dialog>
  `,
})
export class AccountDialogComponent implements OnInit {
  private readonly service = inject(AccountsService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder).nonNullable;

  readonly accountId = input<string | undefined>(undefined);
  readonly closed = output<void>();

  protected readonly kinds = ACCOUNT_KINDS;
  protected readonly error = signal('');
  protected readonly existing = computed(() => {
    const id = this.accountId();
    return id ? this.service.findAccount(id) : undefined;
  });

  protected readonly form = this.fb.group({
    name: ['', Validators.required],
    kind: ['Corrente', Validators.required],
    initial: [0, Validators.required],
  });

  ngOnInit(): void {
    const item = this.existing();
    if (item) {
      this.form.reset({
        name: item.name,
        kind: item.kind,
        initial: item.initial / 100,
      });
    }
  }

  protected nameInvalid(): boolean | null {
    const c = this.form.controls.name;
    return (c.invalid || !c.value.trim()) && (c.touched || c.dirty) ? true : null;
  }

  protected nameError(): string {
    return this.nameInvalid() ? 'Informe o nome da conta.' : '';
  }

  protected submit(dlg: DialogComponent): void {
    this.error.set('');
    this.form.markAllAsTouched();
    const raw = this.form.getRawValue();
    if (!raw.name.trim()) {
      this.error.set('Informe o nome da conta.');
      return;
    }
    const res = this.service.saveAccount(
      { name: raw.name, kind: raw.kind, initial: Number(raw.initial ?? 0) },
      this.existing()?.id,
    );
    if (!res.ok) {
      this.error.set(res.error);
      return;
    }
    dlg.close();
    this.toast.notify(res.message);
  }
}

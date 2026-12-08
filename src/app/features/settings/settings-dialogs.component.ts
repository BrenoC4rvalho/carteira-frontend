import { Component, ElementRef, OnInit, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DemoModeService } from '../../core/demo-mode.service';
import { newId } from '../../core/format';
import { Role } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { ConfirmDialogComponent } from '../../shared/ui/confirm/confirm-dialog.component';
import { DialogComponent } from '../../shared/ui/dialog/dialog.component';
import { FieldComponent } from '../../shared/ui/field/field.component';
import { IconDirective } from '../../shared/ui/icon/icon.directive';
import { SettingsService } from './settings.service';

@Component({
  selector: 'app-member-dialog',
  imports: [ReactiveFormsModule, DialogComponent, FieldComponent, ConfirmDialogComponent],
  template: `
    <app-dialog [title]="existing() ? 'Gerenciar membro' : 'Adicionar membro'" (closed)="closed.emit()" #dlg>
      <form class="stack" data-form="member" [formGroup]="form" (ngSubmit)="submit(dlg)" novalidate>
        @if (!demo.isDemo()) {
          <p class="notice" data-testid="member-api-notice">
            {{
              existing()
                ? 'A API não possui operação para editar nome ou papel de membros; é possível remover o acesso à carteira.'
                : 'Informe o e-mail de um usuário já cadastrado no Órbita (papel fixo de Membro).'
            }}
          </p>
        }
        @if (demo.isDemo()) {
          <app-field label="Nome">
            <input formControlName="name" maxlength="80" />
          </app-field>
        } @else {
          <app-field label="E-mail do membro">
            <input formControlName="email" type="email" maxlength="254" placeholder="usuario@exemplo.com" />
          </app-field>
        }
        <app-field label="Papel">
          <select formControlName="role">
            <option value="Membro">Membro</option>
            <option value="Admin">Admin</option>
          </select>
        </app-field>
        @if (existing(); as m) {
          @if (m.id !== 'me') {
            <button type="button" class="btn danger" [disabled]="busy()" (click)="confirmRemove.set(true)">
              Remover membro
            </button>
          }
        }
        <p class="form-error" role="alert">{{ error() }}</p>
        <div class="dialog-foot">
          <button type="button" class="btn" (click)="dlg.close()">{{ readOnlyMember() ? 'Fechar' : 'Cancelar' }}</button>
          @if (!readOnlyMember()) {
            <button type="submit" class="primary" [disabled]="busy()">Salvar membro</button>
          }
        </div>
      </form>
    </app-dialog>

    @if (confirmRemove()) {
      <app-confirm-dialog
        title="Remover membro"
        description="O membro selecionado perderá acesso à carteira."
        (confirmed)="remove(dlg)"
        (closed)="confirmRemove.set(false)"
      />
    }
  `,
})
export class MemberDialogComponent implements OnInit {
  private readonly service = inject(SettingsService);
  protected readonly demo = inject(DemoModeService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder).nonNullable;

  readonly memberId = input<string | undefined>(undefined);
  readonly closed = output<void>();

  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly confirmRemove = signal(false);
  protected readonly existing = computed(() => {
    const id = this.memberId();
    return id ? this.service.members().find((m) => m.id === id) : undefined;
  });
  protected readonly readOnlyMember = computed(() => !this.demo.isDemo() && !!this.existing());

  protected readonly form = this.fb.group({
    name: [''],
    email: [''],
    role: ['Membro' as Role, Validators.required],
  });

  ngOnInit(): void {
    const m = this.existing();
    if (m) {
      this.form.reset({
        name: m.name,
        email: m.email ?? m.name,
        role: m.role,
      });
    }
    if (!this.demo.isDemo()) {
      this.form.controls.role.disable({ emitEvent: false });
      if (m) {
        this.form.controls.email.disable({ emitEvent: false });
      }
    }
  }

  protected async submit(dlg: DialogComponent): Promise<void> {
    this.error.set('');
    if (this.readOnlyMember()) return;
    const raw = this.form.getRawValue();
    this.busy.set(true);
    try {
      const res = await this.service.saveMember(raw, this.existing()?.id);
      if (!res.ok) return void this.error.set(res.error);
      dlg.close();
      this.toast.notify(res.message);
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(dlg: DialogComponent): Promise<void> {
    const m = this.existing();
    if (!m) return;
    this.busy.set(true);
    try {
      const res = await this.service.removeMember(m.id);
      this.confirmRemove.set(false);
      if (!res.ok) return void this.error.set(res.error);
      dlg.close();
      this.toast.notify(res.message);
    } finally {
      this.busy.set(false);
    }
  }
}

@Component({
  selector: 'app-export-categories-dialog',
  imports: [DialogComponent, FieldComponent, IconDirective],
  template: `
    <app-dialog title="Exportar categorias via link" (closed)="closed.emit()">
      <div class="stack">
        <p class="notice">
          {{
            demo.isDemo()
              ? 'O link inclui os nomes das categorias e subcategorias desta carteira.'
              : 'O link expira em 7 dias e inclui o snapshot dos nomes das categorias principais desta carteira (subcategorias não são incluídas pela API).'
          }}
        </p>
        <app-field label="Link compartilhável">
          <input #linkInput id="category-link" name="categoryLink" readonly [value]="link()" />
        </app-field>
        @if (error()) {
          <p class="form-error" role="alert">{{ error() }}</p>
        }
        <div class="dialog-foot">
          @if (exportId()) {
            <button type="button" class="btn danger" [disabled]="busy()" (click)="revoke()">
              Revogar link
            </button>
          }
          <button type="button" class="primary" [disabled]="!link() || busy()" (click)="copy()">
            <svg appIcon="link"></svg>Copiar link
          </button>
        </div>
      </div>
    </app-dialog>
  `,
})
export class ExportCategoriesDialogComponent implements OnInit {
  private readonly service = inject(SettingsService);
  protected readonly demo = inject(DemoModeService);
  private readonly toast = inject(ToastService);
  private readonly linkInput = viewChild.required<ElementRef<HTMLInputElement>>('linkInput');

  readonly closed = output<void>();
  protected readonly link = signal('');
  protected readonly exportId = signal<string | null>(null);
  protected readonly error = signal('');
  protected readonly busy = signal(false);

  ngOnInit(): void {
    void this.generate();
  }

  private async generate(): Promise<void> {
    if (this.demo.isDemo()) {
      this.link.set(this.service.exportLinkDemo(location.href));
      return;
    }
    this.busy.set(true);
    try {
      const res = await this.service.createExportLink(location.href);
      if (!res.ok) {
        this.error.set(res.error);
        return;
      }
      this.link.set(res.link);
      this.exportId.set(res.exportId ?? null);
    } finally {
      this.busy.set(false);
    }
  }

  protected async revoke(): Promise<void> {
    const id = this.exportId();
    if (!id) return;
    this.busy.set(true);
    try {
      const res = await this.service.revokeExportLink(id);
      if (!res.ok) {
        this.error.set(res.error);
        return;
      }
      this.exportId.set(null);
      this.link.set('');
      this.toast.notify(res.message);
      this.closed.emit();
    } finally {
      this.busy.set(false);
    }
  }

  protected async copy(): Promise<void> {
    const el = this.linkInput().nativeElement;
    el.select();
    try {
      await navigator.clipboard.writeText(el.value);
      this.toast.notify('Link copiado.');
    } catch {
      this.toast.notify('Selecione e copie o link.');
    }
  }
}

@Component({
  selector: 'app-import-categories-dialog',
  imports: [ReactiveFormsModule, DialogComponent, FieldComponent],
  template: `
    <app-dialog title="Importar categorias via link" [subtitle]="'Destino · ' + service.wallet().name" (closed)="closed.emit()" #dlg>
      <form class="stack" data-form="import" [formGroup]="form" (ngSubmit)="submit(dlg)" novalidate>
        <app-field label="Link de categorias">
          <input formControlName="link" placeholder="Cole o link de categorias" />
        </app-field>
        <p class="form-error" role="alert">{{ error() }}</p>
        <div class="dialog-foot">
          <button type="button" class="btn" (click)="dlg.close()">Cancelar</button>
          <button type="submit" class="primary" [disabled]="busy()">Importar categorias</button>
        </div>
      </form>
    </app-dialog>
  `,
})
export class ImportCategoriesDialogComponent implements OnInit {
  protected readonly service = inject(SettingsService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder).nonNullable;

  readonly initialLink = input('');
  readonly closed = output<void>();

  protected readonly error = signal('');
  protected readonly busy = signal(false);
  private idempotencyKey = newId();
  private lastLink = '';

  protected readonly form = this.fb.group({
    link: ['', Validators.required],
  });

  ngOnInit(): void {
    this.form.reset({ link: this.initialLink() });
  }

  protected async submit(dlg: DialogComponent): Promise<void> {
    this.error.set('');
    const linkVal = this.form.getRawValue().link;
    if (linkVal !== this.lastLink) {
      this.idempotencyKey = newId();
      this.lastLink = linkVal;
    }

    this.busy.set(true);
    try {
      const res = await this.service.importFromLink(linkVal, this.idempotencyKey);
      if (!res.ok) return void this.error.set(res.error);
      if (location.hash.startsWith('#categorias=')) {
        history.replaceState(null, '', location.href.split('#')[0]);
      }
      dlg.close();
      this.toast.notify(res.message);
    } finally {
      this.busy.set(false);
    }
  }
}

@Component({
  selector: 'app-wallet-name-dialog',
  imports: [ReactiveFormsModule, DialogComponent, FieldComponent],
  template: `
    <app-dialog [title]="mode() === 'create' ? 'Nova carteira' : 'Renomear carteira'" (closed)="closed.emit()" #dlg>
      <form class="stack" data-form="wallet-name" [formGroup]="form" (ngSubmit)="submit(dlg)" novalidate>
        <app-field label="Nome da carteira">
          <input formControlName="name" maxlength="100" placeholder="Ex. Casa compartilhada" />
        </app-field>
        <p class="form-error" role="alert">{{ error() }}</p>
        <div class="dialog-foot">
          <button type="button" class="btn" (click)="dlg.close()">Cancelar</button>
          <button type="submit" class="primary" [disabled]="busy()">
            {{ mode() === 'create' ? 'Criar carteira' : 'Salvar nome' }}
          </button>
        </div>
      </form>
    </app-dialog>
  `,
})
export class WalletNameDialogComponent implements OnInit {
  private readonly service = inject(SettingsService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder).nonNullable;

  readonly mode = input.required<'create' | 'rename'>();
  readonly closed = output<void>();

  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly form = this.fb.group({
    name: ['', Validators.required],
  });

  ngOnInit(): void {
    this.form.reset({
      name: this.mode() === 'rename' ? this.service.wallet().name : '',
    });
  }

  protected async submit(dlg: DialogComponent): Promise<void> {
    this.error.set('');
    const name = this.form.getRawValue().name;
    this.busy.set(true);
    try {
      const res =
        this.mode() === 'create'
          ? await this.service.createNewWallet(name)
          : await this.service.renameActiveWallet(name);
      if (!res.ok) return void this.error.set(res.error);
      dlg.close();
      this.toast.notify(res.message);
    } finally {
      this.busy.set(false);
    }
  }
}

import { Component, ElementRef, OnInit, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DialogComponent } from '../../shared/ui/dialog/dialog.component';
import { FieldComponent } from '../../shared/ui/field/field.component';
import { ConfirmDialogComponent } from '../../shared/ui/confirm/confirm-dialog.component';
import { IconDirective } from '../../shared/ui/icon/icon.directive';
import { ToastService } from '../../core/toast.service';
import { Role } from '../../core/models';
import { SettingsService } from './settings.service';

@Component({
  selector: 'app-member-dialog',
  imports: [ReactiveFormsModule, DialogComponent, FieldComponent, ConfirmDialogComponent],
  template: `
    <app-dialog [title]="existing() ? 'Gerenciar membro' : 'Adicionar membro'" (closed)="closed.emit()" #dlg>
      <form class="stack" data-form="member" [formGroup]="form" (ngSubmit)="submit(dlg)" novalidate>
        <app-field label="Nome">
          <input formControlName="name" maxlength="80" />
        </app-field>
        <app-field label="Papel">
          <select formControlName="role">
            <option value="Membro">Membro</option>
            <option value="Admin">Admin</option>
          </select>
        </app-field>
        @if (existing(); as m) {
          @if (m.id !== 'me') {
            <button type="button" class="btn danger" (click)="confirmRemove.set(true)">Remover membro</button>
          }
        }
        <p class="form-error" role="alert">{{ error() }}</p>
        <div class="dialog-foot">
          <button type="button" class="btn" (click)="dlg.close()">Cancelar</button>
          <button type="submit" class="primary">Salvar membro</button>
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
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder).nonNullable;

  readonly memberId = input<string | undefined>(undefined);
  readonly closed = output<void>();

  protected readonly error = signal('');
  protected readonly confirmRemove = signal(false);
  protected readonly existing = computed(() => {
    const id = this.memberId();
    return id ? this.service.members().find((m) => m.id === id) : undefined;
  });

  protected readonly form = this.fb.group({
    name: ['', Validators.required],
    role: ['Membro' as Role, Validators.required],
  });

  ngOnInit(): void {
    const m = this.existing();
    if (m) this.form.reset({ name: m.name, role: m.role });
  }

  protected submit(dlg: DialogComponent): void {
    this.error.set('');
    const raw = this.form.getRawValue();
    const res = this.service.saveMember(raw, this.existing()?.id);
    if (!res.ok) return void this.error.set(res.error);
    dlg.close();
    this.toast.notify(res.message);
  }

  protected remove(dlg: DialogComponent): void {
    const m = this.existing();
    if (!m) return;
    const res = this.service.removeMember(m.id);
    this.confirmRemove.set(false);
    if (!res.ok) return void this.error.set(res.error);
    dlg.close();
    this.toast.notify(res.message);
  }
}

@Component({
  selector: 'app-export-categories-dialog',
  imports: [DialogComponent, FieldComponent, IconDirective],
  template: `
    <app-dialog title="Exportar categorias via link" (closed)="closed.emit()">
      <div class="stack">
        <p class="notice">O link inclui os nomes das categorias e subcategorias desta carteira.</p>
        <app-field label="Link compartilhável">
          <input #linkInput id="category-link" name="categoryLink" readonly [value]="link()" />
        </app-field>
        <div class="dialog-foot">
          <button type="button" class="primary" (click)="copy()">
            <svg appIcon="link"></svg>Copiar link
          </button>
        </div>
      </div>
    </app-dialog>
  `,
})
export class ExportCategoriesDialogComponent {
  private readonly service = inject(SettingsService);
  private readonly toast = inject(ToastService);
  private readonly linkInput = viewChild.required<ElementRef<HTMLInputElement>>('linkInput');

  readonly closed = output<void>();
  protected readonly link = computed(() => this.service.exportLink(location.href));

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
          <button type="submit" class="primary">Importar categorias</button>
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
  protected readonly form = this.fb.group({
    link: ['', Validators.required],
  });

  ngOnInit(): void {
    this.form.reset({ link: this.initialLink() });
  }

  protected submit(dlg: DialogComponent): void {
    this.error.set('');
    const res = this.service.importFromLink(this.form.getRawValue().link);
    if (!res.ok) return void this.error.set(res.error);
    if (location.hash.startsWith('#categorias=')) {
      history.replaceState(null, '', location.href.split('#')[0]);
    }
    dlg.close();
    this.toast.notify(res.message);
  }
}

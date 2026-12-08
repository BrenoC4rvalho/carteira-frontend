import { Component, ElementRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DialogComponent } from '../../shared/ui/dialog/dialog.component';
import { FieldComponent } from '../../shared/ui/field/field.component';
import { IconDirective } from '../../shared/ui/icon/icon.directive';
import { ToastService } from '../../core/toast.service';
import { SettingsService } from './settings.service';

interface SubRow {
  id: number;
  subId?: string;
  value: string;
}

let subSeq = 0;

/**
 * Editor de categoria e subcategorias (Spec 05 / Spec 08):
 * - Cada subcategoria existente aparece em um input editavel com botao de lixeira acessivel.
 * - Sempre mantem exatamente um input vazio ao final para adicao.
 * - Ao preencher o ultimo input, ele vira linha editavel e um novo input vazio surge ao final.
 * - Entradas vazias sao ignoradas ao salvar; cancelar descarta alteracoes locais.
 */
@Component({
  selector: 'app-category-dialog',
  imports: [ReactiveFormsModule, DialogComponent, FieldComponent, IconDirective],
  template: `
    <app-dialog [title]="existing() ? 'Editar categoria' : 'Nova categoria'" (closed)="closed.emit()" #dlg>
      <form class="stack" data-form="category" [formGroup]="form" (ngSubmit)="submit(dlg)" novalidate>
        <app-field label="Nome da categoria">
          <input formControlName="name" maxlength="64" placeholder="Ex. Transporte" />
        </app-field>

        <fieldset class="subcategory-fields">
          <legend>Subcategorias <small>· opcionais</small></legend>
          <div class="subcategory-rows">
            @for (row of rows(); track row.id; let last = $last; let idx = $index) {
              <div class="subcategory-row">
                <input
                  name="sub"
                  maxlength="100"
                  placeholder="Adicionar subcategoria"
                  [attr.aria-label]="row.value.trim() ? 'Nome da subcategoria' : 'Nova subcategoria'"
                  [value]="row.value"
                  (input)="onSubInput(idx, $any($event.target).value)"
                  (blur)="normalizeEmptyRows()"
                  (keydown.enter)="onSubEnter($event, idx)"
                />
                <button
                  type="button"
                  class="icon-btn danger"
                  title="Remover subcategoria"
                  [attr.aria-label]="row.value.trim() ? 'Remover subcategoria ' + row.value.trim() : 'Remover subcategoria'"
                  [disabled]="last && !row.value.trim()"
                  (click)="removeRow(idx)"
                >
                  <svg appIcon="trash"></svg>
                </button>
              </div>
            }
          </div>
        </fieldset>

        <p class="form-error" role="alert">{{ error() }}</p>
        <div class="dialog-foot">
          <button type="button" class="btn" (click)="dlg.close()">Cancelar</button>
          <button type="submit" class="primary" [disabled]="busy()">Salvar categoria</button>
        </div>
      </form>
    </app-dialog>
  `,
})
export class CategoryDialogComponent implements OnInit {
  private readonly service = inject(SettingsService);
  private readonly toast = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly fb = inject(FormBuilder).nonNullable;

  readonly categoryId = input<string | undefined>(undefined);
  readonly closed = output<void>();

  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly rows = signal<SubRow[]>([]);
  protected readonly existing = computed(() => {
    const id = this.categoryId();
    return id ? this.service.categories().find((c) => c.id === id) : undefined;
  });

  protected readonly form = this.fb.group({
    name: ['', Validators.required],
  });

  ngOnInit(): void {
    const item = this.existing();
    this.form.reset({ name: item?.name ?? '' });
    const initial: SubRow[] = item?.subItems
      ? item.subItems.map((sub) => ({ id: ++subSeq, subId: sub.id, value: sub.name }))
      : (item?.subs ?? []).map((value) => ({ id: ++subSeq, value }));
    initial.push({ id: ++subSeq, value: '' });
    this.rows.set(initial);
  }

  protected onSubInput(index: number, value: string): void {
    const list = this.rows();
    list[index].value = value;
    if (index === list.length - 1 && value.trim()) {
      this.rows.set([...list, { id: ++subSeq, value: '' }]);
    } else {
      this.rows.set([...list]);
    }
  }

  protected onSubEnter(event: Event, index: number): void {
    event.preventDefault();
    const list = this.rows();
    if (list[index]?.value.trim()) {
      this.normalizeEmptyRows();
      queueMicrotask(() => {
        const inputs = this.host.nativeElement.querySelectorAll<HTMLInputElement>('.subcategory-row input');
        inputs.item(inputs.length - 1)?.focus();
      });
    }
  }

  protected normalizeEmptyRows(): void {
    const nonEmpty = this.rows().filter((r) => r.value.trim().length > 0);
    const currentLast = this.rows().at(-1);
    const trailing = currentLast && !currentLast.value.trim() ? currentLast : { id: ++subSeq, value: '' };
    if (nonEmpty.length + 1 !== this.rows().length) {
      this.rows.set([...nonEmpty, trailing]);
    }
  }

  protected removeRow(index: number): void {
    const next = this.rows().filter((_, i) => i !== index);
    if (!next.length || next.at(-1)!.value.trim()) {
      next.push({ id: ++subSeq, value: '' });
    }
    this.rows.set(next);
    queueMicrotask(() => {
      const inputs = this.host.nativeElement.querySelectorAll<HTMLInputElement>('.subcategory-row input');
      inputs.item(Math.min(index, inputs.length - 1))?.focus();
    });
  }

  protected async submit(dlg: DialogComponent): Promise<void> {
    this.error.set('');
    this.busy.set(true);
    try {
      const res = await this.service.saveCategory(
        {
          name: this.form.getRawValue().name,
          subs: this.rows().map((r) => r.value),
          subEdits: this.rows().map((r) => ({ subId: r.subId, value: r.value })),
        },
        this.existing()?.id,
      );
      if (!res.ok) return void this.error.set(res.error);
      dlg.close();
      this.toast.notify(res.message);
    } finally {
      this.busy.set(false);
    }
  }
}

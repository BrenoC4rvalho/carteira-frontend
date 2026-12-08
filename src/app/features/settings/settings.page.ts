import { Component, ElementRef, HostListener, OnInit, computed, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DemoModeService } from '../../core/demo-mode.service';
import { MACROS, initials, sum } from '../../core/format';
import { ToastService } from '../../core/toast.service';
import { ConfirmDialogComponent } from '../../shared/ui/confirm/confirm-dialog.component';
import { IconDirective } from '../../shared/ui/icon/icon.directive';
import { BadgeComponent } from '../../shared/ui/misc/misc.components';
import { CategoryDialogComponent } from './category-dialog.component';
import {
  ExportCategoriesDialogComponent,
  ImportCategoriesDialogComponent,
  MemberDialogComponent,
  WalletNameDialogComponent,
} from './settings-dialogs.component';
import { SettingsService } from './settings.service';

@Component({
  selector: 'app-settings-page',
  imports: [
    IconDirective,
    BadgeComponent,
    ConfirmDialogComponent,
    CategoryDialogComponent,
    MemberDialogComponent,
    ExportCategoriesDialogComponent,
    ImportCategoriesDialogComponent,
    WalletNameDialogComponent,
  ],
  template: `
    <div class="page-head wallet-settings-head">
      <h1>Gestão da carteira</h1>
      <div class="buttons">
        @if (!demo.isDemo()) {
          <details class="action-dropdown" #walletMenu>
            <summary class="icon-btn" aria-label="Opções da carteira" title="Opções da carteira">
              <svg appIcon="dots"></svg>
            </summary>
            <div class="action-menu">
              <button type="button" class="mini" (click)="walletMenu.open = false; walletNameModal.set('create')">
                <svg appIcon="plus"></svg>Nova carteira
              </button>
              @if (service.isAdmin()) {
                <button type="button" class="mini" (click)="walletMenu.open = false; walletNameModal.set('rename')">
                  <svg appIcon="pencil"></svg>Renomear carteira
                </button>
              }
            </div>
          </details>
        }
        @if (service.isAdmin()) {
          <button type="button" class="btn danger" (click)="openDeleteWallet()">Excluir carteira</button>
        }
      </div>
      <p class="subtitle">
        {{ service.wallet().name }} · {{ service.isAdmin() ? 'Admin da carteira' : 'Permissões de membro' }}
      </p>
    </div>

    <div class="settings">
      <section class="card panel" id="goal-settings">
        <div class="section-head">
          <div>
            <h2>Metas de orçamento</h2>
            <p class="subtitle">A soma dos seis percentuais deve ser 100%.</p>
          </div>
          <strong
            class="goal-total"
            id="goal-total"
            aria-live="polite"
            [class.pos]="goalDirty() && goalSum() === 100"
            [class.neg]="goalSum() !== 100"
          >
            {{ goalSum() }}% de 100%
          </strong>
        </div>

        <form class="stack" data-form="goals" (submit)="submitGoals($event)" novalidate>
          <div>
            @for (name of macros; track $index) {
              <label class="row">
                <span class="grow">{{ name }}</span>
                <input
                  [name]="'goal' + $index"
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  required
                  [disabled]="!service.isAdmin()"
                  [value]="goalDraft()[$index]"
                  (input)="updateGoal($index, $any($event.target).value)"
                />
                <span class="muted">%</span>
              </label>
            }
          </div>
          <div class="buttons goal-actions">
            @if (service.isAdmin()) {
              <button class="primary" type="submit" [disabled]="!goalsValid() || savingGoals()">Salvar metas</button>
            } @else {
              <app-badge text="Somente leitura" />
            }
          </div>
          <p class="form-error" role="status">{{ goalError() }}</p>
        </form>
      </section>

      <section class="card panel">
        <div class="section-head">
          <div>
            <h2>Categorias</h2>
            <p class="subtitle">Categorias e subcategorias desta carteira.</p>
          </div>
          @if (service.isAdmin()) {
            <div class="buttons category-actions">
              <button type="button" class="mini" (click)="categoryModal.set({ open: true })">
                <svg appIcon="plus"></svg>Nova categoria
              </button>
              <details class="action-dropdown" #catMenu>
                <summary class="icon-btn" aria-label="Opções de categorias" title="Opções de categorias">
                  <svg appIcon="dots"></svg>
                </summary>
                <div class="action-menu">
                  <button type="button" class="mini" (click)="catMenu.open = false; exportOpen.set(true)">
                    <svg appIcon="link"></svg>Gerar link de exportação
                  </button>
                  <button type="button" class="mini" (click)="catMenu.open = false; importLink.set('')">
                    Importar via link
                  </button>
                </div>
              </details>
            </div>
          }
        </div>

        @if (!service.isAdmin()) {
          <p class="notice"><svg appIcon="lock"></svg> Somente leitura</p>
        }
        @for (cat of service.categories(); track cat.id) {
          <div class="row">
            <div class="grow">
              <p>{{ cat.name }}</p>
              <small>{{ cat.subs.length ? cat.subs.join(' · ') : 'Sem subcategorias' }}</small>
            </div>
            @if (service.isAdmin()) {
              <button
                type="button"
                class="mini"
                [attr.aria-label]="'Editar ' + cat.name"
                (click)="categoryModal.set({ open: true, id: cat.id })"
              >
                <svg appIcon="pencil"></svg>Editar
              </button>
            }
          </div>
        } @empty {
          <p class="blank">Nenhuma categoria cadastrada.</p>
        }
      </section>

      <section class="card panel">
        <div class="section-head">
          <div>
            <h2>Membros</h2>
            <p class="subtitle">Pessoas com acesso à carteira.</p>
          </div>
          @if (service.isAdmin()) {
            <button type="button" class="mini" (click)="memberModal.set({ open: true })">
              <svg appIcon="plus"></svg>Adicionar membro
            </button>
          }
        </div>
        @for (m of service.members(); track m.id) {
          <div class="row">
            <span class="avatar">{{ memberInitials(m.name) }}</span>
            <div class="grow"><p>{{ m.name }}</p></div>
            <app-badge [text]="m.role" [kind]="m.role === 'Admin' ? 'pending' : ''" />
            @if (service.isAdmin() && m.role !== 'Admin') {
              <button type="button" class="mini" (click)="memberModal.set({ open: true, id: m.id })">
                Gerenciar
              </button>
            }
          </div>
        }
      </section>
    </div>

    @if (categoryModal(); as m) {
      <app-category-dialog [categoryId]="m.id" (closed)="categoryModal.set(null)" />
    }
    @if (memberModal(); as m) {
      <app-member-dialog [memberId]="m.id" (closed)="memberModal.set(null)" />
    }
    @if (exportOpen()) {
      <app-export-categories-dialog (closed)="exportOpen.set(false)" />
    }
    @if (importLink() !== null) {
      <app-import-categories-dialog [initialLink]="importLink()!" (closed)="importLink.set(null)" />
    }
    @if (walletNameModal(); as mode) {
      <app-wallet-name-dialog [mode]="mode" (closed)="walletNameModal.set(null)" />
    }
    @if (deletingWallet()) {
      <app-confirm-dialog
        title="Excluir carteira"
        [description]="
          demo.isDemo()
            ? 'Isso exclui as contas, as categorias e as movimentações de ' + service.wallet().name + ' da demonstração.'
            : 'Esta ação arquiva a carteira ' + service.wallet().name + ' na API (o histórico permanece preservado).'
        "
        [error]="deleteWalletError()"
        (confirmed)="confirmDeleteWallet()"
        (closed)="deletingWallet.set(false)"
      />
    }
  `,
})
export class SettingsPage implements OnInit {
  protected readonly service = inject(SettingsService);
  protected readonly demo = inject(DemoModeService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly macros = MACROS;
  protected readonly goalDraft = signal<number[]>([45, 15, 10, 10, 5, 15]);
  protected readonly goalDirty = signal(false);
  protected readonly goalError = signal('');
  protected readonly savingGoals = signal(false);

  protected readonly categoryModal = signal<{ open: true; id?: string } | null>(null);
  protected readonly memberModal = signal<{ open: true; id?: string } | null>(null);
  protected readonly walletNameModal = signal<'create' | 'rename' | null>(null);
  protected readonly exportOpen = signal(false);
  protected readonly importLink = signal<string | null>(null);
  protected readonly deletingWallet = signal(false);
  protected readonly deleteWalletError = signal('');

  protected readonly goalSum = computed(() =>
    sum(this.goalDraft().map((v) => (Number.isFinite(v) ? v : 0))),
  );
  protected readonly goalsValid = computed(
    () =>
      this.goalSum() === 100 &&
      this.goalDraft().every((v) => Number.isInteger(v) && v >= 0 && v <= 100),
  );

  constructor() {
    effect(() => {
      const goals = this.service.goals();
      this.goalDraft.set([...goals]);
      this.goalDirty.set(false);
      this.goalError.set('');
    });
  }

  ngOnInit(): void {
    if (location.hash.startsWith('#categorias=')) {
      if (this.service.isAdmin()) this.importLink.set(location.href);
      else this.toast.notify('Selecione uma carteira em que você seja Admin para importar.');
    }
  }

  protected memberInitials = initials;

  protected updateGoal(index: number, raw: string): void {
    const val = raw === '' ? NaN : Number(raw);
    const next = [...this.goalDraft()];
    next[index] = val;
    this.goalDraft.set(next);
    this.goalDirty.set(true);
    this.goalError.set('');
  }

  protected async submitGoals(event: Event): Promise<void> {
    event.preventDefault();
    this.savingGoals.set(true);
    try {
      const res = await this.service.saveGoals(this.goalDraft());
      if (!res.ok) return void this.goalError.set(res.error);
      this.goalDirty.set(false);
      this.toast.notify(res.message);
    } finally {
      this.savingGoals.set(false);
    }
  }

  protected openDeleteWallet(): void {
    this.deleteWalletError.set('');
    this.deletingWallet.set(true);
  }

  protected async confirmDeleteWallet(): Promise<void> {
    const res = await this.service.deleteActiveWallet();
    if (!res.ok) return void this.deleteWalletError.set(res.error);
    this.deletingWallet.set(false);
    this.toast.notify(res.message);
    void this.router.navigateByUrl('/visao-geral');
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

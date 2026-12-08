import { Component, DOCUMENT, HostListener, OnDestroy, computed, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { IconDirective } from '../shared/ui/icon/icon.directive';
import { IconName } from '../shared/ui/icon/icons';
import { SessionService } from '../core/session.service';
import { WalletStore } from '../core/wallet.store';
import { ToastService } from '../core/toast.service';
import { UiRequests } from '../core/ui-requests.service';
import { initials } from '../core/format';
import { MovementHostComponent } from '../features/transactions/movement-host.component';

interface NavItem {
  path: string;
  label: string;
  icon: IconName;
}

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, IconDirective, MovementHostComponent],
  template: `
    <div id="shell">
      <aside id="sidebar" aria-label="Menu principal" [attr.inert]="mobileClosed() ? '' : null">
        <div class="brand">
          <span class="brand-icon"><svg appIcon="orbit"></svg></span>
          <span class="brand-name">órbita<small>FINANÇAS</small></span>
          <button type="button" class="icon-btn side-close" aria-label="Fechar menu" (click)="setDrawer(false)">
            <svg appIcon="close"></svg>
          </button>
        </div>
        <nav class="nav" aria-label="Telas">
          @for (item of nav; track item.path) {
            <a [routerLink]="['/', item.path]" [title]="item.label" [class.active]="active() === item.path" [attr.aria-current]="active() === item.path ? 'page' : null" (click)="setDrawer(false, false)">
              <svg [appIcon]="item.icon"></svg><span>{{ item.label }}</span>
            </a>
          }
        </nav>
        <div class="side-bottom">
          <div class="profile">
            <a routerLink="/perfil" class="profile-trigger" [class.active]="active() === 'perfil'" aria-label="Editar perfil" title="Editar perfil" [attr.aria-current]="active() === 'perfil' ? 'page' : null" (click)="setDrawer(false, false)">
              <span class="avatar">{{ initials() }}</span>
              <span class="profile-copy"><strong>{{ session.profile().name }}</strong><small>{{ wallets.wallet().role }}</small></span>
            </a>
            <button type="button" class="icon-btn profile-logout" aria-label="Sair" title="Sair" (click)="session.logout()">
              <svg appIcon="logout"></svg>
            </button>
          </div>
        </div>
      </aside>
      <button id="scrim" type="button" aria-label="Fechar menu" (click)="setDrawer(false)"></button>
      <div id="main-shell">
        <header id="topbar">
          <div class="top-left">
            <button type="button" class="icon-btn mobile-menu" aria-label="Abrir menu" aria-controls="sidebar" [attr.aria-expanded]="drawer()" (click)="setDrawer(!drawer())">
              <svg appIcon="menu"></svg>
            </button>
            <button type="button" class="icon-btn side-toggle" aria-label="Alternar menu lateral" aria-controls="sidebar" [attr.aria-expanded]="!collapsed()" (click)="collapsed.set(!collapsed())">
              <svg appIcon="sidebar"></svg>
            </button>
            <span class="crumb muted">Financeiro</span><span class="crumb muted">/</span><span>{{ current() }}</span>
          </div>
          <div class="top-actions">
            <select name="workspace" aria-label="Carteira atual" [value]="wallets.wallet().id" (change)="changeWallet($any($event.target).value)">
              @for (w of wallets.wallets(); track w.id) {
                <option [value]="w.id" [selected]="w.id === wallets.wallet().id">{{ w.name }}</option>
              }
            </select>
          </div>
        </header>
        <main id="main" tabindex="-1">
          @if (wallets.loadError(); as err) {
            <section class="alert" role="alert">
              <div>
                <h2>Falha de comunicação com a API</h2>
                <p>{{ err }}</p>
              </div>
              <button type="button" class="btn" (click)="wallets.retryLoad()">Tentar novamente</button>
            </section>
          }
          <router-outlet />
        </main>
      </div>
      <button type="button" class="fab primary" aria-label="Nova movimentação" (click)="requests.openMovement()">+</button>
      <app-movement-host />
      <div id="toast" role="status" aria-live="polite">{{ toast.message() }}</div>
    </div>
  `,
})
export class ShellComponent implements OnDestroy {
  protected readonly session = inject(SessionService);
  protected readonly wallets = inject(WalletStore);
  protected readonly toast = inject(ToastService);
  protected readonly requests = inject(UiRequests);
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly mobile = matchMedia('(max-width: 819px)');

  protected readonly nav: NavItem[] = [
    { path: 'visao-geral', label: 'Visão geral', icon: 'grid' },
    { path: 'movimentacoes', label: 'Movimentações', icon: 'swap' },
    { path: 'cartoes', label: 'Cartões de crédito', icon: 'card' },
    { path: 'contas', label: 'Contas bancárias', icon: 'bank' },
    { path: 'configuracoes', label: 'Configurações', icon: 'settings' },
  ];

  protected readonly drawer = signal(false);
  protected readonly collapsed = signal(false);
  private readonly isMobile = signal(this.mobile.matches);
  protected readonly mobileClosed = computed(() => this.isMobile() && !this.drawer());
  protected readonly initials = computed(() => initials(this.session.profile().name || 'U'));

  private readonly url = toSignal(
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map(() => this.router.url)),
    { initialValue: this.router.url },
  );
  protected readonly active = computed(() => {
    const first = this.url().split(/[?#]/)[0].split('/')[1] ?? '';
    return first;
  });
  protected readonly current = computed(
    () => (this.active() === 'perfil' ? 'Meu perfil' : this.nav.find((n) => n.path === this.active())?.label) ?? 'Visão geral',
  );

  constructor() {
    this.mobile.addEventListener('change', (e) => {
      this.isMobile.set(e.matches);
      this.drawer.set(false);
    });
    effect(() => {
      this.doc.body.classList.toggle('drawer', this.drawer());
      this.doc.body.classList.toggle('collapsed', this.collapsed());
    });
  }

  protected setDrawer(open: boolean, focus = true): void {
    this.drawer.set(open);
    if (focus) {
      queueMicrotask(() =>
        this.doc.querySelector<HTMLElement>(open ? '.side-close' : '.mobile-menu')?.focus(),
      );
    }
  }

  protected changeWallet(id: string): void {
    this.wallets.setActive(id);
    if (this.active() === 'cartoes' && this.url().split('/').length > 2) void this.router.navigateByUrl('/cartoes');
  }

  @HostListener('document:keydown.escape')
  protected onEsc(): void {
    if (this.drawer() && !this.doc.querySelector('dialog[open]')) {
      this.setDrawer(false);
    }
  }

  ngOnDestroy(): void {
    this.doc.body.classList.remove('drawer', 'collapsed');
  }
}

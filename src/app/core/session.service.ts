import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiClient } from './api-client.service';
import { displayNameFromEmail } from './api-mappers';
import { DemoModeService } from './demo-mode.service';
import { Profile } from './models';
import { WalletStore } from './wallet.store';

const DEMO_SESSION_KEY = 'orbita-angular-session-v1';
const LAST_EMAIL_KEY = 'orbita-last-email-v1';

interface SessionState {
  signedOut: boolean;
  profile: Profile;
}

/**
 * Gerencia a sessao do usuario:
 * - Modo integrado (padrao): cookies HttpOnly gerenciados pelo navegador (/api/v1/auth/*), sem armazenar tokens ou senhas.
 * - Modo demonstracao explicito (?demo=1): sessao local simulada para fixtures.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly router = inject(Router);
  private readonly wallets = inject(WalletStore);
  private readonly api = inject(ApiClient);
  private readonly demo = inject(DemoModeService);

  private readonly state = signal<SessionState>(this.loadInitial());
  private bootstrapPromise?: Promise<boolean>;
  private bootstrapped = false;

  readonly signedOut = computed(() => this.state().signedOut);
  readonly profile = computed(() => this.state().profile);

  constructor() {
    this.api.setUnauthorizedHandler(() => {
      if (!this.demo.isDemo()) {
        this.handleUnauthorized();
      }
    });
  }

  private loadInitial(): SessionState {
    if (this.demo.isDemo()) {
      try {
        const stored = JSON.parse(localStorage.getItem(DEMO_SESSION_KEY) ?? 'null') as SessionState | null;
        if (stored?.profile) return stored;
      } catch {
        /* sessao demo nova */
      }
      return { signedOut: true, profile: { name: 'Rafael Costa', email: '' } };
    }
    let lastEmail = '';
    try {
      lastEmail = localStorage.getItem(LAST_EMAIL_KEY) ?? '';
    } catch {
      /* ignorado */
    }
    return {
      signedOut: true,
      profile: { name: displayNameFromEmail(lastEmail), email: lastEmail },
    };
  }

  private persistDemo(): void {
    if (!this.demo.isDemo()) return;
    try {
      localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(this.state()));
    } catch {
      /* ignorado */
    }
  }

  private rememberEmail(email: string): void {
    try {
      localStorage.setItem(LAST_EMAIL_KEY, email);
    } catch {
      /* ignorado */
    }
  }

  /** Valida e hidrata a sessao real via GET /api/v1/auth/me (com refresh automatico se aplicavel). */
  async bootstrap(): Promise<boolean> {
    if (this.demo.isDemo()) {
      return !this.state().signedOut;
    }
    if (this.bootstrapped) {
      return !this.state().signedOut;
    }
    this.bootstrapPromise ??= (async () => {
      try {
        const user = await this.api.currentUser();
        this.rememberEmail(user.email);
        this.state.set({
          signedOut: false,
          profile: {
            id: user.id,
            name: displayNameFromEmail(user.email),
            email: user.email,
          },
        });
        await this.wallets.bootstrapForUser(user);
        this.bootstrapped = true;
        return true;
      } catch {
        this.wallets.clearRemote();
        this.state.update((s) => ({ ...s, signedOut: true }));
        this.bootstrapped = true;
        return false;
      } finally {
        this.bootstrapPromise = undefined;
      }
    })();
    return this.bootstrapPromise;
  }

  async loginWithApi(email: string, password: string): Promise<void> {
    const user = await this.api.login(email, password);
    this.rememberEmail(user.email);
    this.state.set({
      signedOut: false,
      profile: {
        id: user.id,
        name: displayNameFromEmail(user.email),
        email: user.email,
      },
    });
    this.bootstrapped = true;
    await this.wallets.bootstrapForUser(user);
  }

  async registerWithApi(email: string, password: string): Promise<void> {
    await this.api.register(email, password);
    await this.loginWithApi(email, password);
  }

  /** Entra no modo demonstracao explicito (?demo=1). */
  enter(name: string, email: string): void {
    this.saveProfile(name, email);
    this.state.update((s) => ({ ...s, signedOut: false }));
    this.persistDemo();
  }

  /** Atualiza perfil apenas no modo demonstracao (a API real nao possui endpoint de alteracao de perfil). */
  saveProfile(name: string, email: string): boolean {
    if (!this.demo.isDemo()) return false;
    this.state.update((s) => ({ ...s, profile: { name, email } }));
    for (const w of this.wallets.wallets()) {
      const self = w.members.find((m) => m.id === 'me');
      if (self) self.name = name;
    }
    this.wallets.commit();
    this.persistDemo();
    return true;
  }

  async logout(): Promise<void> {
    if (this.demo.isDemo()) {
      this.state.update((s) => ({ ...s, signedOut: true }));
      this.persistDemo();
      void this.router.navigateByUrl('/login');
      return;
    }
    await this.api.logout().catch(() => undefined);
    this.wallets.clearRemote();
    const lastEmail = this.state().profile.email;
    this.state.set({
      signedOut: true,
      profile: { name: displayNameFromEmail(lastEmail), email: lastEmail },
    });
    this.bootstrapped = true;
    void this.router.navigateByUrl('/login');
  }

  private handleUnauthorized(): void {
    this.wallets.clearRemote();
    this.state.update((s) => ({ ...s, signedOut: true }));
    this.bootstrapped = true;
    if (this.bootstrapPromise) return;
    const path = globalThis.location?.pathname ?? this.router.url;
    if (!path.startsWith('/login') && !path.startsWith('/cadastro')) {
      void this.router.navigateByUrl('/login');
    }
  }
}

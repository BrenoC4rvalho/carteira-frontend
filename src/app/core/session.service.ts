import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Profile } from './models';
import { WalletStore } from './wallet.store';
import { ApiClient } from './api-client.service';

const SESSION_KEY = 'orbita-angular-session-v1';

interface SessionState {
  signedOut: boolean;
  profile: Profile;
}

/** Sessao simulada (sem backend). Nao armazena senha. */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly router = inject(Router);
  private readonly wallets = inject(WalletStore);
  private readonly api = inject(ApiClient);
  private readonly state = signal<SessionState>(this.load());

  readonly signedOut = computed(() => this.state().signedOut);
  readonly profile = computed(() => this.state().profile);

  private load(): SessionState {
    try {
      const stored = JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null') as SessionState | null;
      if (stored?.profile) return stored;
    } catch {
      /* sessao nova */
    }
    return { signedOut: true, profile: { name: 'Rafael Costa', email: '' } };
  }

  private persist(): void {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(this.state()));
    } catch {
      /* ignorado */
    }
  }

  /** Entra com perfil existente (login) ou novo (cadastro). */
  enter(name: string, email: string): void {
    this.saveProfile(name, email);
    this.state.update((s) => ({ ...s, signedOut: false }));
    this.persist();
  }

  saveProfile(name: string, email: string): void {
    this.state.update((s) => ({ ...s, profile: { name, email } }));
    for (const w of this.wallets.wallets()) {
      const self = w.members.find((m) => m.id === 'me');
      if (self) self.name = name;
    }
    this.wallets.commit();
    this.persist();
  }

  logout(): void {
    void this.api.logout().catch(() => undefined);
    this.state.update((s) => ({ ...s, signedOut: true }));
    this.persist();
    void this.router.navigateByUrl('/login');
  }
}

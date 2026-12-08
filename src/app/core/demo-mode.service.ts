import { Injectable, signal } from '@angular/core';

const DEMO_SESSION_KEY = 'orbita-demo-explicit';

/**
 * Controla o modo demonstracao explicito (?demo=1).
 * O modo integrado contra /api/v1 e sempre o padrao da aplicacao.
 */
@Injectable({ providedIn: 'root' })
export class DemoModeService {
  private readonly demoSignal = signal<boolean>(this.detectInitialMode());

  readonly isDemo = this.demoSignal.asReadonly();

  private detectInitialMode(): boolean {
    try {
      const params = new URLSearchParams(globalThis.location?.search ?? '');
      const param = params.get('demo');
      if (param === '1') {
        sessionStorage.setItem(DEMO_SESSION_KEY, '1');
        return true;
      }
      if (param === '0') {
        sessionStorage.removeItem(DEMO_SESSION_KEY);
        return false;
      }
      return sessionStorage.getItem(DEMO_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  }

  enableDemo(): void {
    try {
      sessionStorage.setItem(DEMO_SESSION_KEY, '1');
    } catch {
      /* ignorado */
    }
    this.demoSignal.set(true);
  }

  disableDemo(): void {
    try {
      sessionStorage.removeItem(DEMO_SESSION_KEY);
    } catch {
      /* ignorado */
    }
    this.demoSignal.set(false);
  }
}

import { Injectable, inject, signal } from '@angular/core';
import { currentMonthInZone, todayInZone } from './api-mappers';
import { DemoModeService } from './demo-mode.service';
import { DEMO_DATE, DEMO_MONTH, shiftMonth } from './format';

/** Mes de referencia compartilhado entre Visao geral, Movimentacoes e Cartoes. */
@Injectable({ providedIn: 'root' })
export class PeriodService {
  private readonly demo = inject(DemoModeService);
  readonly zoneId = signal('America/Sao_Paulo');
  readonly period = signal(this.defaultMonth());
  private customized = false;

  defaultDate(): string {
    return this.demo.isDemo() ? DEMO_DATE : todayInZone(this.zoneId());
  }

  defaultMonth(): string {
    return this.demo.isDemo() ? DEMO_MONTH : currentMonthInZone(this.zoneId());
  }

  syncZone(zoneId: string): void {
    this.zoneId.set(zoneId || 'America/Sao_Paulo');
    if (!this.demo.isDemo() && !this.customized) {
      this.period.set(currentMonthInZone(this.zoneId()));
    }
  }

  setPeriod(next: string): void {
    this.customized = next !== this.defaultMonth();
    this.period.set(next);
  }

  step(offset: number): void {
    this.period.update((p) => {
      const next = shiftMonth(p, offset);
      this.customized = next !== this.defaultMonth();
      return next;
    });
  }
}

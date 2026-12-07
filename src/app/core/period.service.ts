import { Injectable, signal } from '@angular/core';
import { DEMO_MONTH, shiftMonth } from './format';

/** Mes de referencia compartilhado entre Visao geral, Movimentacoes e Cartoes. */
@Injectable({ providedIn: 'root' })
export class PeriodService {
  readonly period = signal(DEMO_MONTH);

  step(offset: number): void {
    this.period.update((p) => shiftMonth(p, offset));
  }
}

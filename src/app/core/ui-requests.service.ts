import { Injectable, signal } from '@angular/core';
import { TxType } from './models';

export interface MovementRequest {
  type: 'out' | 'in';
  id?: string;
}
export interface TransferRequest {
  id?: string;
}

/** Pedidos de abertura de dialogos (formularios ficam em hosts proprios). */
@Injectable({ providedIn: 'root' })
export class UiRequests {
  readonly movement = signal<MovementRequest | null>(null);
  readonly transfer = signal<TransferRequest | null>(null);

  openMovement(type: Exclude<TxType, 'transfer'> = 'out', id?: string): void {
    this.movement.set({ type, id });
  }
  openTransfer(id?: string): void {
    this.transfer.set({ id });
  }
}

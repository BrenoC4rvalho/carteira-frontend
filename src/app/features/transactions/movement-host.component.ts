import { Component, inject } from '@angular/core';
import { UiRequests } from '../../core/ui-requests.service';
import { MovementDialogComponent } from './movement-dialog.component';

/** Host unico dos formularios de Saida/Entrada, aberto por qualquer tela via UiRequests. */
@Component({
  selector: 'app-movement-host',
  imports: [MovementDialogComponent],
  template: `
    @if (requests.movement(); as req) {
      <app-movement-dialog [request]="req" (closed)="requests.movement.set(null)" />
    }
  `,
})
export class MovementHostComponent {
  protected readonly requests = inject(UiRequests);
}

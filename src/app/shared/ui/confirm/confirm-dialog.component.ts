import { Component, input, output } from '@angular/core';
import { DialogComponent } from '../dialog/dialog.component';

/** Confirmacao reutilizavel (exclusoes, cancelamentos). O pai decide o que fazer em confirmed. */
@Component({
  selector: 'app-confirm-dialog',
  imports: [DialogComponent],
  template: `
    <app-dialog [title]="title()" (closed)="closed.emit()" #dlg>
      <form class="stack" data-form="confirm" (submit)="$event.preventDefault(); confirmed.emit()">
        <p class="notice">{{ description() }}</p>
        <p class="form-error" role="alert">{{ error() }}</p>
        <div class="dialog-foot">
          <button type="button" class="btn" (click)="dlg.close()">Cancelar</button>
          <button type="submit" class="primary">{{ cta() }}</button>
        </div>
      </form>
    </app-dialog>
  `,
})
export class ConfirmDialogComponent {
  readonly title = input.required<string>();
  readonly description = input.required<string>();
  readonly cta = input('Confirmar');
  readonly error = input('');
  readonly confirmed = output<void>();
  readonly closed = output<void>();
}

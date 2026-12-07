import { Component, input } from '@angular/core';
import { IconDirective } from '../icon/icon.directive';
import { IconName } from '../icon/icons';

/** Rotulo + controle (projetado) + mensagem de erro, com icone opcional dentro do campo. */
@Component({
  selector: 'app-field',
  imports: [IconDirective],
  host: { class: 'contents' },
  template: `
    <label class="field" [class]="'field ' + span()">
      <span>{{ label() }}@if (required()) { <span class="required-mark" aria-hidden="true">*</span> }@if (optional()) { <small>· Opcional</small> }</span>
      <span [class]="icon() ? 'movement-control' : 'contents'">
        @if (icon()) {
          <svg [appIcon]="icon()!"></svg>
        }
        <ng-content />
      </span>
      @if (error()) {
        <small class="form-error" role="alert">{{ error() }}</small>
      }
    </label>
  `,
})
export class FieldComponent {
  readonly label = input.required<string>();
  readonly icon = input<IconName | null>(null);
  readonly required = input(false);
  readonly optional = input(false);
  readonly span = input('');
  readonly error = input('');
}

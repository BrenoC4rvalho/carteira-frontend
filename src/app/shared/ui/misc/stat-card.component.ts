import { Component, input } from '@angular/core';
import { IconName } from '../icon/icons';
import { TileIconComponent } from './misc.components';
import { MoneyPipe } from '../money.pipe';

@Component({
  selector: 'app-stat-card',
  imports: [TileIconComponent, MoneyPipe],
  host: { class: 'contents' },
  template: `
    <article class="card stat" [class.feature]="tone() === 'warm'">
      <app-tile-icon [icon]="icon()" [tone]="tone()" />
      <p class="stat-label">{{ label() }}</p>
      <p class="stat-value">{{ value() | money }}</p>
      <p class="stat-note">{{ note() }}</p>
    </article>
  `,
})
export class StatCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<number>();
  readonly note = input.required<string>();
  readonly icon = input.required<IconName>();
  readonly tone = input('');
}

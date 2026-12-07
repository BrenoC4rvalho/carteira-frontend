import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { IconDirective } from '../icon/icon.directive';
import { IconName } from '../icon/icons';
import { MONTH_NAMES } from '../../../core/format';

@Component({
  selector: 'app-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="badge" [class]="'badge ' + kind()">{{ text() }}</span>`,
})
export class BadgeComponent {
  readonly text = input.required<string>();
  readonly kind = input('');
}

@Component({
  selector: 'app-tile-icon',
  imports: [IconDirective],
  host: { class: 'contents' },
  template: `<span class="tile-icon" [class]="'tile-icon ' + tone()"><svg [appIcon]="icon()"></svg></span>`,
})
export class TileIconComponent {
  readonly icon = input.required<IconName>();
  readonly tone = input('');
}

@Component({
  selector: 'app-progress',
  host: { class: 'contents' },
  template: `
    <div class="track" aria-hidden="true" [style.--width]="clamped() + '%'" [style.--fill]="color() || null" [style.--target]="target() === null ? null : targetClamped() + '%'">
      <i></i>
      @if (target() !== null) {
        <em></em>
      }
    </div>
  `,
})
export class ProgressComponent {
  readonly value = input.required<number>();
  readonly target = input<number | null>(null);
  readonly color = input('');
  protected readonly clamped = computed(() => Math.min(100, Math.max(0, this.value())));
  protected readonly targetClamped = computed(() => Math.min(99.7, this.target() ?? 0));
}

@Component({
  selector: 'app-empty-state',
  template: `<p class="blank"><ng-content /></p>`,
})
export class EmptyStateComponent {}

/** Seletores de mes e ano. value = AAAA-MM. */
@Component({
  selector: 'app-month-select',
  template: `
    <div class="month">
      <select name="month" aria-label="Mês" [value]="month()" (change)="onMonth($any($event.target).value)">
        @for (name of names; track $index) {
          <option [value]="pad($index + 1)" [selected]="pad($index + 1) === month()">{{ name }}</option>
        }
      </select>
      <select name="year" aria-label="Ano" [value]="year()" (change)="onYear($any($event.target).value)">
        @for (y of years(); track y) {
          <option [value]="y" [selected]="'' + y === year()">{{ y }}</option>
        }
      </select>
    </div>
  `,
})
export class MonthSelectComponent {
  readonly value = input.required<string>();
  readonly changed = output<string>();
  protected readonly names = MONTH_NAMES;
  protected readonly year = computed(() => this.value().slice(0, 4));
  protected readonly month = computed(() => this.value().slice(5, 7));
  protected readonly years = computed(() => Array.from({ length: 23 }, (_, i) => +this.year() + i - 11));
  protected pad = (n: number): string => String(n).padStart(2, '0');
  protected onMonth(m: string): void {
    this.changed.emit(this.year() + '-' + m);
  }
  protected onYear(y: string): void {
    this.changed.emit(y + '-' + this.month());
  }
}

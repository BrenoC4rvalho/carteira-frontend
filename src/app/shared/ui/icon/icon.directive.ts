import { Directive, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { ICON_PATHS, IconName } from './icons';

/** Uso: `<svg appIcon="bank"></svg>` - mantem o svg como elemento filho direto para os seletores de layout. */
@Directive({
  selector: 'svg[appIcon]',
  host: {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '1.65',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
    '[innerHTML]': 'markup()',
  },
})
export class IconDirective {
  private readonly sanitizer = inject(DomSanitizer);
  readonly appIcon = input.required<IconName>();
  protected readonly markup = computed(() =>
    this.sanitizer.bypassSecurityTrustHtml(ICON_PATHS[this.appIcon()]),
  );
}

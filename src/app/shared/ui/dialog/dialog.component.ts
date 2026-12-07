import { AfterViewInit, Component, ElementRef, OnDestroy, input, output, viewChild } from '@angular/core';
import { IconDirective } from '../icon/icon.directive';

let dialogSeq = 0;

/**
 * Dialogo modal nativo. O pai controla a presenca com @if; ao fechar (botao, Esc ou conteudo),
 * emite closed e devolve o foco ao elemento que o abriu.
 */
@Component({
  selector: 'app-dialog',
  imports: [IconDirective],
  template: `
    <dialog #dlg [attr.aria-labelledby]="titleId" (close)="onNativeClose()" (click)="onBackdrop($event)">
      <div class="section-head">
        <div>
          <h2 [id]="titleId">{{ title() }}</h2>
          @if (subtitle()) {
            <p class="subtitle">{{ subtitle() }}</p>
          }
        </div>
        <button type="button" class="icon-btn" aria-label="Fechar janela" (click)="close()">
          <svg appIcon="close"></svg>
        </button>
      </div>
      <ng-content />
    </dialog>
  `,
})
export class DialogComponent implements AfterViewInit, OnDestroy {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly closed = output<void>();

  protected readonly titleId = 'dialog-title-' + ++dialogSeq;
  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');
  private readonly returnFocus = document.activeElement as HTMLElement | null;
  private emitted = false;

  ngAfterViewInit(): void {
    this.dlg().nativeElement.showModal();
  }

  close(): void {
    const el = this.dlg().nativeElement;
    if (el.open) el.close();
    else this.onNativeClose();
  }

  protected onBackdrop(event: MouseEvent): void {
    if (event.target === this.dlg().nativeElement) this.close();
  }

  protected onNativeClose(): void {
    if (this.emitted) return;
    this.emitted = true;
    const target = this.returnFocus;
    this.closed.emit();
    queueMicrotask(() => target?.focus?.());
  }

  ngOnDestroy(): void {
    this.emitted = true;
    const el = this.dlg().nativeElement;
    if (el.open) el.close();
  }
}

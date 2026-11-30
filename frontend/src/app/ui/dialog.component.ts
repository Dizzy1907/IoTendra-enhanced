import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, effect, inject, input, output, untracked, viewChild } from '@angular/core';
import { ButtonComponent } from './button.component';
import { restoreFocus, trapTab } from './focus';
import { ToastService } from './toast.service';

let nextId = 0;

/**
 * Confirm dialog on the native <dialog> (modal, focus kept inside, Escape = cancel).
 * `<ui-dialog [open]="asking" title="Delete Kitchen?" confirmLabel="Delete room" danger
 *    (confirm)="delete()" (cancel)="asking = false">Its 4 devices become unassigned.</ui-dialog>`
 * Focus starts on Cancel and returns to the opener when it closes.
 * Toasts raised while it is open are held by ToastService and shown when it closes.
 */
@Component({
  selector: 'ui-dialog',
  standalone: true,
  imports: [ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    // `title` is an input here; keep the browser from showing it as a tooltip on the host.
    '[attr.title]': 'null',
  },
  template: `
    <dialog #dlg [attr.aria-labelledby]="titleId" [attr.aria-describedby]="bodyId" (cancel)="onNativeCancel($event)" (click)="onBackdrop($event)" (keydown)="onKey($event)">
      <div class="box">
        <h2 class="title" [id]="titleId">{{ title() }}</h2>
        <div class="body" [id]="bodyId"><ng-content /></div>
        <div class="actions">
          <button ui-button variant="ghost" type="button" autofocus (click)="cancel.emit()">{{ cancelLabel() }}</button>
          <button ui-button [variant]="danger() ? 'danger' : 'primary'" type="button" (click)="confirm.emit()">{{ confirmLabel() }}</button>
        </div>
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      width: min(420px, calc(100vw - 32px));
      padding: 0;
      border: var(--border-w) solid var(--line);
      border-radius: var(--radius-tile);
      background: var(--surface);
      color: var(--ink);
      font-family: var(--font);
      box-shadow: var(--shadow-overlay);
    }
    dialog[open] {
      animation: rise var(--dur-med) var(--ease);
    }
    dialog::backdrop {
      background: color-mix(in srgb, var(--ink) 28%, transparent);
    }
    :host-context([data-mode='dark']) dialog::backdrop {
      /* Dark: darken with the page colour instead of greying with ink. */
      background: color-mix(in srgb, var(--bg) 72%, transparent);
    }
    .box {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 20px;
    }
    .title {
      font-size: var(--text-lg);
    }
    .body {
      color: var(--muted);
    }
    .body:empty {
      display: none;
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 12px;
    }
    @keyframes rise {
      from { transform: translateY(8px); opacity: 0; }
    }
  `,
})
export class DialogComponent {
  readonly open = input(false);
  readonly title = input.required<string>();
  readonly confirmLabel = input.required<string>();
  readonly cancelLabel = input('Cancel');
  /** Destructive action: confirm button uses the danger style. */
  readonly danger = input(false);
  readonly confirm = output<void>();
  readonly cancel = output<void>();

  protected readonly titleId = `ui-dialog-title-${nextId}`;
  protected readonly bodyId = `ui-dialog-body-${nextId++}`;
  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');
  private opener: Element | null = null;
  private readonly toasts = inject(ToastService);

  constructor() {
    effect(() => {
      const el = this.dlg().nativeElement;
      if (this.open() && !el.open) {
        this.opener = document.activeElement;
        el.showModal();
        // The page is inert behind a modal, so toasts wait until it closes.
        untracked(() => this.toasts.modalCount.update(n => n + 1));
      } else if (!this.open() && el.open) {
        el.close();
        untracked(() => this.toasts.modalCount.update(n => n - 1));
        restoreFocus(this.opener);
        this.opener = null;
      }
    });
    inject(DestroyRef).onDestroy(() => {
      if (this.dlg().nativeElement.open) this.toasts.modalCount.update(n => n - 1);
    });
  }

  protected onNativeCancel(e: Event): void {
    // Escape: let the parent decide by closing through `open`.
    e.preventDefault();
    this.cancel.emit();
  }

  protected onKey(e: KeyboardEvent): void {
    // The native modal lets Tab escape to the browser chrome; keep it cycling inside.
    trapTab(this.dlg().nativeElement, e);
  }

  protected onBackdrop(e: MouseEvent): void {
    // Clicks on the backdrop land on <dialog> itself; clicks inside land on .box or its children.
    if (e.target === this.dlg().nativeElement) this.cancel.emit();
  }
}

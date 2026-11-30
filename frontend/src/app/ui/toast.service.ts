import { ChangeDetectionStrategy, Component, Injectable, inject, signal } from '@angular/core';
import { ButtonComponent } from './button.component';
import { IconComponent } from './icon.component';

export type ToastKind = 'info' | 'error';

export interface Toast {
  id: number;
  message: string;
  kind: ToastKind;
}

/** Short confirmations ("Kitchen ceiling 1 turned off") and failures. Render once with <ui-toast-host>. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);
  private nextId = 0;

  show(message: string, kind: ToastKind = 'info'): void {
    const id = this.nextId++;
    // Newest last; keep at most three on screen.
    this.toasts.update(list => [...list, { id, message, kind }].slice(-3));
    setTimeout(() => this.dismiss(id), kind === 'error' ? 7000 : 4000);
  }

  dismiss(id: number): void {
    this.toasts.update(list => list.filter(t => t.id !== id));
  }
}

@Component({
  selector: 'ui-toast-host',
  standalone: true,
  imports: [ButtonComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Two live regions that always exist, so screen readers pick up every new message. -->
    <div class="stack" role="status" aria-live="polite">
      @for (t of infos(); track t.id) {
        <div class="toast">
          <ui-icon name="check" [size]="18" />
          <span class="msg">{{ t.message }}</span>
          <button ui-button variant="ghost" icon-only type="button" aria-label="Dismiss" (click)="toast.dismiss(t.id)">
            <ui-icon name="close" [size]="16" />
          </button>
        </div>
      }
    </div>
    <div class="stack" role="alert" aria-live="assertive">
      @for (t of errors(); track t.id) {
        <div class="toast is-error">
          <ui-icon name="alert" [size]="18" />
          <span class="msg">{{ t.message }}</span>
          <button ui-button variant="ghost" icon-only type="button" aria-label="Dismiss" (click)="toast.dismiss(t.id)">
            <ui-icon name="close" [size]="16" />
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      position: fixed;
      z-index: 60;
      left: 50%;
      bottom: var(--toast-bottom, 24px);
      transform: translateX(-50%);
      display: flex;
      flex-direction: column;
      gap: 8px;
      width: min(420px, calc(100vw - 32px));
      font-family: var(--font);
      pointer-events: none;
    }
    .stack {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .toast {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 6px 6px 6px 14px;
      border: var(--border-w) solid var(--line);
      border-radius: var(--radius-control);
      background: var(--surface);
      color: var(--ink);
      box-shadow: var(--shadow-overlay);
      pointer-events: auto;
      animation: rise var(--dur-med) var(--ease);
    }
    .toast > ui-icon:first-child {
      color: var(--ok-ink);
    }
    .toast.is-error {
      border-color: var(--alert);
      background: var(--alert-tint);
      color: var(--alert-ink);
    }
    .toast.is-error > ui-icon:first-child {
      color: var(--alert-ink);
    }
    .msg {
      flex: 1;
      min-width: 0;
    }
    .is-error [ui-button] {
      color: var(--alert-ink);
    }
    @keyframes rise {
      from { transform: translateY(8px); opacity: 0; }
    }
  `,
})
export class ToastHostComponent {
  protected readonly toast = inject(ToastService);
  protected readonly infos = () => this.toast.toasts().filter(t => t.kind === 'info');
  protected readonly errors = () => this.toast.toasts().filter(t => t.kind === 'error');
}

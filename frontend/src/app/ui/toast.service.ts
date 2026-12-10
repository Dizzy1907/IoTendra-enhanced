import { ChangeDetectionStrategy, Component, Injectable, computed, effect, inject, signal } from '@angular/core';
import { ButtonComponent } from './button.component';
import { IconComponent } from './icon.component';

export type ToastKind = 'info' | 'error';

export interface Toast {
  id: number;
  message: string;
  kind: ToastKind;
  /** An extra button, such as Undo. Its toast stays a little longer. */
  action?: { label: string; run: () => void };
}

const INFO_MS = 4000;
const ACTION_MS = 8000;

/**
 * Short confirmations ("Kitchen ceiling 1 turned off") and failures. Render once with <ui-toast-host>.
 * Info toasts leave after 4 s of being visible; error toasts stay until dismissed.
 * While a modal ui-dialog is open (everything outside it is inert, so nothing could be read or dismissed)
 * toasts are held and appear when it closes.
 */
@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);
  /** Number of open modal dialogs; ui-dialog keeps it up to date. */
  readonly modalCount = signal(0);
  /** What the host shows: nothing while a modal is open. */
  readonly visible = computed(() => (this.modalCount() > 0 ? [] : this.toasts()));

  private nextId = 0;
  private timers = new Map<number, ReturnType<typeof setTimeout>>();

  constructor() {
    // Start an info toast's timer only once it is on screen.
    effect(() => {
      for (const t of this.visible())
        if (t.kind === 'info' && !this.timers.has(t.id)) this.timers.set(t.id, setTimeout(() => this.dismiss(t.id), t.action ? ACTION_MS : INFO_MS));
    });
  }

  show(message: string, kind: ToastKind = 'info', action?: Toast['action']): void {
    const id = this.nextId++;
    // Newest last; keep at most three.
    const next = [...this.toasts(), { id, message, kind, action }];
    for (const old of next.slice(0, -3)) this.clearTimer(old.id);
    this.toasts.set(next.slice(-3));
  }

  dismiss(id: number): void {
    this.clearTimer(id);
    this.toasts.update(list => list.filter(t => t.id !== id));
  }

  private clearTimer(id: number): void {
    const t = this.timers.get(id);
    if (t !== undefined) clearTimeout(t);
    this.timers.delete(id);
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
          <ui-icon name="info" [size]="18" />
          <span class="msg">{{ t.message }}</span>
          @if (t.action; as a) {
            <button ui-button variant="ghost" type="button" class="act" (click)="toast.dismiss(t.id); a.run()">{{ a.label }}</button>
          }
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
      color: var(--muted);
    }
    .toast.is-error {
      border-color: var(--alert);
      background: var(--alert-tint);
      color: var(--alert-ink);
    }
    .toast.is-error > ui-icon:first-child {
      color: var(--alert-ink);
    }
    .act { color: var(--accent-ink); font-weight: var(--weight-semibold); }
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
  protected readonly infos = computed(() => this.toast.visible().filter(t => t.kind === 'info'));
  protected readonly errors = computed(() => this.toast.visible().filter(t => t.kind === 'error'));
}

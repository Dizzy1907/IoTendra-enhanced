import { ChangeDetectionStrategy, Component, ElementRef, effect, input, model, signal, viewChildren } from '@angular/core';
import { IconComponent, IconName } from './icon.component';
import { rovingIndex } from './keys';

export interface SegmentOption {
  value: string;
  label: string;
  /** Optional line icon before the label. */
  icon?: IconName;
}

/**
 * Single choice from a few options, e.g. Light / Dark / System or Left / Right.
 * Radio-group semantics: one tab stop, arrow keys move and select, Home/End jump.
 * The selected segment is raised (surface fill, outline, heavier text), not only tinted.
 */
@Component({
  selector: 'ui-segmented',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'radiogroup',
    '[attr.aria-label]': 'label() || null',
    '[class.is-disabled]': 'disabled()',
    '(keydown)': 'onKey($event)',
  },
  template: `
    <span class="thumb" [class.ready]="thumb().ready" aria-hidden="true" [style.width.px]="thumb().w" [style.transform]="'translateX(' + thumb().x + 'px)'"></span>
    @for (o of options(); track o.value; let i = $index) {
      <button
        #seg
        type="button"
        role="radio"
        class="seg"
        [attr.aria-checked]="o.value === value()"
        [tabindex]="i === tabStop() ? 0 : -1"
        [disabled]="disabled()"
        (click)="select(i)"
      >
        @if (o.icon) { <ui-icon [name]="o.icon" [size]="15" /> }
        {{ o.label }}
      </button>
    }
  `,
  styles: `
    :host {
      position: relative;
      display: inline-flex;
      max-width: 100%;
      gap: 2px;
      padding: 3px;
      /* 1px --control-line marks the group (>= 3:1); 2px in colorblind mode. */
      border: var(--control-w, 1px) solid var(--control-line);
      border-radius: var(--radius-control);
      background: var(--surface-2);
    }
    /* The raised box that slides to the chosen segment. */
    .thumb {
      position: absolute;
      top: 3px;
      bottom: 3px;
      left: 0;
      box-sizing: border-box;
      border: var(--border-w) solid var(--focus);
      border-radius: calc(var(--radius-control) - 3px);
      background: var(--surface);
      pointer-events: none;
    }
    .thumb.ready { transition: transform var(--dur-med) var(--ease), width var(--dur-med) var(--ease); }
    @media (prefers-reduced-motion: reduce) { .thumb.ready { transition: none; } }
    .seg {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      position: relative;
      flex: 1 1 auto;
      min-width: 0;
      min-height: 30px;
      padding: 4px 10px;
      line-height: 1.2;
      border: var(--border-w) solid transparent;
      border-radius: calc(var(--radius-control) - 3px);
      background: transparent;
      color: var(--muted);
      font: inherit;
      font-size: var(--text-sm);
      font-weight: var(--weight-medium);
      cursor: pointer;
      transition: background-color var(--dur-fast) var(--ease), color var(--dur-fast) var(--ease);
    }
    .seg:hover {
      color: var(--ink);
    }
    .seg[aria-checked='true'] ui-icon {
      color: var(--focus);
    }
    .seg[aria-checked='true'] {
      /* Selected = the thumb (--focus outline, >= 3:1, the accent marks selection) + fill + heavier text. */
      color: var(--ink);
      font-weight: var(--weight-semibold);
    }
    :host-context([data-cb='on']) {
      --control-w: 2px;
    }
    .seg:focus-visible {
      /* Ring sits outside the selected outline so focus and selection stay distinct. */
      outline-offset: 2px;
    }
    :host(.is-disabled) {
      opacity: 0.5;
    }
    :host(.is-disabled) .seg {
      cursor: not-allowed;
    }
  `,
})
export class SegmentedComponent {
  readonly options = input.required<SegmentOption[]>();
  readonly value = model<string>('');
  readonly disabled = input(false);
  /** Accessible name for the group, e.g. "Mode". */
  readonly label = input('');

  private readonly segs = viewChildren<ElementRef<HTMLButtonElement>>('seg');
  protected readonly thumb = signal({ x: 0, w: 0, ready: false });

  constructor() {
    // Put the box under the chosen segment; the first placement jumps, later ones slide.
    effect(() => {
      const i = this.options().findIndex(o => o.value === this.value());
      const segs = this.segs();
      requestAnimationFrame(() => {
        const el = segs[i]?.nativeElement;
        if (el) this.thumb.update(t => ({ x: el.offsetLeft, w: el.offsetWidth, ready: t.w > 0 }));
      });
    });
  }

  protected tabStop(): number {
    const i = this.options().findIndex(o => o.value === this.value());
    return i < 0 ? 0 : i;
  }

  protected select(i: number): void {
    const o = this.options()[i];
    if (!o || this.disabled()) return;
    if (o.value !== this.value()) this.value.set(o.value);
  }

  protected onKey(e: KeyboardEvent): void {
    if (this.disabled()) return;
    const current = this.segs().findIndex(s => s.nativeElement === document.activeElement);
    const next = rovingIndex(current, e.key, this.options().length);
    if (next === null) return;
    e.preventDefault();
    this.select(next);
    this.segs()[next]?.nativeElement.focus();
  }
}

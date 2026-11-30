import { ChangeDetectionStrategy, Component, ElementRef, input, model, viewChildren } from '@angular/core';
import { rovingIndex } from './keys';

export interface SegmentOption {
  value: string;
  label: string;
}

/**
 * Single choice from a few options, e.g. Light / Dark / System or Left / Right.
 * Radio-group semantics: one tab stop, arrow keys move and select, Home/End jump.
 * The selected segment is raised (surface fill, outline, heavier text), not only tinted.
 */
@Component({
  selector: 'ui-segmented',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'radiogroup',
    '[attr.aria-label]': 'label() || null',
    '[class.is-disabled]': 'disabled()',
    '(keydown)': 'onKey($event)',
  },
  template: `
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
        {{ o.label }}
      </button>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      max-width: 100%;
      gap: 2px;
      padding: 3px;
      /* 1px --control-line marks the group (>= 3:1); 2px in colorblind mode. */
      border: var(--control-w, 1px) solid var(--control-line);
      border-radius: var(--radius-control);
      background: var(--surface-2);
    }
    .seg {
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
    .seg[aria-checked='true'] {
      background: var(--surface);
      /* Selected = --focus outline (>= 3:1, the accent marks selection) + fill + heavier text. */
      border-color: var(--focus);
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

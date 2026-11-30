import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

/**
 * Attribute component on a native button (or link): `<button ui-button variant="primary">Save changes</button>`.
 * Icons go inside as `<ui-icon>`; for an icon-only button set `aria-label` and add `icon-only`.
 */
@Component({
  selector: 'button[ui-button], a[ui-button]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'ui-button',
    '[attr.data-variant]': 'variant()',
  },
  template: `<ng-content />`,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 36px;
      padding: 0 14px;
      border: var(--border-w) solid transparent;
      border-radius: var(--radius-control);
      background: transparent;
      color: var(--ink);
      font: inherit;
      font-size: var(--text-sm);
      font-weight: var(--weight-medium);
      line-height: 1.2;
      text-decoration: none;
      white-space: nowrap;
      cursor: pointer;
      transition: background-color var(--dur-fast) var(--ease), border-color var(--dur-fast) var(--ease);
    }
    :host([icon-only]) {
      padding: 0;
      width: 36px;
    }

    :host([data-variant='primary']) {
      background: var(--accent-fill);
      color: var(--accent-ink);
      border-color: var(--accent-fill);
    }
    :host([data-variant='primary']:hover) {
      border-color: var(--accent-strong);
    }

    :host([data-variant='secondary']) {
      background: var(--surface-2);
      border-color: var(--line);
    }
    :host([data-variant='secondary']:hover) {
      border-color: var(--wall);
    }

    :host([data-variant='ghost']) {
      color: var(--ink);
    }
    :host([data-variant='ghost']:hover) {
      background: var(--surface-2);
    }

    :host([data-variant='danger']) {
      background: var(--alert-tint);
      color: var(--alert-ink);
      /* Always outlined, so it never reads like a rose primary button. */
      border-color: var(--alert);
    }
    :host([data-variant='danger']:hover) {
      border-color: var(--alert-ink);
    }

    :host(:disabled),
    :host([aria-disabled='true']) {
      cursor: not-allowed;
      opacity: 0.5;
    }
    :host([data-variant='primary']:disabled:hover) {
      border-color: var(--accent-fill);
    }
    :host([data-variant='secondary']:disabled:hover) {
      border-color: var(--line);
    }
    :host([data-variant='ghost']:disabled:hover) {
      background: transparent;
    }
    :host([data-variant='danger']:disabled:hover) {
      border-color: var(--alert);
    }
  `,
})
export class ButtonComponent {
  readonly variant = input<ButtonVariant>('secondary');
}

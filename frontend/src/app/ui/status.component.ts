import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { IconComponent, IconName } from './icon.component';

export type StatusKind = 'ok' | 'warning' | 'alert' | 'info';

const ICON: Record<StatusKind, IconName> = { ok: 'check', warning: 'warning', alert: 'alert', info: 'info' };

/**
 * Status chip: shape + word + colour. `<ui-status kind="alert">Smoke</ui-status>`.
 * Each kind has its own icon shape so the chip reads without colour.
 */
@Component({
  selector: 'ui-status',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-kind]': 'kind()' },
  template: `<ui-icon [name]="icon()" [size]="14" /><span class="word"><ng-content /></span>`,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 24px;
      padding: 0 10px 0 8px;
      border: var(--border-w) solid var(--line);
      border-radius: var(--radius-chip);
      background: var(--surface-2);
      color: var(--ink);
      font-size: var(--text-xs);
      font-weight: var(--weight-medium);
      line-height: 1.2;
      white-space: nowrap;
    }
    :host([data-kind='ok']) {
      background: var(--ok-tint);
      border-color: var(--ok);
      color: var(--ok-ink);
    }
    :host([data-kind='warning']) {
      background: var(--warning-tint);
      border-color: var(--warning);
      color: var(--warning-ink);
    }
    :host([data-kind='alert']) {
      background: var(--alert-tint);
      border-color: var(--alert);
      color: var(--alert-ink);
    }
  `,
})
export class StatusComponent {
  readonly kind = input<StatusKind>('info');
  protected readonly icon = computed(() => ICON[this.kind()]);
}

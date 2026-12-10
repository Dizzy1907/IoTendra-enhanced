import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent, IconName } from './icon.component';

let nextId = 0;

/**
 * Wall-panel tile. `label` names the group; `value` + `unit` show a big reading
 * (e.g. 21.5 °C); projected content holds controls or extra lines.
 */
@Component({
  selector: 'ui-tile',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'group',
    '[attr.aria-labelledby]': 'labelId',
    '[class.compact]': 'compact()',
  },
  template: `
    <div class="label" [id]="labelId">
      @if (icon()) { <ui-icon class="glyph" [name]="icon()!" [size]="15" /> }<span class="text">{{ label() }}</span>
    </div>
    @if (value() !== null && value() !== undefined && value() !== '') {
      <div class="reading">
        <data class="value" [value]="value()">{{ value() }}</data>
        @if (unit()) {
          <span class="unit">{{ unit() }}</span>
        }
      </div>
    }
    <div class="body"><ng-content /></div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 16px;
      border: var(--border-w) solid var(--line);
      border-radius: var(--radius-tile);
      background: var(--surface);
      min-width: 0;
    }
    .label {
      color: var(--muted);
      font-size: var(--text-sm);
      font-weight: var(--weight-medium);
    }
    .reading {
      display: flex;
      align-items: baseline;
      gap: 4px;
      color: var(--ink);
    }
    .value {
      font-size: var(--text-2xl);
      font-weight: var(--weight-regular);
      line-height: 1;
      letter-spacing: -0.02em;
      font-variant-numeric: tabular-nums;
    }
    .unit {
      color: var(--muted);
      font-size: var(--text-md);
    }
    /* A thin accent-colour line icon before the name. */
    .label {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .glyph {
      color: var(--focus);
    }
    /* Wall panel: less air, a smaller number, the state next to the name. */
    :host(.compact) {
      gap: 4px;
      padding: 8px 10px;
    }
    :host(.compact) .label {
      font-size: var(--text-xs);
      min-width: 0;
    }
    :host(.compact) .text {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    :host(.compact) .value {
      font-size: var(--text-lg);
    }
    :host(.compact) .unit {
      font-size: var(--text-sm);
    }
    :host(.compact) .body {
      gap: 6px;
    }
    .body:empty {
      display: none;
    }
    .body {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 10px;
    }
  `,
})
export class TileComponent {
  readonly label = input.required<string>();
  readonly value = input<string | number | null>(null);
  readonly unit = input('');
  /** A small line icon before the label, to tell tiles apart at a glance. */
  readonly icon = input<IconName | null>(null);
  readonly compact = input(false, { transform: (v: unknown) => v === '' || v === true });

  protected readonly labelId = `ui-tile-${nextId++}`;
}

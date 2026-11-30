import { ChangeDetectionStrategy, Component, input } from '@angular/core';

let nextId = 0;

/**
 * Wall-panel tile. `label` names the group; `value` + `unit` show a big reading
 * (e.g. 21.5 °C); projected content holds controls or extra lines.
 */
@Component({
  selector: 'ui-tile',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'group',
    '[attr.aria-labelledby]': 'labelId',
  },
  template: `
    <div class="label" [id]="labelId">{{ label() }}</div>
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

  protected readonly labelId = `ui-tile-${nextId++}`;
}

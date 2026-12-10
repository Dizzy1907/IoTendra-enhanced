import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Device } from '../../services/device.service';
import { EmptyComponent, IconComponent, IconName, StatusComponent, SwitchComponent, TileComponent, ButtonComponent } from '../../ui';
import { alarmState } from '../alerts';
import { deviceKind, shortName, windowPairs } from '../room-devices';
import { RoomHistoryComponent } from '../room-history/room-history.component';

const collator = new Intl.Collator(undefined, { numeric: true });
const byName = (a: Device, b: Device) => collator.compare(a.name, b.name);

const ALARM_WORDS: Record<string, [on: string, off: string]> = {
  motion: ['Motion', 'No motion'],
  smoke: ['Smoke', 'Clear'],
  leak: ['Leak', 'Dry'],
};

/**
 * The wall panel for one room: grouped tiles (Climate, Lights, Windows, Curtains, Doors,
 * Motion and alarms, Other). Controls emit `toggle`; the page sends the command and owns
 * the optimistic state, so `devices` already shows what the user asked for.
 */
@Component({
  selector: 'app-room-panel',
  standalone: true,
  imports: [ButtonComponent, EmptyComponent, IconComponent, RoomHistoryComponent, StatusComponent, SwitchComponent, TileComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="waiting" role="status" aria-live="polite">
      @for (d of devices(); track d.id) {
        @if (waiting()[d.id]) { <span>{{ short(d) }}: {{ waiting()[d.id] }}</span> }
      }
    </p>

    @if (!devices().length) {
      <ui-empty icon="home" message="No devices in this room yet. An admin can assign them under Settings, Devices." />
    }

    @if (g().climate.length) {
      <section class="group" aria-labelledby="g-climate">
        <h3 id="g-climate"><ui-icon name="thermometer" [size]="15" /> Climate</h3>
        <div class="tiles">
          @for (d of g().climate; track d.id) {
            <ui-tile compact
              [icon]="kind(d) === 'humidity' ? 'droplet' : 'thermometer'"
              [label]="kind(d) === 'humidity' ? 'Humidity' : 'Temperature'"
              [value]="climateValue(d)"
              [unit]="kind(d) === 'humidity' ? '%' : tempUnit()"
            >
              @if (climateValue(d) === null) {
                <span class="note">No reading yet</span>
              }
            </ui-tile>
          }
        </div>
        <app-room-history class="history" [sensors]="g().climate" [formatTemp]="formatTemp()" />
      </section>
    }

    @if (g().lights.length) {
      <section class="group" aria-labelledby="g-lights">
        <h3 id="g-lights"><ui-icon name="lamp" [size]="15" /> Lights</h3>
        <div class="tiles">
          @for (d of g().lights; track d.id) {
            <ui-tile compact icon="lamp" [label]="short(d)" [class.is-lit]="d.isActive">
              <ui-switch variant="lamp" [label]="short(d)" [checked]="d.isActive" [disabled]="!!waiting()[d.id]" confirmed (press)="toggle.emit(d)" />
            </ui-tile>
          }
        </div>
      </section>
    }

    @if (windows().length) {
      <section class="group" aria-labelledby="g-windows">
        <h3 id="g-windows"><ui-icon name="window" [size]="15" /> Windows</h3>
        <div class="tiles wide">
          @for (w of windows(); track w.label) {
            <ui-tile compact icon="window" [label]="w.label">
              @for (d of sidesOf(w); track d.id) {
                <ui-switch [label]="short(d)" [checked]="d.isActive" [disabled]="!!waiting()[d.id]" confirmed (press)="toggle.emit(d)">
                  {{ sideWord(d) }} <span class="state-word">{{ d.isActive ? 'open' : 'closed' }}</span>
                </ui-switch>
              }
            </ui-tile>
          }
        </div>
      </section>
    }

    @if (g().curtains.length) {
      <section class="group" aria-labelledby="g-curtains">
        <h3 id="g-curtains"><ui-icon name="curtain" [size]="15" /> Curtains</h3>
        <div class="tiles wide">
          @for (d of g().curtains; track d.id) {
            <ui-tile compact icon="curtain" [label]="short(d)" [value]="d.isActive ? 100 : 0" unit="% open">
              <span class="bar" aria-hidden="true"><span class="fill" [style.width.%]="d.isActive ? 100 : 0"></span></span>
              <ui-switch [label]="short(d)" [checked]="d.isActive" [disabled]="!!waiting()[d.id]" confirmed (press)="toggle.emit(d)">
                {{ d.isActive ? 'Open' : 'Closed' }}
              </ui-switch>
            </ui-tile>
          }
        </div>
      </section>
    }

    @if (g().doors.length) {
      <section class="group" aria-labelledby="g-doors">
        <h3 id="g-doors"><ui-icon name="door" [size]="15" /> Doors</h3>
        <div class="tiles">
          @for (d of g().doors; track d.id) {
            <ui-tile compact icon="door" [label]="short(d)">
              <span class="door" [class.is-open]="d.isActive">
                <ui-icon [name]="d.isActive ? 'unlock' : 'lock'" [size]="22" />
                {{ d.isActive ? 'Unlocked' : 'Locked' }}
              </span>
              <button ui-button type="button" [attr.aria-label]="(d.isActive ? 'Lock ' : 'Unlock ') + short(d)" [disabled]="!!waiting()[d.id]" (click)="toggle.emit(d)">
                {{ d.isActive ? 'Lock' : 'Unlock' }}
              </button>
            </ui-tile>
          }
        </div>
      </section>
    }

    @if (g().alarms.length) {
      <section class="group" aria-labelledby="g-alarms">
        <h3 id="g-alarms"><ui-icon name="motion" [size]="15" /> Motion and alarms</h3>
        <div class="tiles">
          @for (d of g().alarms; track d.id) {
            <ui-tile compact [icon]="alarmIcon(d)" [label]="short(d)">
              @switch (state(d)) {
                @case ('on') { <ui-status [kind]="kind(d) === 'motion' ? 'warning' : 'alert'">{{ alarmWord(d, true) }}</ui-status> }
                @case ('clear') { <ui-status kind="ok">{{ alarmWord(d, false) }}</ui-status> }
                @default { <ui-status kind="info">No recent reading</ui-status> }
              }
            </ui-tile>
          }
        </div>
      </section>
    }

    @if (g().other.length) {
      <section class="group" aria-labelledby="g-other">
        <h3 id="g-other"><ui-icon name="activity" [size]="15" /> Other</h3>
        <div class="tiles">
          @for (d of g().other; track d.id) {
            @if (d.type === 'Sensor') {
              <ui-tile compact [icon]="otherIcon(d)" [label]="short(d)" [value]="otherValue(d)" />
            } @else {
              <ui-tile compact [label]="short(d)">
                <ui-switch [label]="short(d)" [checked]="d.isActive" [disabled]="!!waiting()[d.id]" confirmed (press)="toggle.emit(d)" />
              </ui-tile>
            }
          }
        </div>
      </section>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .group {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    h3 ui-icon {
      color: var(--focus);
    }
    h3 {
      display: flex;
      align-items: center;
      gap: 6px;
      color: var(--muted);
      font-size: var(--text-sm);
      font-weight: var(--weight-medium);
    }
    .tiles {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
      gap: 8px;
    }
    /* Two switch rows or a percent need more room: one column on phones. */
    .tiles.wide {
      grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    }
    ui-tile.is-lit {
      border-color: color-mix(in srgb, var(--lamp) 55%, var(--line));
      background: var(--lit);
    }
    .waiting {
      position: sticky;
      top: 0;
      z-index: 1;
      display: flex;
      flex-direction: column;
      margin: 0;
      background: var(--surface);
      font-weight: var(--weight-medium);
    }
    .waiting:not(:has(span)) {
      position: absolute;
    }
    .history {
      margin-top: 6px;
    }
    .note {
      color: var(--muted);
      font-size: var(--text-xs);
    }
    .bar {
      display: block;
      align-self: stretch;
      height: 6px;
      border-radius: var(--radius-chip);
      background: var(--surface-2);
      box-shadow: inset 0 0 0 1px var(--line);
      overflow: hidden;
    }
    .fill {
      display: block;
      height: 100%;
      background: var(--accent-strong);
      transition: width var(--dur-med) var(--ease);
    }
    .state-word {
      color: var(--muted);
    }
    .door {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: var(--text-md);
      font-weight: var(--weight-medium);
    }
    .door.is-open {
      color: var(--warning-ink);
    }
    @media (prefers-reduced-motion: reduce) {
      .fill {
        transition: none;
      }
    }
  `,
})
export class RoomPanelComponent {
  readonly room = input.required<{ id: string; name: string }>();
  readonly devices = input.required<Device[]>();
  /** Latest reading per device name. */
  readonly readings = input<Record<string, number>>({});
  /** Device id -> "Locking…" while the board has not answered. */
  readonly waiting = input<Record<string, string>>({});
  /** When each of those readings was taken. */
  readonly readingTimes = input<Record<string, string>>({});
  readonly tempUnit = input('°C');
  readonly formatTemp = input<(c: number) => string>(c => `${c.toFixed(1)} °C`);
  readonly toggle = output<Device>();


  protected readonly g = computed(() => {
    const out = { climate: [] as Device[], lights: [] as Device[], curtains: [] as Device[], doors: [] as Device[], alarms: [] as Device[], other: [] as Device[] };
    for (const d of [...this.devices()].sort(byName)) {
      switch (deviceKind(d)) {
        case 'temperature':
        case 'humidity': out.climate.push(d); break;
        case 'light': out.lights.push(d); break;
        case 'window': break; // via windowPairs
        case 'curtain': out.curtains.push(d); break;
        case 'door': out.doors.push(d); break;
        case 'motion':
        case 'smoke':
        case 'leak': out.alarms.push(d); break;
        default: out.other.push(d);
      }
    }
    // Temperature before humidity.
    out.climate.sort((a, b) => Number(deviceKind(a) === 'humidity') - Number(deviceKind(b) === 'humidity'));
    return out;
  });
  protected readonly windows = computed(() => windowPairs(this.devices()).sort((a, b) => collator.compare(a.label, b.label)));

  protected kind(d: Device) {
    return deviceKind(d);
  }

  protected short(d: Device): string {
    return shortName(d, this.room().name);
  }

  protected climateValue(d: Device): string | null {
    const v = this.readings()[d.name];
    if (v === undefined) return null;
    if (deviceKind(d) === 'humidity') return String(Math.round(v));
    // formatTemp gives "21.5 °C"; the tile shows the unit separately.
    return this.formatTemp()(v).replace(/\s*°[CF]$/, '');
  }

  protected state(d: Device) {
    return alarmState(this.readings()[d.name], this.readingTimes()[d.name], Date.now());
  }

  protected alarmWord(d: Device, on: boolean): string {
    const words = ALARM_WORDS[deviceKind(d)] ?? ['Alarm', 'Clear'];
    return on ? words[0] : words[1];
  }

  protected alarmIcon(d: Device): IconName {
    return ({ motion: 'motion', smoke: 'smoke', leak: 'leak' } as Record<string, IconName>)[deviceKind(d)] ?? 'alert';
  }

  protected otherIcon(d: Device): IconName {
    return /co2|carbon/i.test(d.name) ? 'cloud' : 'activity';
  }

  protected otherValue(d: Device): string | null {
    const v = this.readings()[d.name];
    return v === undefined ? null : String(Math.round(v * 10) / 10);
  }

  /** Left then right; a missing side is simply not shown. */
  protected sidesOf(w: { left?: Device; right?: Device }): Device[] {
    return [w.left, w.right].filter((d): d is Device => !!d);
  }

  /** "Left" / "Right" from the name; a window without a side is just "Window". */
  protected sideWord(d: Device): string {
    const side = /-\s*(left|right)\s*$/i.exec(d.name)?.[1];
    return side ? side[0].toUpperCase() + side.slice(1).toLowerCase() : 'Window';
  }
}

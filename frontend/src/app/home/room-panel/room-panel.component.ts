import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { Device } from '../../services/device.service';
import { EmptyComponent, IconComponent, SegmentedComponent, StatusComponent, SwitchComponent, TileComponent, ButtonComponent } from '../../ui';
import { deviceKind, shortName, windowPairs } from '../room-devices';
import { RoomHistoryComponent } from '../room-history/room-history.component';

const SIDES = [
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
];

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
  imports: [ButtonComponent, EmptyComponent, IconComponent, RoomHistoryComponent, SegmentedComponent, StatusComponent, SwitchComponent, TileComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!devices().length) {
      <ui-empty icon="home" message="No devices in this room yet. An admin can assign them under Settings, Devices." />
    }

    @if (g().climate.length) {
      <section class="group" aria-labelledby="g-climate">
        <h3 id="g-climate">Climate</h3>
        <div class="tiles">
          @for (d of g().climate; track d.id) {
            <ui-tile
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
        <h3 id="g-lights">Lights</h3>
        <div class="tiles">
          @for (d of g().lights; track d.id) {
            <ui-tile [label]="short(d)" [class.is-lit]="d.isActive">
              <ui-switch variant="lamp" [label]="short(d)" [checked]="d.isActive" (checkedChange)="toggle.emit(d)" />
            </ui-tile>
          }
        </div>
      </section>
    }

    @if (windows().length) {
      <section class="group" aria-labelledby="g-windows">
        <h3 id="g-windows">Windows</h3>
        <div class="tiles">
          @for (w of windows(); track w.label) {
            <ui-tile [label]="w.label">
              @if (w.left && w.right) {
                <ui-segmented
                  [label]="w.label + ' side'"
                  [options]="sides"
                  [value]="sideOf(w)"
                  (valueChange)="setSide(w.label, $event)"
                />
              }
              @if (activeSide(w); as d) {
                <ui-switch [label]="short(d)" [checked]="d.isActive" (checkedChange)="toggle.emit(d)">
                  {{ d.isActive ? 'Open' : 'Closed' }}
                </ui-switch>
              }
              @if (w.left && w.right) {
                <span class="note">{{ windowState(w.left, w.right) }}</span>
              }
            </ui-tile>
          }
        </div>
      </section>
    }

    @if (g().curtains.length) {
      <section class="group" aria-labelledby="g-curtains">
        <h3 id="g-curtains">Curtains</h3>
        <div class="tiles">
          @for (d of g().curtains; track d.id) {
            <ui-tile [label]="short(d)" [value]="d.isActive ? 100 : 0" unit="% open">
              <span class="bar" aria-hidden="true"><span class="fill" [style.width.%]="d.isActive ? 100 : 0"></span></span>
              <ui-switch [label]="short(d)" [checked]="d.isActive" (checkedChange)="toggle.emit(d)">
                {{ d.isActive ? 'Open' : 'Closed' }}
              </ui-switch>
            </ui-tile>
          }
        </div>
      </section>
    }

    @if (g().doors.length) {
      <section class="group" aria-labelledby="g-doors">
        <h3 id="g-doors">Doors</h3>
        <div class="tiles">
          @for (d of g().doors; track d.id) {
            <ui-tile [label]="short(d)">
              <span class="door" [class.is-open]="d.isActive">
                <ui-icon [name]="d.isActive ? 'unlock' : 'lock'" [size]="22" />
                {{ d.isActive ? 'Unlocked' : 'Locked' }}
              </span>
              <button ui-button type="button" [attr.aria-label]="(d.isActive ? 'Lock ' : 'Unlock ') + short(d)" (click)="toggle.emit(d)">
                {{ d.isActive ? 'Lock' : 'Unlock' }}
              </button>
            </ui-tile>
          }
        </div>
      </section>
    }

    @if (g().alarms.length) {
      <section class="group" aria-labelledby="g-alarms">
        <h3 id="g-alarms">Motion and alarms</h3>
        <div class="tiles">
          @for (d of g().alarms; track d.id) {
            <ui-tile [label]="short(d)">
              @if (triggered(d)) {
                <ui-status [kind]="kind(d) === 'motion' ? 'warning' : 'alert'">{{ alarmWord(d, true) }}</ui-status>
              } @else {
                <ui-status kind="ok">{{ alarmWord(d, false) }}</ui-status>
              }
            </ui-tile>
          }
        </div>
      </section>
    }

    @if (g().other.length) {
      <section class="group" aria-labelledby="g-other">
        <h3 id="g-other">Other</h3>
        <div class="tiles">
          @for (d of g().other; track d.id) {
            @if (d.type === 'Sensor') {
              <ui-tile [label]="short(d)" [value]="otherValue(d)" />
            } @else {
              <ui-tile [label]="short(d)">
                <ui-switch [label]="short(d)" [checked]="d.isActive" (checkedChange)="toggle.emit(d)" />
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
      gap: 24px;
    }
    .group {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    h3 {
      color: var(--muted);
      font-size: var(--text-sm);
      font-weight: var(--weight-medium);
    }
    .tiles {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
      gap: 10px;
    }
    ui-tile.is-lit {
      border-color: color-mix(in srgb, var(--lamp) 55%, var(--line));
      background: var(--lit);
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
  readonly tempUnit = input('°C');
  readonly formatTemp = input<(c: number) => string>(c => `${c.toFixed(1)} °C`);
  readonly toggle = output<Device>();

  protected readonly sides = SIDES;
  private readonly sideChoice = signal<Record<string, string>>({});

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

  protected triggered(d: Device): boolean {
    return (this.readings()[d.name] ?? 0) > 0;
  }

  protected alarmWord(d: Device, on: boolean): string {
    const words = ALARM_WORDS[deviceKind(d)] ?? ['Alarm', 'Clear'];
    return on ? words[0] : words[1];
  }

  protected otherValue(d: Device): string | null {
    const v = this.readings()[d.name];
    return v === undefined ? null : String(Math.round(v * 10) / 10);
  }

  /** The side the user picked, else the open one (right only when it alone is open). */
  protected sideOf(w: { label: string; left?: Device; right?: Device }): string {
    return this.sideChoice()[w.label] ?? (w.right?.isActive && !w.left?.isActive ? 'right' : 'left');
  }

  protected setSide(label: string, side: string): void {
    this.sideChoice.update(s => ({ ...s, [label]: side }));
  }

  protected activeSide(w: { label: string; left?: Device; right?: Device }): Device | undefined {
    if (w.left && w.right) return this.sideOf(w) === 'right' ? w.right : w.left;
    return w.left ?? w.right;
  }

  protected windowState(left: Device, right: Device): string {
    if (left.isActive && right.isActive) return 'Both sides open';
    if (left.isActive) return 'Left open, right closed';
    if (right.isActive) return 'Right open, left closed';
    return 'Both sides closed';
  }
}

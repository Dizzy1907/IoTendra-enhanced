import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Device, DeviceService } from '../services/device.service';
import { SubAccount, SubAccountService } from '../services/sub-account.service';
import { UI, ToastService } from '../ui';
import { groupByRoom } from './device-groups';

const SENSOR_TYPES = ['Motion', 'Heat', 'Humidity', 'Light', 'Smoke'];

/** Settings > Devices: devices grouped by room; rename, room and sensor type are edited in the row. */
@Component({
  selector: 'app-settings-devices',
  standalone: true,
  imports: [UI, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!loaded()) {
      <p class="note" role="status">Loading devices...</p>
    } @else if (failed()) {
      <ui-status kind="alert">Devices could not be loaded. Refresh the page to try again.</ui-status>
    } @else if (devices().length === 0) {
      <ui-empty icon="home" message="No devices yet. Devices appear here once they connect." />
    } @else {
      @for (g of groups(); track g.id) {
        <section class="group" [attr.aria-label]="g.title">
          <h2>{{ g.title }} <span class="count">{{ g.devices.length }}</span></h2>
          <ul class="list">
            @for (d of g.devices; track d.id) {
              <li class="row">
                <div class="name">
                  @if (editingId() === d.id) {
                    <form class="rename" (ngSubmit)="saveName(d)">
                      <ui-field label="Device name">
                        <input name="n" [(ngModel)]="draft" (keydown.escape)="editingId.set(null)" />
                      </ui-field>
                      <button ui-button variant="primary" type="submit" [disabled]="!draft.trim()">Save name</button>
                      <button ui-button variant="ghost" type="button" (click)="editingId.set(null)">Cancel</button>
                    </form>
                  } @else {
                    <span class="title">{{ d.name }}</span>
                    <button ui-button variant="ghost" icon-only type="button" [attr.aria-label]="'Rename ' + d.name" (click)="startRename(d)">
                      <ui-icon name="edit" />
                    </button>
                    <span class="serial">{{ d.serialNumber }}</span>
                  }
                </div>
                <div class="selects">
                  <ui-field label="Room">
                    <select (change)="setRoom(d, $event)">
                      <option value="" [selected]="!g.id">No room</option>
                      @for (r of rooms(); track r.id) {
                        <option [value]="r.id" [selected]="r.id === g.id">{{ r.name }}</option>
                      }
                    </select>
                  </ui-field>
                  @if (isSensor(d)) {
                    <ui-field label="Sensor type">
                      <select (change)="setSensorType(d, $event)">
                        <option value="" [selected]="!d.sensorType">None</option>
                        @for (t of sensorTypes; track t) {
                          <option [value]="t" [selected]="t === d.sensorType">{{ t }}</option>
                        }
                      </select>
                    </ui-field>
                  }
                </div>
              </li>
            }
          </ul>
        </section>
      }
    }
  `,
  styles: `
    :host { display: block; }
    .note { color: var(--muted); }
    .group { margin-bottom: 28px; }
    h2 { font-size: var(--text-md); font-weight: var(--weight-semibold); margin-bottom: 6px; }
    .count { color: var(--muted); font-weight: var(--weight-regular); margin-left: 4px; }
    .list { list-style: none; margin: 0; padding: 0; border-top: var(--border-w) solid var(--line); }
    .row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 24px; padding: 12px 0; border-bottom: var(--border-w) solid var(--line); }
    .name { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; min-width: 0; flex: 1 1 220px; }
    .title { font-weight: var(--weight-semibold); overflow-wrap: anywhere; }
    .serial { flex-basis: 100%; color: var(--muted); font-size: var(--text-sm); }
    .rename { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 8px; width: 100%; }
    .rename ui-field { flex: 1 1 180px; }
    .selects { display: flex; flex-wrap: wrap; gap: 12px; }
    .selects ui-field { width: 160px; }
    @media (max-width: 520px) { .selects, .selects ui-field { width: 100%; } }
  `,
})
export class SettingsDevicesComponent {
  private readonly deviceService = inject(DeviceService);
  private readonly toast = inject(ToastService);

  protected readonly sensorTypes = SENSOR_TYPES;
  protected readonly devices = signal<Device[]>([]);
  protected readonly rooms = signal<SubAccount[]>([]);
  protected readonly loaded = signal(false);
  protected readonly failed = signal(false);
  protected readonly editingId = signal<string | null>(null);
  protected draft = '';

  protected readonly groups = computed(() => groupByRoom(this.devices(), this.rooms()));

  constructor() {
    let pending = 2;
    const done = () => --pending === 0 && this.loaded.set(true);
    const fail = () => { this.failed.set(true); this.loaded.set(true); };
    this.deviceService.getMyDevices().subscribe({ next: d => { this.devices.set(d); done(); }, error: fail });
    inject(SubAccountService).getAll().subscribe({ next: r => { this.rooms.set(r); done(); }, error: fail });
  }

  private roomOf(d: Device): string {
    return this.groups().find(g => g.devices.some(x => x.id === d.id))?.id ?? '';
  }

  protected isSensor(d: Device): boolean {
    return d.type === 0 || d.type === 'Sensor';
  }

  protected startRename(d: Device): void {
    this.draft = d.name;
    this.editingId.set(d.id);
    setTimeout(() => document.querySelector<HTMLInputElement>('app-settings-devices form input')?.focus());
  }

  private patch(id: string, change: Partial<Device>): void {
    this.devices.update(list => list.map(d => (d.id === id ? { ...d, ...change } : d)));
  }

  protected saveName(d: Device): void {
    const name = this.draft.trim();
    if (!name) return;
    if (name === d.name) return this.editingId.set(null);
    this.deviceService.renameDevice(d.id, name).subscribe({
      next: () => { this.patch(d.id, { name }); this.editingId.set(null); },
      error: () => this.toast.show(`Couldn't rename ${d.name}. Check the name and try again.`, 'error'),
    });
  }

  protected setRoom(d: Device, e: Event): void {
    const select = e.target as HTMLSelectElement;
    const id = select.value;
    const before = this.roomOf(d);
    const req = id ? this.deviceService.assignDevice(d.id, id) : this.deviceService.unassignDevice(d.id);
    req.subscribe({
      next: () => this.patch(d.id, { subAccountId: id || undefined, room: undefined }),
      error: () => {
        select.value = before;
        this.toast.show(`Couldn't move ${d.name}. Try again.`, 'error');
      },
    });
  }

  protected setSensorType(d: Device, e: Event): void {
    const select = e.target as HTMLSelectElement;
    const type = select.value;
    this.deviceService.updateSensorType(d.id, type || null).subscribe({
      next: () => this.patch(d.id, { sensorType: type || undefined }),
      error: () => {
        select.value = d.sensorType ?? '';
        this.toast.show(`Couldn't change the sensor type of ${d.name}. Try again.`, 'error');
      },
    });
  }
}

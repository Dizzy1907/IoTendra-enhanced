import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Device, DeviceService } from '../services/device.service';
import { SubAccount, SubAccountService } from '../services/sub-account.service';
import { UI, ToastService } from '../ui';
import { ACTUATOR_KIND_OPTIONS, SENSOR_KIND_OPTIONS, boardValue, groupByRoom, removeWarning } from './device-groups';
import { HttpErrorResponse } from '@angular/common/http';

/** Settings > Devices: add and remove devices; rename, room and kind are edited in the row. */
@Component({
  selector: 'app-settings-devices',
  standalone: true,
  imports: [UI, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (loaded() && !failed()) {
      <div class="head">
        <p class="note">{{ rooms().length ? 'Add each device and say which room it is in.' : 'Add a room first (Rooms tab), then add devices.' }}</p>
        <button ui-button variant="primary" type="button" [disabled]="!rooms().length" (click)="startAdd()"><ui-icon name="plus" /> Add device</button>
      </div>
    }

    @if (added(); as a) {
      <div class="added" role="status">
        <ui-icon name="check" />
        <p><strong>{{ a.name }} was added.</strong> Put this in its board code. {{ board(a) }}</p>
        <button ui-button variant="ghost" type="button" (click)="added.set(null)">Dismiss</button>
      </div>
    }

    @if (!loaded()) {
      <p class="note" role="status">Loading devices...</p>
    } @else if (failed()) {
      <ui-status kind="alert">Devices could not be loaded. Refresh the page to try again.</ui-status>
    } @else if (devices().length === 0) {
      <ui-empty icon="home" message="No devices yet. Add one here. A new sensor that sends data also appears here." />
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
                    <button ui-button variant="ghost" icon-only type="button" [attr.aria-label]="'Remove ' + d.name" (click)="askRemove(d)">
                      <ui-icon name="trash" />
                    </button>
                    <span class="serial">{{ board(d) }}</span>
                  }
                </div>
                <div class="selects">
                  <ui-field label="Room">
                    <select (change)="setRoom(d, $event)">
                      <option value="" [selected]="!d.subAccountId">No room</option>
                      @for (r of rooms(); track r.id) {
                        <option [value]="r.id" [selected]="r.id === g.id">{{ r.name }}</option>
                      }
                    </select>
                  </ui-field>
                  <ui-field label="Kind">
                    <select (change)="setSensorType(d, $event)">
                      <option value="" [selected]="!d.sensorType">Not set</option>
                      @for (k of kindsFor(d); track k.value) {
                        <option [value]="k.value" [selected]="k.value === d.sensorType">{{ k.label }}</option>
                      }
                    </select>
                  </ui-field>
                </div>
              </li>
            }
          </ul>
        </section>
      }
    }

    <ui-sheet heading="Add device" [open]="adding()" (close)="adding.set(false)">
      <form class="addform" (ngSubmit)="add()">
        <ui-field label="Device name" [error]="addError()" hint="For example: Desk lamp">
          <input name="name" autocomplete="off" [(ngModel)]="form.name" />
        </ui-field>
        <ui-field label="Kind">
          <select name="kind" [(ngModel)]="form.kind">
            <optgroup label="Things you switch">
              @for (k of actuatorKinds; track k.value) { <option [value]="'Actuator:' + k.value">{{ k.label }}</option> }
            </optgroup>
            <optgroup label="Sensors">
              @for (k of sensorKinds; track k.value) { <option [value]="'Sensor:' + k.value">{{ k.label }} sensor</option> }
            </optgroup>
          </select>
        </ui-field>
        <ui-field label="Room">
          <select name="room" [(ngModel)]="form.roomId">
            @for (r of rooms(); track r.id) { <option [value]="r.id">{{ r.name }}</option> }
          </select>
        </ui-field>
        <div class="buttons">
          <button ui-button variant="primary" type="submit" [disabled]="saving()">Add device</button>
          <button ui-button variant="ghost" type="button" (click)="adding.set(false)">Cancel</button>
        </div>
      </form>
    </ui-sheet>

    <ui-dialog [open]="!!removing()" [title]="'Remove ' + (removing()?.device?.name ?? '') + '?'" confirmLabel="Remove device" [danger]="true"
      (confirm)="remove()" (cancel)="removing.set(null)">
      {{ removing()?.warning }}
    </ui-dialog>
  `,
  styles: `
    :host { display: block; }
    .note { color: var(--muted); margin: 0; }
    .head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 16px; }
    .added { display: flex; align-items: flex-start; gap: 10px; padding: 12px; margin-bottom: 16px; border: var(--border-w) solid var(--ok); border-radius: var(--radius-control); color: var(--ok-ink); background: var(--ok-tint); }
    .added p { margin: 0; flex: 1; overflow-wrap: anywhere; }
    .addform { display: flex; flex-direction: column; gap: 16px; }
    .buttons { display: flex; gap: 8px; }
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

  protected readonly actuatorKinds = ACTUATOR_KIND_OPTIONS;
  protected readonly sensorKinds = SENSOR_KIND_OPTIONS;
  protected readonly board = boardValue;
  protected readonly adding = signal(false);
  protected readonly saving = signal(false);
  protected readonly addError = signal('');
  protected readonly added = signal<Device | null>(null);
  protected readonly removing = signal<{ device: Device; warning: string } | null>(null);
  protected form = { name: '', kind: 'Actuator:Light', roomId: '' };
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

  protected kindsFor(d: Device) {
    return d.type === 'Sensor' ? this.sensorKinds : this.actuatorKinds;
  }

  protected startAdd(): void {
    this.form = { name: '', kind: 'Actuator:Light', roomId: this.rooms()[0]?.id ?? '' };
    this.addError.set('');
    this.added.set(null);
    this.adding.set(true);
  }

  protected add(): void {
    const name = this.form.name.trim();
    if (!name) return this.addError.set('Enter a device name.');
    const [type, kind] = this.form.kind.split(':') as ['Actuator' | 'Sensor', string];
    this.saving.set(true);
    this.deviceService.addDevice({ name, type, kind, roomId: this.form.roomId }).subscribe({
      next: device => {
        this.saving.set(false);
        this.adding.set(false);
        this.devices.update(list => [...list, device]);
        this.added.set(device);
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.addError.set(err.status === 409 && err.error?.message ? err.error.message : "Couldn't add the device. Try again.");
      },
    });
  }

  protected askRemove(d: Device): void {
    this.deviceService.getUsage(d.id).subscribe({
      next: usage => this.removing.set({ device: d, warning: removeWarning(d.name, usage) }),
      error: () => this.toast.show(`Couldn't check where ${d.name} is used. Try again.`, 'error'),
    });
  }

  protected remove(): void {
    const target = this.removing()?.device;
    if (!target) return;
    this.removing.set(null);
    this.deviceService.removeDevice(target.id).subscribe({
      next: () => {
        this.devices.update(list => list.filter(d => d.id !== target.id));
        if (this.added()?.id === target.id) this.added.set(null);
        this.toast.show(`${target.name} removed`);
      },
      error: () => this.toast.show(`Couldn't remove ${target.name}. Try again.`, 'error'),
    });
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
      error: () => this.toast.show(`Couldn't rename ${d.name}. Each device needs its own name.`, 'error'),
    });
  }

  protected setRoom(d: Device, e: Event): void {
    const select = e.target as HTMLSelectElement;
    const id = select.value;
    const before = d.subAccountId ?? '';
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
        this.toast.show(`Couldn't change the kind of ${d.name}. Try again.`, 'error');
      },
    });
  }
}

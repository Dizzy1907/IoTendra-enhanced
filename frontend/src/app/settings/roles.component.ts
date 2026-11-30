import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Device, Role, RoleService, Room } from '../services/role.service';
import { UI, ToastService } from '../ui';

type Perms = NonNullable<Role['permissions']>;
const PERM_LABELS: [keyof Perms, string][] = [
  ['canManageUsers', 'Manage users'],
  ['canManageRoles', 'Manage roles'],
  ['canManageDevices', 'Manage devices'],
  ['canManageRules', 'Manage rules'],
  ['canManageScenes', 'Manage scenes'],
  ['canManageSystem', 'Manage system settings'],
];
const NO_PERMS: Perms = { canManageUsers: false, canManageRoles: false, canManageDevices: false, canManageRules: false, canManageScenes: false, canManageSystem: false };

/** Roles tab: system roles are read-only; custom roles can be created, edited and deleted. */
@Component({
  selector: 'app-settings-roles',
  standalone: true,
  imports: [UI, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="head">
      <p class="note">System roles are built in and can't be changed. Custom roles choose which rooms and devices a person can use.</p>
      <button ui-button variant="primary" type="button" (click)="startCreate()"><ui-icon name="plus" /> Add role</button>
    </div>

    @if (!loaded()) {
      <p class="note" role="status">Loading roles...</p>
    } @else if (failed()) {
      <div class="notice bad" role="alert"><ui-icon name="alert" /><p>Roles could not be loaded. Refresh the page to try again.</p></div>
    } @else {
      <ul class="list">
        @for (r of roles(); track r.id) {
          <li class="row">
            <div class="text">
              <span class="title">{{ r.name }}</span>
              <span class="meta">{{ r.description || 'No description' }}</span>
            </div>
            <span class="meta count">{{ r.userCount === 1 ? '1 user' : (r.userCount ?? 0) + ' users' }}</span>
            @if (r.isSystemRole) { <ui-status kind="info">System</ui-status> }
            <button ui-button variant="secondary" type="button" (click)="open(r)">{{ r.isSystemRole ? 'View' : 'Edit' }}<span class="sr"> {{ r.name }}</span></button>
          </li>
        }
      </ul>
    }

    <ui-sheet [open]="mode() !== null" [heading]="heading()" (close)="close()">
      <form class="form" (ngSubmit)="save()">
        @if (readOnly()) { <div class="notice"><ui-icon name="info" /><p>This is a system role. It can be viewed but not changed.</p></div> }

        @if (mode() === 'create') {
          <ui-field label="Copy permissions from" [error]="errors().base">
            <select name="base" [ngModel]="baseId" (ngModelChange)="pickBase($event)">
              <option value="">Choose a role</option>
              @for (r of roles(); track r.id) { <option [value]="r.id">{{ r.name }}</option> }
            </select>
          </ui-field>
        }
        <ui-field label="Name" [error]="errors().name"><input name="n" [(ngModel)]="form.name" [readOnly]="readOnly()" /></ui-field>
        <ui-field label="Description"><input name="d" [(ngModel)]="form.description" [readOnly]="readOnly()" /></ui-field>

        <fieldset>
          <legend>What this role can do</legend>
          <ul class="perms">
            @for (p of permLabels; track p[0]) {
              <li><ui-icon [name]="form.permissions[p[0]] ? 'check' : 'close'" /> {{ p[1] }}: {{ form.permissions[p[0]] ? 'allowed' : 'not allowed' }}</li>
            }
          </ul>
        </fieldset>

        <fieldset>
          <legend>Rooms</legend>
          @for (room of rooms(); track room.id) {
            <label class="check"><input type="checkbox" [disabled]="readOnly()" [checked]="form.allowedRooms.includes(room.id)" (change)="toggle('allowedRooms', room.id)" /> {{ room.name }}</label>
          } @empty { <p class="note">No rooms yet.</p> }
        </fieldset>

        <fieldset>
          <legend>Devices</legend>
          @for (d of devices(); track d.id) {
            <label class="check"><input type="checkbox" [disabled]="readOnly()" [checked]="form.allowedDevices.includes(d.id)" (change)="toggle('allowedDevices', d.id)" /> {{ d.name }} <span class="meta">{{ d.room }}</span></label>
          } @empty { <p class="note">No devices yet.</p> }
        </fieldset>

        <div class="buttons">
          @if (!readOnly()) {
            <button ui-button variant="primary" type="submit" [disabled]="busy()">{{ mode() === 'create' ? 'Add role' : 'Save changes' }}</button>
          }
          <button ui-button variant="ghost" type="button" (click)="close()">{{ readOnly() ? 'Close' : 'Cancel' }}</button>
          @if (mode() === 'edit' && !readOnly()) {
            <button ui-button variant="danger" type="button" class="del" (click)="askDelete()">Delete role</button>
          }
        </div>
      </form>
    </ui-sheet>

    <ui-dialog [open]="confirmDelete()" [title]="'Delete ' + form.name + '?'" confirmLabel="Delete role" [danger]="true" (confirm)="remove()" (cancel)="confirmDelete.set(false)">
      The {{ form.name }} role is removed for good. This can't be undone.
    </ui-dialog>
  `,
  styles: `
    :host { display: block; }
    .head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin: 16px 0; }
    .note { color: var(--muted); margin: 0; }
    .list { list-style: none; margin: 0; padding: 0; border-top: var(--border-w) solid var(--line); }
    .row { display: flex; align-items: center; gap: 16px; padding: 12px 0; border-bottom: var(--border-w) solid var(--line); flex-wrap: wrap; }
    .text { display: flex; flex-direction: column; min-width: 0; flex: 1 1 200px; }
    .title { font-weight: var(--weight-semibold); }
    .meta { color: var(--muted); font-size: var(--text-sm); }
    .notice { display: flex; align-items: flex-start; gap: 10px; padding: 12px; margin-bottom: 12px; border: var(--border-w) solid var(--line); border-radius: var(--radius-control); background: var(--surface-2); color: var(--ink); }
    .notice p { margin: 0; flex: 1; }
    .notice.bad { border-color: var(--alert); background: var(--alert-tint); color: var(--alert-ink); }
    .count { width: 64px; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    .form { display: flex; flex-direction: column; gap: 16px; padding: 4px 0; }
    fieldset { border: 0; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
    legend { font-weight: var(--weight-medium); margin-bottom: 8px; padding: 0; }
    .perms { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
    .perms li { display: flex; align-items: center; gap: 8px; }
    .check { display: flex; align-items: center; gap: 8px; min-height: 32px; }
    .check input { accent-color: var(--focus); width: 18px; height: 18px; }
    .buttons { display: flex; flex-wrap: wrap; gap: 8px; }
    .del { margin-left: auto; }
  `,
})
export class SettingsRolesComponent {
  private readonly api = inject(RoleService);
  private readonly toast = inject(ToastService);

  protected readonly permLabels = PERM_LABELS;
  protected readonly roles = signal<Role[]>([]);
  protected readonly rooms = signal<Room[]>([]);
  protected readonly devices = signal<Device[]>([]);
  protected readonly loaded = signal(false);
  protected readonly failed = signal(false);
  protected readonly mode = signal<'create' | 'edit' | null>(null);
  protected readonly current = signal<Role | null>(null);
  protected readonly confirmDelete = signal(false);
  protected readonly busy = signal(false);
  protected readonly errors = signal<{ name?: string; base?: string }>({});
  protected readonly readOnly = computed(() => this.mode() === 'edit' && !!this.current()?.isSystemRole);
  protected readonly heading = computed(() => (this.mode() === 'create' ? 'Add role' : `${this.current()?.name ?? ''} role`));
  protected baseId = '';
  protected form = { name: '', description: '', isActive: true, permissions: { ...NO_PERMS } as Perms, allowedRooms: [] as string[], allowedDevices: [] as string[] };

  constructor() {
    this.load();
    this.api.getAvailableRooms().subscribe({ next: r => this.rooms.set(r), error: () => {} });
    this.api.getAvailableDevices().subscribe({ next: d => this.devices.set(d), error: () => {} });
  }

  private load(): void {
    this.api.getRoles().subscribe({
      next: r => { this.roles.set(r); this.loaded.set(true); },
      error: () => { this.failed.set(true); this.loaded.set(true); },
    });
  }

  private fill(r: Role): void {
    this.form = {
      name: r.name, description: r.description ?? '', isActive: r.isActive,
      permissions: { ...NO_PERMS, ...r.permissions },
      allowedRooms: [...(r.allowedRooms ?? [])], allowedDevices: [...(r.allowedDevices ?? [])],
    };
  }

  protected open(r: Role): void {
    this.current.set(r);
    this.errors.set({});
    this.fill(r);
    this.mode.set('edit');
    // Details (rooms, devices) come from the single-role endpoint.
    this.api.getRoleById(r.id).subscribe({ next: d => { if (this.current()?.id === r.id) this.fill(d); }, error: () => {} });
  }

  protected startCreate(): void {
    this.current.set(null);
    this.baseId = '';
    this.errors.set({});
    this.fill({ id: '', name: '', description: '', isActive: true });
    this.mode.set('create');
  }

  protected pickBase(id: string): void {
    this.baseId = id;
    if (!id) return;
    this.api.getRoleById(id).subscribe({ next: d => (this.form.permissions = { ...NO_PERMS, ...d.permissions }), error: () => {} });
  }

  protected close(): void { this.mode.set(null); }

  protected toggle(key: 'allowedRooms' | 'allowedDevices', id: string): void {
    const l = this.form[key];
    this.form[key] = l.includes(id) ? l.filter(x => x !== id) : [...l, id];
  }

  protected save(): void {
    const name = this.form.name.trim();
    const errors = {
      name: name ? undefined : 'Enter a role name.',
      base: this.mode() === 'create' && !this.baseId ? 'Choose a role to copy permissions from.' : undefined,
    };
    this.errors.set(errors);
    if (errors.name || errors.base || this.readOnly()) return;
    this.busy.set(true);
    const body = { ...this.form, name };
    const call = this.mode() === 'create' ? this.api.createRole(body) : this.api.updateRole(this.current()!.id, body);
    call.subscribe({
      next: () => { this.busy.set(false); this.close(); this.load(); this.toast.show(this.mode() === 'create' ? `${name} role added` : `${name} role saved`); },
      error: err => { this.busy.set(false); this.toast.show(err.error?.message ?? "Couldn't save the role. Try again.", 'error'); },
    });
  }

  protected askDelete(): void {
    const r = this.current();
    if (r && (r.userCount ?? 0) > 0) {
      this.toast.show(`${r.name} can't be deleted while ${r.userCount} user(s) have it. Change their role first.`, 'error');
      return;
    }
    this.confirmDelete.set(true);
  }

  protected remove(): void {
    const r = this.current();
    if (!r) return;
    this.confirmDelete.set(false);
    this.api.deleteRole(r.id).subscribe({
      next: () => { this.close(); this.load(); this.toast.show(`${r.name} role deleted`); },
      error: err => this.toast.show(err.error?.message ?? `Couldn't delete ${r.name}. Try again.`, 'error'),
    });
  }
}

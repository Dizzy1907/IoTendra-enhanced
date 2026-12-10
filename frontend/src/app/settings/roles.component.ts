import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Role, RoleService } from '../services/role.service';
import { UI, ToastService, SegmentOption } from '../ui';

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
// What each kind of role can do (the server decides the same way).
const ADULT_PERMS: Perms = { ...NO_PERMS, canManageUsers: true, canManageDevices: true, canManageRules: true, canManageScenes: true };
const WORKS_LIKE: SegmentOption[] = [{ value: 'Adult', label: 'Adult' }, { value: 'Child', label: 'Child' }];

/** Roles tab: the three built-in roles are read-only; an admin can add roles that work like Adult or Child, and rename, change or delete them. */
@Component({
  selector: 'app-settings-roles',
  standalone: true,
  imports: [UI, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="head">
      <p class="note">An adult-type role can use the whole home. A child-type role only gets the rooms you choose on the Users tab.</p>
      <button ui-button variant="primary" type="button" (click)="openNew()"><ui-icon name="plus" /> Add role</button>
    </div>

    @if (!loaded()) {
      <div class="skeleton" role="status" aria-label="Loading roles"><span class="bone"></span><span class="bone"></span><span class="bone"></span></div>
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

        <ui-field label="Name"><input name="n" [(ngModel)]="form.name" [readOnly]="readOnly()" maxlength="50" /></ui-field>
        <ui-field label="Description"><input name="d" [(ngModel)]="form.description" [readOnly]="readOnly()" /></ui-field>

        @if (!readOnly()) {
          <ui-field label="Works like" hint="Adult: the whole home. Child: only the rooms chosen for each person. People with a changed role must sign in again.">
            <ui-segmented label="Works like" [options]="worksLike" [value]="form.category" (valueChange)="form.category = $event" />
          </ui-field>
        }

        <fieldset>
          <legend>What this role can do</legend>
          <ul class="perms">
            @for (p of permLabels; track p[0]) {
              <li><ui-icon [name]="perms()[p[0]] ? 'check' : 'close'" /> {{ p[1] }}: {{ perms()[p[0]] ? 'allowed' : 'not allowed' }}</li>
            }
          </ul>
        </fieldset>

        <div class="buttons">
          @if (!readOnly()) {
            <button ui-button variant="primary" type="submit" [disabled]="busy()">{{ mode() === 'new' ? 'Add role' : 'Save changes' }}</button>
          }
          <button ui-button variant="ghost" type="button" (click)="close()">{{ readOnly() ? 'Close' : 'Cancel' }}</button>
          @if (!readOnly() && mode() === 'edit') {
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
    .buttons { display: flex; flex-wrap: wrap; gap: 8px; }
    .del { margin-left: auto; }
  `,
})
export class SettingsRolesComponent {
  private readonly api = inject(RoleService);
  private readonly toast = inject(ToastService);

  protected readonly permLabels = PERM_LABELS;
  protected readonly roles = signal<Role[]>([]);
  protected readonly loaded = signal(false);
  protected readonly failed = signal(false);
  protected readonly mode = signal<'edit' | 'new' | null>(null);
  protected readonly worksLike = WORKS_LIKE;
  protected readonly current = signal<Role | null>(null);
  protected readonly confirmDelete = signal(false);
  protected readonly busy = signal(false);
  protected readonly readOnly = computed(() => !!this.current()?.isSystemRole);
  protected readonly heading = computed(() => this.mode() === 'new' ? 'New role' : `${this.current()?.name ?? ''} role`);
  protected form = { name: '', description: '', isActive: true, category: 'Adult', permissions: { ...NO_PERMS } as Perms, allowedRooms: [] as string[], allowedDevices: [] as string[] };

  constructor() {
    this.load();
  }

  private load(): void {
    this.api.getRoles().subscribe({
      next: r => { this.roles.set(r); this.loaded.set(true); },
      error: () => { this.failed.set(true); this.loaded.set(true); },
    });
  }

  private fill(r: Role): void {
    this.form = {
      name: r.name, description: r.description ?? '', isActive: r.isActive, category: r.category ?? 'Adult',
      permissions: { ...NO_PERMS, ...r.permissions },
      allowedRooms: [...(r.allowedRooms ?? [])], allowedDevices: [...(r.allowedDevices ?? [])],
    };
  }

  protected openNew(): void {
    this.current.set(null);
    this.form = { name: '', description: '', isActive: true, category: 'Adult', permissions: { ...NO_PERMS }, allowedRooms: [], allowedDevices: [] };
    this.mode.set('new');
  }

  protected open(r: Role): void {
    this.current.set(r);
    this.fill(r);
    this.mode.set('edit');
    // The stored role comes from the single-role endpoint.
    this.api.getRoleById(r.id).subscribe({ next: d => { if (this.current()?.id === r.id) this.fill(d); }, error: () => {} });
  }

  protected close(): void { this.mode.set(null); }

  // Built-in roles show what the server sent; the others follow "Works like" while it is changed.
  protected perms(): Perms {
    return this.readOnly() ? this.form.permissions : this.form.category === 'Child' ? NO_PERMS : ADULT_PERMS;
  }

  protected save(): void {
    const name = this.form.name.trim();
    if (this.readOnly()) return;
    if (!name) { this.toast.show('Give the role a name.', 'error'); return; }
    this.busy.set(true);
    const isNew = this.mode() === 'new';
    const call = isNew
      ? this.api.createRole({ name, description: this.form.description, category: this.form.category })
      : this.api.updateRole(this.current()!.id, { ...this.form, name });
    call.subscribe({
      next: () => { this.busy.set(false); this.close(); this.load(); this.toast.show(`${name} role ${isNew ? 'added' : 'saved'}`); },
      error: err => { this.busy.set(false); this.toast.show(err.error?.message ?? "Couldn't save the role. Try again.", 'error'); },
    });
  }

  protected askDelete(): void {
    const r = this.current();
    if (r && (r.userCount ?? 0) > 0) {
      this.toast.show(`${r.name} can't be deleted while ${r.userCount === 1 ? '1 user has' : r.userCount + ' users have'} it. Change their role first.`, 'error');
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

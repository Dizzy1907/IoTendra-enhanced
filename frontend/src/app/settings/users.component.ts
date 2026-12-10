import { ChangeDetectionStrategy, ChangeDetectorRef, Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../environments/environment';
import { Room, Role, RoleService } from '../services/role.service';
import { AuthService } from '../services/auth.service';
import { UI, ToastService, recall, remember } from '../ui';
import { SettingsRolesComponent } from './roles.component';

interface UserRow { id: string; userName: string; email: string; role: string; status: string; roleId: string; }

/** Settings > Users and roles. Users tab: list, add, change role, delete. Roles tab: see roles.component. */
@Component({
  selector: 'app-settings-users',
  standalone: true,
  imports: [UI, FormsModule, SettingsRolesComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-segmented label="Show" [options]="tabs" [value]="tab()" (valueChange)="chooseTab($event)" />

    @if (tab() === 'roles') {
      <app-settings-roles />
    } @else {
      <div class="head">
        <p class="note">Change a person's role or remove them. You can't change your own account or the built-in admin.</p>
        <button ui-button variant="primary" type="button" (click)="startAdd()"><ui-icon name="plus" /> Add user</button>
      </div>

      @if (created(); as c) {
        <div class="notice" role="status">
          <ui-icon name="check" />
          <p><strong>{{ c.name }} was added.</strong> Ask them to open the sign-in page, choose Activate, and enter {{ c.email }}. They get an activation code by email and then set their own password.</p>
          <button ui-button variant="ghost" type="button" (click)="created.set(null)">Dismiss</button>
        </div>
      }

      @if (!loaded()) {
        <div class="skeleton" role="status" aria-label="Loading users"><span class="bone"></span><span class="bone"></span><span class="bone"></span></div>
      } @else if (failed()) {
        <div class="notice bad" role="alert"><ui-icon name="alert" /><p>Users could not be loaded. Refresh the page to try again.</p></div>
      } @else {
        <ul class="list">
          @for (u of users(); track u.id) {
            <li class="row">
              <div class="text">
                <span class="title">{{ u.userName }}</span>
                <span class="meta">{{ u.email }}</span>
              </div>
              <span class="role">{{ u.role }}</span>
              <ui-status [kind]="u.status === 'Active' ? 'ok' : 'info'">
                {{ u.status === 'Pending' ? 'Not activated yet' : u.status }}
              </ui-status>
              @if (canEdit(u)) {
                <div class="actions">
                  <button ui-button variant="ghost" icon-only type="button" [attr.aria-label]="'Change role for ' + u.userName" (click)="startEdit(u)"><ui-icon name="edit" /></button>
                  <button ui-button variant="ghost" icon-only type="button" [attr.aria-label]="'Delete ' + u.userName" (click)="deleting.set(u)"><ui-icon name="trash" /></button>
                </div>
              } @else {
                <div class="actions"></div>
              }
            </li>
          }
        </ul>
      }
    }

    <ui-sheet [open]="sheet() !== null" [heading]="sheet() === 'add' ? 'Add user' : 'Change role for ' + (editing()?.userName ?? '')" (close)="closeSheet()">
      <form class="form" (ngSubmit)="sheet() === 'add' ? create() : saveEdit()">
        @if (sheet() === 'add') {
          <ui-field label="Username" [error]="errors().userName"><input name="un" [(ngModel)]="form.userName" autocomplete="off" /></ui-field>
          <ui-field label="Email address" [error]="errors().email" hint="The activation code is sent here."><input name="em" type="email" [(ngModel)]="form.email" autocomplete="off" /></ui-field>
        }
        <ui-field label="Role" [error]="errors().role" [hint]="isAdminRole() ? 'An admin can change everything, including other accounts.' : ''">
          <select name="role" [ngModel]="form.roleId" (ngModelChange)="setRole($event)">
            @for (r of roles(); track r.id) { <option [value]="r.id">{{ r.name }}</option> }
          </select>
        </ui-field>
        @if (isChild()) {
          <fieldset>
            <legend>Rooms this child can use</legend>
            @for (room of rooms(); track room.id) {
              <label class="check"><input type="checkbox" [checked]="form.rooms.includes(room.id)" (change)="toggleRoom(room.id)" /> {{ room.name }}</label>
            } @empty { <p class="note">No rooms yet.</p> }
          </fieldset>
        }
        <div class="buttons">
          <button ui-button variant="primary" type="submit" [disabled]="busy()">{{ sheet() === 'add' ? 'Add user' : 'Save changes' }}</button>
          <button ui-button variant="ghost" type="button" (click)="closeSheet()">Cancel</button>
        </div>
      </form>
    </ui-sheet>

    <ui-dialog [open]="!!deleting()" [title]="'Delete ' + (deleting()?.userName ?? '') + '?'" confirmLabel="Delete user" [danger]="true"
      (confirm)="remove()" (cancel)="deleting.set(null)">
      {{ deleting()?.userName }} will lose access to the home straight away, and their account is removed for good. This can't be undone.
    </ui-dialog>
  `,
  styles: `
    :host { display: block; }
    .head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin: 16px 0; }
    .note { color: var(--muted); margin: 0; }
    .notice { display: flex; align-items: flex-start; gap: 10px; padding: 12px; margin-bottom: 12px; border: var(--border-w) solid var(--ok); border-radius: var(--radius-control); color: var(--ok-ink); background: var(--ok-tint); }
    .notice.bad { border-color: var(--alert); background: var(--alert-tint); color: var(--alert-ink); }
    .notice p { margin: 0; flex: 1; }
    .list { list-style: none; margin: 0; padding: 0; border-top: var(--border-w) solid var(--line); }
    .row { display: flex; align-items: center; gap: 16px; padding: 12px 0; border-bottom: var(--border-w) solid var(--line); flex-wrap: wrap; }
    .text { display: flex; flex-direction: column; min-width: 0; flex: 1 1 180px; }
    .title { font-weight: var(--weight-semibold); overflow-wrap: anywhere; }
    .meta { color: var(--muted); font-size: var(--text-sm); overflow-wrap: anywhere; }
    .role { width: 64px; }
    .actions { display: flex; gap: 4px; width: 88px; justify-content: flex-end; }
    .form { display: flex; flex-direction: column; gap: 16px; padding: 4px 0; }
    fieldset { border: 0; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
    legend { font-weight: var(--weight-medium); margin-bottom: 8px; padding: 0; }
    .check { display: flex; align-items: center; gap: 8px; min-height: 32px; }
    .check input { accent-color: var(--focus); width: 18px; height: 18px; }
    .buttons { display: flex; gap: 8px; }
  `,
})
export class SettingsUsersComponent {
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly view = inject(ChangeDetectorRef);
  private readonly roleApi = inject(RoleService);
  private readonly api = `${environment.apiUrl || 'http://localhost:5083/api'}`;

  protected readonly tabs = [{ value: 'users', label: 'Users' }, { value: 'roles', label: 'Roles' }];
  protected readonly tab = signal(recall<string>('users.tab', 'users'));

  protected chooseTab(value: string): void {
    this.tab.set(value);
    remember('users.tab', value);
  }
  protected readonly users = signal<UserRow[]>([]);
  protected readonly roles = signal<Role[]>([]);
  protected readonly rooms = signal<Room[]>([]);
  protected readonly loaded = signal(false);
  protected readonly failed = signal(false);
  protected readonly sheet = signal<'add' | 'edit' | null>(null);
  protected readonly editing = signal<UserRow | null>(null);
  protected readonly deleting = signal<UserRow | null>(null);
  protected readonly created = signal<{ name: string; email: string } | null>(null);
  protected readonly errors = signal<{ userName?: string; email?: string; role?: string }>({});
  protected readonly busy = signal(false);
  protected form = { userName: '', email: '', roleId: '', rooms: [] as string[] };
  private readonly formRoleId = signal('');
  protected readonly isChild = computed(() => this.roles().find(r => r.id === this.formRoleId())?.category === 'Child');
  protected readonly isAdminRole = computed(() => this.roles().find(r => r.id === this.formRoleId())?.category === 'Admin');
  private readonly me = inject(AuthService).currentUser?.id;

  protected canEdit(u: UserRow): boolean {
    return u.id !== this.me && u.userName !== 'admin';
  }

  constructor() {
    this.loadUsers();
    this.http.get<Role[]>(`${this.api}/Role?assignableOnly=true`).subscribe({
      next: r => this.roles.set(r),
      error: () => this.toast.show("Roles couldn't be loaded, so you can't add or change users yet. Refresh to try again.", 'error'),
    });
    this.roleApi.getAvailableRooms().subscribe({ next: r => this.rooms.set(r), error: () => this.toast.show("Rooms couldn't be loaded, so room access can't be set. Refresh to try again.", 'error') });
  }

  private loadUsers(): void {
    this.http.get<UserRow[]>(`${this.api}/Security/users`).subscribe({
      next: u => { this.users.set(u); this.loaded.set(true); },
      error: () => { this.failed.set(true); this.loaded.set(true); },
    });
  }

  /** Keeps the signal behind isChild() in step with the select. */
  protected setRole(id: string): void { this.form.roleId = id; this.formRoleId.set(id); }

  protected startAdd(): void {
    this.form = { userName: '', email: '', roleId: '', rooms: [] };
    // Never start on Admin: that should be a deliberate choice.
    this.setRole(this.roles().find(r => r.category !== 'Admin')?.id ?? '');
    this.errors.set({});
    this.sheet.set('add');
  }

  protected startEdit(u: UserRow): void {
    this.editing.set(u);
    this.roomsTouched = false;
    this.form = { userName: u.userName, email: u.email, roleId: u.roleId, rooms: [] };
    this.setRole(u.roleId);
    this.errors.set({});
    this.sheet.set('edit');
    this.http.get<any>(`${this.api}/Security/user/${u.id}`).subscribe({
      next: d => {
        let ids: string[] = d.allowedRoomIds ?? [];
        if (!ids.length && d.preferences) { try { ids = JSON.parse(d.preferences).allowedRoomIds ?? []; } catch { /* ignore bad preferences */ } }
        if (this.editing()?.id === u.id && !this.roomsTouched) {
          this.form.rooms = [...ids];
          this.view.markForCheck(); // `form` is not a signal
        }
      },
      error: () => {},
    });
  }

  protected closeSheet(): void { this.sheet.set(null); }

  private roomsTouched = false;

  protected toggleRoom(id: string): void {
    this.roomsTouched = true;
    this.form.rooms = this.form.rooms.includes(id) ? this.form.rooms.filter(x => x !== id) : [...this.form.rooms, id];
  }

  protected create(): void {
    const f = this.form;
    const errors = {
      userName: f.userName.trim() ? undefined : 'Enter a username.',
      email: /^\S+@\S+\.\S+$/.test(f.email.trim()) ? undefined : 'Enter a full email address, like name@example.com.',
      role: f.roleId ? undefined : 'Choose a role.',
    };
    this.errors.set(errors);
    if (errors.userName || errors.email || errors.role) return;
    this.busy.set(true);
    const name = f.userName.trim(), email = f.email.trim();
    const preferences = this.isChild() ? JSON.stringify({ allowedRoomIds: f.rooms }) : undefined;
    this.http.post(`${this.api}/Security/user`, { userName: name, email, roleId: f.roleId, preferences }).subscribe({
      next: () => { this.busy.set(false); this.closeSheet(); this.created.set({ name, email }); this.loadUsers(); },
      error: err => {
        this.busy.set(false);
        const msg = err.error?.message ?? '';
        if (/username/i.test(msg)) this.errors.set({ userName: 'This username is taken. Choose another.' });
        else if (/email/i.test(msg)) this.errors.set({ email: 'This email already has an account.' });
        else this.toast.show("Couldn't add the user. Try again.", 'error');
      },
    });
  }

  protected saveEdit(): void {
    const u = this.editing();
    if (!u) return;
    const payload: { roleId: string; allowedRoomIds?: string[] } = { roleId: this.form.roleId };
    if (this.isChild()) payload.allowedRoomIds = this.form.rooms;
    this.busy.set(true);
    this.http.put(`${this.api}/Security/user/${u.id}`, payload).subscribe({
      next: () => { this.busy.set(false); this.closeSheet(); this.toast.show(`${u.userName} updated`); this.loadUsers(); },
      error: err => { this.busy.set(false); this.toast.show(err.error?.message ?? `Couldn't update ${u.userName}. Try again.`, 'error'); },
    });
  }

  protected remove(): void {
    const u = this.deleting();
    if (!u) return;
    this.deleting.set(null);
    this.http.delete(`${this.api}/Security/user/${u.id}`).subscribe({
      next: () => { this.users.update(l => l.filter(x => x.id !== u.id)); this.toast.show(`${u.userName} deleted`); },
      error: err => this.toast.show(err.error?.message ?? `Couldn't delete ${u.userName}. Try again.`, 'error'),
    });
  }
}

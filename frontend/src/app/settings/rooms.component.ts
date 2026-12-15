import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { DeviceService } from '../services/device.service';
import { SubAccount, SubAccountService } from '../services/sub-account.service';
import { roleSegment } from '../shell/nav-items';
import { UI, ToastService } from '../ui';
import { groupByRoom } from './device-groups';

/** Settings > Rooms: list with device counts; add, rename, delete. Positions are edited on the home plan. */
@Component({
  selector: 'app-settings-rooms',
  standalone: true,
  imports: [UI, FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="head">
      <a ui-button variant="secondary" [routerLink]="['/', role, 'home']" [queryParams]="{ edit: 1 }">Edit on plan</a>
      <button ui-button variant="primary" type="button" (click)="startAdd()"><ui-icon name="plus" /> Add room</button>
    </div>

    @if (adding()) {
      <form class="form" (ngSubmit)="add()">
        <ui-field label="Room name" [error]="formError()">
          <input name="new" [(ngModel)]="draft" (keydown.escape)="adding.set(false)" />
        </ui-field>
        <button ui-button variant="primary" type="submit">Add room</button>
        <button ui-button variant="ghost" type="button" (click)="adding.set(false)">Cancel</button>
      </form>
    }

    @if (!loaded()) {
      <div class="skeleton" role="status" aria-label="Loading rooms"><span class="bone"></span><span class="bone"></span><span class="bone"></span></div>
    } @else if (failed()) {
      <ui-status kind="alert">Rooms could not be loaded. Refresh the page to try again.</ui-status>
    } @else if (rooms().length === 0) {
      <ui-empty icon="home" message="No rooms yet. Rooms group devices and appear on the home plan." actionLabel="Add a room" (action)="startAdd()" />
    } @else {
      <ul class="list">
        @for (r of rooms(); track r.id) {
          <li class="row">
            @if (editingId() === r.id) {
              <form class="form inline" (ngSubmit)="rename(r)">
                <ui-field label="Room name" [error]="formError()">
                  <input name="n" [(ngModel)]="draft" (keydown.escape)="editingId.set(null)" />
                </ui-field>
                <button ui-button variant="primary" type="submit">Save name</button>
                <button ui-button variant="ghost" type="button" (click)="editingId.set(null)">Cancel</button>
              </form>
            } @else {
              <div class="text">
                <span class="title">{{ r.name }}</span>
                <span class="meta">{{ countText(r.id) }}</span>
              </div>
              <div class="actions">
                <button ui-button variant="ghost" icon-only type="button" [attr.aria-label]="'Rename ' + r.name" (click)="startRename(r)"><ui-icon name="edit" /></button>
                <button ui-button variant="ghost" icon-only type="button" [attr.aria-label]="'Delete ' + r.name" (click)="deleting.set(r)"><ui-icon name="trash" /></button>
              </div>
            }
          </li>
        }
      </ul>
    }

    <ui-dialog [open]="!!deleting()" [title]="'Delete ' + (deleting()?.name ?? '') + '?'" confirmLabel="Delete room" [danger]="true"
      (confirm)="remove()" (cancel)="deleting.set(null)">
      Devices in this room become unassigned. The devices themselves are kept.
    </ui-dialog>
  `,
  styles: `
    :host { display: block; }
    .head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; margin-bottom: 16px; }
    .note { color: var(--muted); }
    .list { list-style: none; margin: 0; padding: 0; border-top: var(--border-w) solid var(--line); }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 0; border-bottom: var(--border-w) solid var(--line); }
    .text { display: flex; flex-direction: column; min-width: 0; }
    .title { font-weight: var(--weight-semibold); overflow-wrap: anywhere; }
    .meta { color: var(--muted); font-size: var(--text-sm); }
    .actions { display: flex; gap: 4px; }
    .form { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 8px; margin-bottom: 16px; }
    .form ui-field { flex: 1 1 220px; }
    .form.inline { margin: 0; width: 100%; }
  `,
})
export class SettingsRoomsComponent {
  private readonly api = inject(SubAccountService);
  private readonly toast = inject(ToastService);
  private readonly devices = inject(DeviceService);
  protected readonly role = roleSegment(inject(AuthService).currentUser?.role ?? 'Admin');

  protected readonly rooms = signal<SubAccount[]>([]);
  private readonly counts = signal<Record<string, number>>({});
  protected readonly loaded = signal(false);
  protected readonly failed = signal(false);
  protected readonly adding = signal(false);
  protected readonly editingId = signal<string | null>(null);
  protected readonly deleting = signal<SubAccount | null>(null);
  protected readonly formError = signal('');
  protected draft = '';

  constructor() {
    this.api.getAll().subscribe({
      next: r => {
        this.rooms.set(r);
        this.loaded.set(true);
        // Counts are optional detail: a failed device load just shows 0 devices.
        this.devices.getMyDevices().subscribe({
          next: ds => this.counts.set(Object.fromEntries(groupByRoom(ds, r).map(g => [g.id, g.devices.length]))),
          error: () => {},
        });
      },
      error: () => { this.failed.set(true); this.loaded.set(true); },
    });
  }

  protected countText(id: string): string {
    const n = this.counts()[id] ?? 0;
    return n === 1 ? '1 device' : `${n} devices`;
  }

  protected startAdd(): void {
    this.draft = '';
    this.formError.set('');
    this.editingId.set(null);
    this.adding.set(true);
    this.focusInput();
  }

  protected startRename(r: SubAccount): void {
    this.draft = r.name;
    this.formError.set('');
    this.adding.set(false);
    this.editingId.set(r.id);
    this.focusInput();
  }

  private focusInput(): void {
    setTimeout(() => document.querySelector<HTMLInputElement>('app-settings-rooms form input')?.focus());
  }

  private invalid(exceptId?: string): boolean {
    const name = this.draft.trim();
    const msg = !name ? 'Enter a room name.' :
      this.rooms().some(r => r.id !== exceptId && r.name.trim().toLowerCase() === name.toLowerCase()) ? 'A room with this name already exists. Use a different name.' : '';
    this.formError.set(msg);
    return !!msg;
  }

  protected add(): void {
    if (this.invalid()) return;
    this.api.create({ name: this.draft.trim() }).subscribe({
      next: room => { this.rooms.update(l => [...l, room]); this.adding.set(false); this.toast.show('Room added'); },
      error: err => this.toast.show(err.error?.message ?? "Couldn't add the room. Try again.", 'error'),
    });
  }

  protected rename(r: SubAccount): void {
    if (this.invalid(r.id)) return;
    const name = this.draft.trim();
    // Description is sent back unchanged so renaming never clears it.
    this.api.update(r.id, { name, description: r.description }).subscribe({
      next: () => { this.rooms.update(l => l.map(x => (x.id === r.id ? { ...x, name } : x))); this.editingId.set(null); },
      error: err => this.toast.show(err.error?.message ?? `Couldn't rename ${r.name}. Try again.`, 'error'),
    });
  }

  protected remove(): void {
    const r = this.deleting();
    if (!r) return;
    this.deleting.set(null);
    this.api.delete(r.id).subscribe({
      next: () => { this.rooms.update(l => l.filter(x => x.id !== r.id)); this.toast.show(`${r.name} deleted`); },
      error: () => this.toast.show(`Couldn't delete ${r.name}. Try again.`, 'error'),
    });
  }
}

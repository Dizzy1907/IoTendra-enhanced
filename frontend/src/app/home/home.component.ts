import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { DashboardApiService } from '../services/dashboard-api.service';
import { Device, DeviceService } from '../services/device.service';
import { SubAccount, SubAccountService } from '../services/sub-account.service';
import { HttpErrorResponse } from '@angular/common/http';
import { ButtonComponent, EmptyComponent, IconComponent, SheetComponent, ToastService } from '../ui';
import { AlertStripComponent, HomeAlert } from './alert-strip/alert-strip.component';
import { isFreshAlarm } from './alerts';
import { applyPending, revert } from './control-state';
import { PlanComponent } from './plan/plan.component';
import { PlanRoom, Rect, layoutBody, resolveLayout, withRect } from './plan/plan-layout';
import { RoomPanelComponent } from './room-panel/room-panel.component';
import { deviceKind, houseSentence, roomSummary, shortName } from './room-devices';
import { StatusLineComponent } from './status-line/status-line.component';

const POLL_MS = 5000;
/** A confirmed toggle waits this long for the device list to catch up before the server value wins. */
const SETTLE_MS = 3000;

/**
 * Home: status line, alerts, the floor plan and the room panel beside it (bottom sheet on phones).
 * Owns device state for the page: the server list from DeviceService plus optimistic
 * `pending` values while a control request is in flight (see control-state.ts).
 */
@Component({
  selector: 'app-home',
  standalone: true,
  imports: [AlertStripComponent, ButtonComponent, EmptyComponent, IconComponent, PlanComponent, RoomPanelComponent, SheetComponent, StatusLineComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
})
export class HomeComponent {
  private readonly deviceService = inject(DeviceService);
  private readonly api = inject(DashboardApiService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly subAccounts = inject(SubAccountService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly isAdmin = this.auth.isAdmin();
  private readonly useF = this.readUnit() === 'F';
  protected readonly tempUnit = this.useF ? '°F' : '°C';
  protected readonly formatTemp = (c: number) => `${(this.useF ? c * 9 / 5 + 32 : c).toFixed(1)} ${this.tempUnit}`;

  private readonly roomList = signal<SubAccount[] | null>(null);
  private readonly serverDevices = toSignal(this.deviceService.devices$, { initialValue: [] as Device[] });
  private readonly pending = signal(new Map<string, boolean>());
  /** Ids whose request succeeded; their pending value stays until the list agrees or SETTLE_MS passes. */
  private readonly confirmed = new Set<string>();
  /** Settle timer per device, replaced on re-toggle and cleared on destroy. */
  private readonly settleTimers = new Map<string, ReturnType<typeof setTimeout>>();
  /** Latest reading value and timestamp per device name. */
  protected readonly readings = signal<Record<string, number>>({});
  private readonly readingTimes = signal<Record<string, string>>({});
  private readonly dismissed = signal(new Set<string>());

  protected readonly selectedId = signal<string | null>(null);
  protected readonly loaded = computed(() => this.roomList() !== null);

  /** Rooms the user may see. The API already limits Child users; a stored allow-list narrows further. */
  protected readonly rooms = computed(() => {
    const list = this.roomList() ?? [];
    const allowed = this.auth.isChild() ? this.auth.currentUser?.allowedRoomIds : undefined;
    return allowed?.length ? list.filter(r => allowed.includes(r.id)) : list;
  });
  protected readonly layout = computed(() => resolveLayout(this.rooms()));

  /** Layout being edited (Admin); null when not editing. Cancel just drops it. */
  private readonly draft = signal<PlanRoom[] | null>(null);
  protected readonly editing = computed(() => this.draft() !== null);
  protected readonly saving = signal(false);
  protected readonly planRooms = computed(() => this.draft()?.filter(r => r.rect) ?? this.layout().placed);
  protected readonly draftUnplaced = computed(() => this.draft()?.filter(r => !r.rect) ?? []);

  private readonly devices = computed(() => applyPending(this.serverDevices(), this.pending()));

  /** Room id -> its devices (by room id, else by room name). */
  protected readonly byRoom = computed(() => {
    const map: Record<string, Device[]> = {};
    const idByName = new Map(this.rooms().map(r => [r.name.trim().toLowerCase(), r.id]));
    for (const r of this.rooms()) map[r.id] = [];
    for (const d of this.devices()) {
      const id = d.subAccountId && map[d.subAccountId] ? d.subAccountId : idByName.get((d.room ?? '').trim().toLowerCase());
      if (id) map[id].push(d);
    }
    return map;
  });

  /** Devices that count for this user: everything the API returned, or only their rooms' devices under a Child allow-list. */
  private readonly ownDevices = computed(() =>
    this.auth.isChild() && this.auth.currentUser?.allowedRoomIds?.length ? Object.values(this.byRoom()).flat() : this.devices());

  protected readonly summaries = computed(() => {
    const out: Record<string, string> = {};
    for (const [id, ds] of Object.entries(this.byRoom())) out[id] = roomSummary(ds);
    return out;
  });
  protected readonly lit = computed(() =>
    new Set(Object.entries(this.byRoom()).filter(([, ds]) => ds.some(d => d.isActive && deviceKind(d) === 'light')).map(([id]) => id)));
  protected readonly sentence = computed(() =>
    houseSentence(this.rooms().map(r => ({ name: r.name, devices: this.byRoom()[r.id] ?? [] }))));

  protected readonly inside = computed(() => {
    const temps = this.ownDevices().filter(d => deviceKind(d) === 'temperature').map(d => this.readings()[d.name]).filter((v): v is number => v !== undefined);
    return temps.length ? this.formatTemp(temps.reduce((a, b) => a + b, 0) / temps.length) : '';
  });

  protected readonly alerts = computed<HomeAlert[]>(() => {
    const roomName = new Map(this.rooms().map(r => [r.id, r.name]));
    const out: HomeAlert[] = [];
    const now = Date.now();
    for (const d of this.ownDevices()) {
      const kind = deviceKind(d);
      if ((kind === 'smoke' || kind === 'leak' || kind === 'motion') && this.alarming(d.name, now) && !this.dismissed().has(d.id))
        out.push({ id: d.id, kind, place: (d.subAccountId && roomName.get(d.subAccountId)) || d.room || d.name });
    }
    return out;
  });

  protected readonly selectedRoom = computed(() => this.rooms().find(r => r.id === this.selectedId()) ?? null);
  protected readonly selectedDevices = computed(() => (this.selectedId() ? this.byRoom()[this.selectedId()!] ?? [] : []));

  constructor() {
    this.subAccounts.getAll().subscribe({
      next: rooms => {
        this.roomList.set(rooms);
        // "Edit on plan" in Settings > Rooms links here with ?edit=1.
        if (this.route.snapshot.queryParamMap.has('edit')) {
          if (this.auth.isAdmin()) this.startEdit();
          void this.router.navigate([], { relativeTo: this.route, queryParams: { edit: null }, queryParamsHandling: 'merge', replaceUrl: true });
        }
      },
      error: () => {
        this.roomList.set([]);
        this.toast.show("Couldn't load the rooms. Reload the page to try again.", 'error');
      },
    });
    this.deviceService.loadDevices();
    this.loadReadings();
    const timer = setInterval(() => {
      this.deviceService.loadDevices();
      this.loadReadings();
    }, POLL_MS);

    // When the list catches up with a confirmed toggle, the pending value is no longer needed.
    const sub = this.deviceService.devices$.subscribe(list => {
      if (!this.confirmed.size) return;
      let next = this.pending();
      for (const d of list) {
        if (this.confirmed.has(d.id) && next.get(d.id) === d.isActive) {
          next = revert(next, d.id);
          this.confirmed.delete(d.id);
        }
      }
      if (next !== this.pending()) this.pending.set(next);
    });

    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
      sub.unsubscribe();
      for (const t of this.settleTimers.values()) clearTimeout(t);
      this.settleTimers.clear();
    });
  }

  protected select(id: string | null): void {
    this.selectedId.set(id);
  }

  protected startEdit(): void {
    this.selectedId.set(null);
    const { placed, unplaced } = this.layout();
    this.draft.set([...placed, ...unplaced]);
  }

  protected cancelEdit(): void {
    this.draft.set(null);
  }

  protected placeRoom(e: { id: string; rect: Rect }): void {
    this.draft.update(d => d && withRect(d, e.id, e.rect));
  }

  /** Saves every placed room (so default positions get stored too); stays in edit mode on failure. */
  protected saveLayout(): void {
    const draft = this.draft();
    if (!draft || this.saving()) return;
    const body = layoutBody(draft);
    this.saving.set(true);
    this.subAccounts.saveLayout(body).subscribe({
      next: () => {
        const byId = new Map(body.map(b => [b.id, b]));
        this.roomList.update(list => list?.map(r => {
          const b = byId.get(r.id);
          return b ? { ...r, planX: b.x, planY: b.y, planW: b.w, planH: b.h } : r;
        }) ?? list);
        this.saving.set(false);
        this.draft.set(null);
        this.toast.show('Layout saved');
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.toast.show(`Couldn't save layout: ${this.layoutError(err)}`, 'error');
      },
    });
  }

  private layoutError(err: HttpErrorResponse): string {
    const msg: unknown = err.error?.message;
    if (typeof msg === 'string' && msg.trim()) return /[.!?]$/.test(msg.trim()) ? msg.trim() : `${msg.trim()}.`;
    if (err.status === 401 || err.status === 403) return 'only an admin can change the layout.';
    if (err.status === 0) return "the server didn't respond. Check the connection and try again.";
    return `the server answered ${err.status}. Try again.`;
  }

  protected selectByName(name: string): void {
    const room = this.rooms().find(r => r.name.toLowerCase() === name.toLowerCase());
    if (room) this.selectedId.set(room.id);
    else this.toast.show(`${name} isn't on your plan.`);
  }

  protected goToRooms(): void {
    this.router.navigate(['..', 'settings', 'rooms'], { relativeTo: this.route });
  }

  protected dismiss(id: string): void {
    this.dismissed.update(s => new Set(s).add(id));
  }

  protected toggle(d: Device): void {
    const room = this.selectedRoom()?.name ?? d.room ?? '';
    const name = shortName(d, room);
    const want = !d.isActive;
    this.confirmed.delete(d.id);
    clearTimeout(this.settleTimers.get(d.id));
    this.settleTimers.delete(d.id);
    this.pending.update(p => new Map(p).set(d.id, want));

    this.deviceService.controlDevice(d.id, 'toggle').subscribe({
      next: () => {
        this.toast.show(`${name} ${this.verb(d, want)}`);
        this.confirmed.add(d.id);
        clearTimeout(this.settleTimers.get(d.id));
        this.settleTimers.set(d.id, setTimeout(() => {
          this.settleTimers.delete(d.id);
          if (!this.confirmed.delete(d.id)) return;
          this.pending.update(p => revert(p, d.id));
        }, SETTLE_MS));
      },
      error: () => {
        this.pending.update(p => revert(p, d.id));
        this.toast.show(`Couldn't change ${name}. Try again.`, 'error');
      },
    });
  }

  private verb(d: Device, on: boolean): string {
    switch (deviceKind(d)) {
      case 'door': return on ? 'unlocked' : 'locked';
      case 'window':
      case 'curtain': return on ? 'opened' : 'closed';
      default: return on ? 'turned on' : 'turned off';
    }
  }

  private loadReadings(): void {
    this.api.getLatestReadings().subscribe({
      next: rs => {
        const map: Record<string, number> = {};
        const times: Record<string, string> = {};
        for (const r of rs) {
          if (!r.deviceName) continue;
          map[r.deviceName] = r.value;
          times[r.deviceName] = r.timestamp;
        }
        this.readings.set(map);
        this.readingTimes.set(times);
        // A dismissed alert comes back the next time its sensor triggers.
        const now = Date.now();
        const quiet = [...this.dismissed()].filter(id => {
          const d = this.serverDevices().find(x => x.id === id);
          return !d || !this.alarming(d.name, now);
        });
        if (quiet.length) this.dismissed.update(s => new Set([...s].filter(id => !quiet.includes(id))));
      },
      // Keep the last readings; the plan and controls still work without them.
      error: () => {},
    });
  }

  /** Triggered and reported in the last 10 minutes (an offline sensor goes quiet). */
  private alarming(name: string, now: number): boolean {
    return isFreshAlarm(this.readings()[name], this.readingTimes()[name], now);
  }

  private readUnit(): string | undefined {
    try {
      return JSON.parse(this.auth.currentUser?.preferences ?? '{}')?.tempUnit;
    } catch {
      return undefined;
    }
  }
}

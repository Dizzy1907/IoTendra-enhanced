import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { DashboardApiService } from '../services/dashboard-api.service';
import { Device, DeviceService } from '../services/device.service';
import { SubAccount, SubAccountService } from '../services/sub-account.service';
import { HttpErrorResponse } from '@angular/common/http';
import { catchError, forkJoin, map, of } from 'rxjs';
import { ButtonComponent, EmptyComponent, IconComponent, SheetComponent, StatusComponent, ToastService, recall, remember } from '../ui';
import { AlertStripComponent, HomeAlert } from './alert-strip/alert-strip.component';
import { SafetyReading, isFreshAlarm, safetyAlerts } from './alerts';
import { PlanComponent } from './plan/plan.component';
import { PlanRoom, Rect, layoutBody, resolveLayout, withRect } from './plan/plan-layout';
import { RoomPanelComponent } from './room-panel/room-panel.component';
import { LoadState, commandFailure, deviceKind, homeStatus, roomSummary, shortName, waitingWord } from './room-devices';
import { StatusLineComponent } from './status-line/status-line.component';

const POLL_MS = 5000;

/**
 * Home: status line, alerts, the floor plan and the room panel beside it (bottom sheet on phones).
 * A switch keeps showing the last confirmed state, with a "Locking…" style note, until the board answers.
 */
@Component({
  selector: 'app-home',
  standalone: true,
  imports: [AlertStripComponent, ButtonComponent, EmptyComponent, IconComponent, PlanComponent, RoomPanelComponent, SheetComponent, StatusComponent, StatusLineComponent],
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
  /** Device id -> what it is doing, while its command waits for the board. */
  protected readonly waiting = signal<Record<string, string>>({});
  protected readonly quickBusy = signal(false);
  private readonly setupHidden = signal(recall<boolean>('home.setupHidden', false));
  /** For an admin who is still setting up: what is left to do. Gone once everything is done or hidden. */
  private readonly setupSteps = computed(() => {
    if (!this.isAdmin || this.roomState() !== 'ready' || !this.rooms().length || this.deviceService.state() !== 'ready') return [];
    return [
      { label: 'Add rooms', done: true, go: 'rooms' },
      { label: 'Add devices', done: this.devices().length > 0, go: 'devices' },
      { label: 'Set device kinds', done: this.devices().length > 0 && this.devices().every(d => !!d.sensorType), go: 'devices' },
      { label: 'Place rooms on the plan', done: this.layout().unplaced.length === 0, go: 'edit' },
    ];
  });
  protected readonly setup = computed(() => (this.setupHidden() || this.setupSteps().every(s => s.done) ? [] : this.setupSteps()));

  /** Next steps are hidden, but something is still left: a small button brings them back. */
  protected readonly setupHiddenLeft = computed(() => this.isAdmin && this.setupHidden() && this.setupSteps().some(s => !s.done));

  protected hideSetup(): void {
    this.setupHidden.set(true);
    remember('home.setupHidden', true);
  }

  protected showSetup(): void {
    this.setupHidden.set(false);
    remember('home.setupHidden', false);
  }

  protected goSetup(go: string): void {
    if (go === 'edit') this.startEdit();
    else this.router.navigate(['..', 'settings', go], { relativeTo: this.route });
  }
  /** Latest reading value and timestamp per device name. */
  protected readonly readings = signal<Record<string, number>>({});
  protected readonly readingTimes = signal<Record<string, string>>({});
  private readonly dismissed = signal(new Set<string>());
  /** Smoke and leak for the whole home. Only a Child needs it: others already get every sensor. */
  private readonly safety = signal<SafetyReading[]>([]);
  private readonly safetyFailed = signal(false);

  protected readonly selectedId = signal<string | null>(null);
  private readonly roomsFailed = signal(false);
  protected readonly roomState = computed<LoadState>(() => (this.roomsFailed() ? 'failed' : this.roomList() ? 'ready' : 'loading'));
  private readonly readingsFailed = signal(false);
  /** The latest refresh of devices or sensor readings failed, so what is on screen may be old. */
  protected readonly stale = computed(() => this.deviceService.state() === 'failed' || this.readingsFailed() || this.safetyFailed());

  /** The API only returns the rooms this user may see. */
  protected readonly rooms = computed(() => this.roomList() ?? []);
  protected readonly layout = computed(() => resolveLayout(this.rooms()));

  /** Layout being edited (Admin); null when not editing. Cancel just drops it. */
  private readonly draft = signal<PlanRoom[] | null>(null);
  protected readonly editing = computed(() => this.draft() !== null);
  protected readonly saving = signal(false);
  protected readonly planRooms = computed(() => this.draft()?.filter(r => r.rect) ?? this.layout().placed);
  protected readonly draftUnplaced = computed(() => this.draft()?.filter(r => !r.rect) ?? []);

  private readonly devices = computed(() => this.serverDevices());

  /** Room id -> its devices (by room id, else by room name). */
  protected readonly byRoom = computed(() => {
    const map: Record<string, Device[]> = {};
    for (const r of this.rooms()) map[r.id] = [];
    for (const d of this.devices()) {
      // subAccountId is the only room membership; the legacy `room` text survives an unassign.
      if (d.subAccountId && map[d.subAccountId]) map[d.subAccountId].push(d);
    }
    return map;
  });

  /** Devices that count for this user: a Child only gets the ones in their rooms. */
  private readonly ownDevices = computed(() => (this.auth.isChild() ? Object.values(this.byRoom()).flat() : this.devices()));

  protected readonly summaries = computed(() => {
    const out: Record<string, string> = {};
    for (const [id, ds] of Object.entries(this.byRoom())) out[id] = roomSummary(ds);
    return out;
  });
  protected readonly lit = computed(() =>
    new Set(Object.entries(this.byRoom()).filter(([, ds]) => ds.some(d => d.isActive && deviceKind(d) === 'light')).map(([id]) => id)));
  protected readonly sentence = computed(() =>
    homeStatus(this.roomState(), this.deviceService.state(), this.rooms().map(r => ({ name: r.name, devices: this.byRoom()[r.id] ?? [] }))));

  protected readonly inside = computed(() => {
    const temps = this.ownDevices().filter(d => deviceKind(d) === 'temperature').map(d => this.readings()[d.name]).filter((v): v is number => v !== undefined);
    return temps.length ? this.formatTemp(temps.reduce((a, b) => a + b, 0) / temps.length) : '';
  });

  /** Everything alarming right now, including what was dismissed. */
  private readonly activeAlerts = computed<HomeAlert[]>(() => {
    const roomName = new Map(this.rooms().map(r => [r.id, r.name]));
    const out: HomeAlert[] = [];
    const now = Date.now();
    for (const d of this.ownDevices()) {
      const kind = deviceKind(d);
      if ((kind === 'smoke' || kind === 'leak' || kind === 'motion') && this.alarming(d.name, now))
        out.push({ id: d.id, kind, place: (d.subAccountId && roomName.get(d.subAccountId)) || d.name });
    }
    return safetyAlerts(out, this.safety(), now);
  });
  protected readonly alerts = computed(() => this.activeAlerts().filter(a => !this.dismissed().has(a.id)));

  /** One-press actions for whatever is on right now: lights, doors and windows. */
  protected readonly quick = computed(() => {
    const own = this.ownDevices();
    const set = (kind: 'light' | 'door' | 'window', label: string, icon: 'lamp' | 'lock' | 'window') => {
      const devices = own.filter(d => deviceKind(d) === kind && d.isActive);
      return devices.length ? [{ kind, label, icon, devices }] : [];
    };
    return [...set('light', 'All lights off', 'lamp'), ...set('door', 'Lock all doors', 'lock'), ...set('window', 'Close windows', 'window')];
  });

  protected readonly selectedRoom = computed(() => this.rooms().find(r => r.id === this.selectedId()) ?? null);
  protected readonly selectedDevices = computed(() => (this.selectedId() ? this.byRoom()[this.selectedId()!] ?? [] : []));

  constructor() {
    this.loadRooms();
    if (!recall<boolean>('home.holdTip', false)) {
      remember('home.holdTip', true);
      setTimeout(() => this.toast.show('Tip: hold a room on the plan to switch its lights on or off.'), 2500);
    }
    this.deviceService.loadDevices();
    this.loadReadings();
    const timer = setInterval(() => {
      this.deviceService.loadDevices();
      this.loadReadings();
    }, POLL_MS);

    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
    });
  }

  protected loadRooms(): void {
    this.roomsFailed.set(false);
    this.subAccounts.getAll().subscribe({
      next: rooms => {
        this.roomList.set(rooms);
        const want = this.route.snapshot.queryParamMap.get('room');
        if (want && rooms.some(r => r.id === want)) {
          this.selectedId.set(want);
          void this.router.navigate([], { relativeTo: this.route, queryParams: { room: null }, queryParamsHandling: 'merge', replaceUrl: true });
        }
        // "Edit on plan" in Settings > Rooms links here with ?edit=1.
        if (this.route.snapshot.queryParamMap.has('edit')) {
          if (this.auth.isAdmin()) this.startEdit();
          void this.router.navigate([], { relativeTo: this.route, queryParams: { edit: null }, queryParamsHandling: 'merge', replaceUrl: true });
        }
      },
      error: () => this.roomsFailed.set(true),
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

  protected placeRoom(e: { id: string; rect: Rect; cells?: string | null }): void {
    this.draft.update(d => d && withRect(d, e.id, e.rect, e.cells ?? null));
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
          return b ? { ...r, planX: b.x, planY: b.y, planW: b.w, planH: b.h, planCells: b.cells ?? null } : r;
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
    if (this.editing()) return;
    const room = this.rooms().find(r => r.name.toLowerCase() === name.toLowerCase());
    if (room) this.selectedId.set(room.id);
    else this.toast.show(`${name} isn't on your plan`);
  }

  protected goToRooms(): void {
    this.router.navigate(['..', 'settings', 'rooms'], { relativeTo: this.route });
  }

  protected dismiss(id: string): void {
    this.dismissed.update(s => new Set(s).add(id));
  }

  /** Sends the same command to several devices and says how many answered. Doors get no Undo: unlocking again should be a deliberate step. */
  protected runQuick(q: { kind: string; label: string; devices: Device[] }): void {
    this.quickBusy.set(true);
    const send = (devices: Device[], on: boolean) =>
      forkJoin(devices.map(d => this.deviceService.controlDevice(d.id, on).pipe(map(() => d), catchError(() => of(null)))));
    send(q.devices, false).subscribe(results => {
      this.quickBusy.set(false);
      const done = results.filter((d): d is Device => !!d);
      const noun = q.kind === 'light' ? 'light' : q.kind === 'door' ? 'door' : 'window';
      const verb = q.kind === 'light' ? 'turned off' : q.kind === 'door' ? 'locked' : 'closed';
      if (!done.length) return this.toast.show(`Could not reach any ${noun}s. Try again.`, 'error');
      const msg = `${done.length} ${noun}${done.length === 1 ? '' : 's'} ${verb}` + (done.length < q.devices.length ? `, ${q.devices.length - done.length} did not answer` : '');
      this.toast.show(msg, 'info', q.kind === 'door' ? undefined : { label: 'Undo', run: () => send(done, true).subscribe(() => this.toast.show('Back as it was')) });
    });
  }

  /** Holding a room switches its lights: all off if any is on, otherwise all on. */
  protected toggleRoomLights(id: string): void {
    const lights = (this.byRoom()[id] ?? []).filter(d => deviceKind(d) === 'light');
    if (!lights.length) return this.toast.show('This room has no lights.');
    const want = !lights.some(d => d.isActive);
    forkJoin(lights.map(d => this.deviceService.controlDevice(d.id, want).pipe(map(() => true), catchError(() => of(false))))).subscribe(r => {
      const ok = r.filter(Boolean).length;
      const room = this.rooms().find(x => x.id === id)?.name ?? 'Room';
      this.toast.show(ok ? `${room} lights turned ${want ? 'on' : 'off'}` : `Could not reach the ${room} lights. Try again.`, ok ? 'info' : 'error');
    });
  }

  protected toggle(d: Device): void {
    if (this.waiting()[d.id]) return;
    const name = shortName(d, this.selectedRoom()?.name ?? '');
    const want = !d.isActive;
    this.waiting.update(w => ({ ...w, [d.id]: waitingWord(deviceKind(d), want) }));
    const done = () => this.waiting.update(({ [d.id]: _, ...rest }) => rest);

    this.deviceService.controlDevice(d.id, want).subscribe({
      next: () => {
        done();
        this.toast.show(`${name} ${this.verb(d, want)}`);
      },
      error: (err: HttpErrorResponse) => {
        done();
        this.deviceService.loadDevices();
        this.toast.show(commandFailure(err.status, name), 'error');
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

  private loadSafety(): void {
    this.api.getSafetyReadings().subscribe({
      next: list => {
        this.safetyFailed.set(false);
        this.safety.set(list);
        this.forgetQuietDismissals();
      },
      error: () => this.safetyFailed.set(true),
    });
  }

  /** A dismissed alert comes back the next time its sensor triggers. */
  private forgetQuietDismissals(): void {
    const active = new Set(this.activeAlerts().map(a => a.id));
    if ([...this.dismissed()].some(id => !active.has(id)))
      this.dismissed.update(s => new Set([...s].filter(id => active.has(id))));
  }

  private loadReadings(): void {
    if (this.auth.isChild()) this.loadSafety();
    this.api.getLatestReadings().subscribe({
      next: rs => {
        const map: Record<string, number> = {};
        const times: Record<string, string> = {};
        for (const r of rs) {
          if (!r.deviceName) continue;
          map[r.deviceName] = r.value;
          times[r.deviceName] = r.timestamp;
        }
        this.readingsFailed.set(false);
        this.readings.set(map);
        this.readingTimes.set(times);
        this.forgetQuietDismissals();
      },
      // Keep the last readings, but say they may be old.
      error: () => this.readingsFailed.set(true),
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

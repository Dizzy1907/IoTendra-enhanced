import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SmartSceneService } from '../core/services/smart-scene.service';
import { CreateSmartSceneRequest, SceneAction, SceneTemplate, SmartScene, SmartSceneConfig, UpdateSmartSceneRequest } from '../core/models/smart-scene.model';
import { AuthService } from '../services/auth.service';
import { Device, DeviceService } from '../services/device.service';
import { Role, RoleService } from '../services/role.service';
import { SubAccount, SubAccountService } from '../services/sub-account.service';
import { UI, ToastService } from '../ui';
import {
  TEMPLATE_NAMES,
  actionsOf,
  cronToTime,
  defaultAction,
  defaultRoomNames,
  describeActions,
  devicesForTemplate,
  parseConfig,
  scheduleText,
  stateLabel,
  timeToCron, editedCron,
  rebaseScene,
  editRoles,
  savedRoles,
  withRoomNames,
} from './scene-logic';

interface SceneRow {
  scene: SmartScene;
  summary: string;
  meta: string;
}

/**
 * Scenes: one row per scene (what it does in a sentence, an on/off switch) and a side
 * sheet to create or edit. The API has no "run now" call, so there is no Run button.
 */
@Component({
  selector: 'app-scenes',
  standalone: true,
  imports: [UI, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './scenes.component.html',
  styleUrl: './scenes.component.css',
})
export class ScenesComponent implements OnInit {
  private readonly api = inject(SmartSceneService);
  private readonly devicesApi = inject(DeviceService);
  private readonly rolesApi = inject(RoleService);
  private readonly roomsApi = inject(SubAccountService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  protected openPicker(e: Event): void {
    try { (e.target as HTMLInputElement).showPicker(); } catch { /* already open, or not supported */ }
  }

  protected readonly isAdmin = this.auth.isAdmin();
  /** The old page had no role checks; children now only see and switch scenes. */
  protected readonly canManage = this.auth.isAdmin() || this.auth.isAdult();

  protected readonly loaded = signal(false);
  protected readonly loadFailed = signal(false);
  private readonly scenes = signal<SmartScene[]>([]);
  protected readonly templates = signal<SceneTemplate[]>([]);
  private readonly deviceList = signal<Device[]>([]);
  private readonly roomList = signal<SubAccount[]>([]);
  private readonly devices = computed(() => withRoomNames(this.deviceList(), this.roomList()));
  protected readonly roles = signal<Role[]>([]);

  protected readonly rows = computed<SceneRow[]>(() =>
    this.scenes()
      .filter(s => this.canView(s))
      .map(scene => {
        const config = parseConfig(scene.configJson);
        const summary = describeActions(actionsOf(config), this.devices()) || scene.description || 'No actions yet.';
        const { rooms } = this.currentScene(scene);
        const meta = [rooms.join(', '), scheduleText(scene.cronExpression)].filter(Boolean).join(' · ');
        return { scene, summary, meta };
      }),
  );

  /** Rooms that have devices. */
  private readonly knownRooms = computed(() => [...new Set(this.devices().map(d => d.room).filter((r): r is string => !!r))].sort());
  /** Room checkboxes: also any room the open scene still names, so it can be unticked. */
  protected readonly roomNames = computed(() => [...new Set([...this.knownRooms(), ...this.selectedRooms()])]);

  // Sheet state
  protected readonly sheetOpen = signal(false);
  protected readonly editing = signal<SmartScene | null>(null);
  protected readonly saving = signal(false);
  protected readonly name = signal('');
  protected readonly templateType = signal(4);
  protected readonly time = signal('');
  /** A non-daily schedule (weekdays, intervals) can't show in the time field, so the hint says it is kept. */
  protected readonly timeHint = computed(() => {
    const cron = this.editing()?.cronExpression;
    return cron && !this.time() && !cronToTime(cron)
      ? `Keeps its current schedule (${cron}). Set a time to run it daily instead.`
      : 'Leave empty to switch the scene on only when you choose.';
  });
  protected readonly selectedRooms = signal<string[]>([]);
  protected readonly actions = signal<SceneAction[]>([]);
  protected readonly selectedRoles = signal<string[]>([]);
  protected readonly submitted = signal(false);

  protected readonly nameError = computed(() => (this.submitted() && !this.name().trim() ? 'Enter a name for this scene.' : ''));
  protected readonly roomsError = computed(() => (this.submitted() && this.selectedRooms().length === 0 ? 'Choose at least one room.' : ''));
  protected readonly actionsError = computed(() =>
    this.submitted() && this.selectedRooms().length > 0 && this.actions().length === 0 ? 'Choose at least one device for this scene to control.' : '',
  );

  /** Controllable devices in the chosen rooms, grouped by room. */
  protected readonly deviceGroups = computed(() => {
    const devs = this.devices();
    return this.selectedRooms().map(room => ({
      room,
      devices: devs.filter(d => d.room === room && defaultAction(d, room, 4)),
    })).filter(g => g.devices.length > 0);
  });

  // Delete dialog
  protected readonly deleting = signal<SmartScene | null>(null);

  protected readonly templateName = (t: number) => TEMPLATE_NAMES[Number(t)] ?? 'Custom scene';
  protected readonly stateLabel = stateLabel;

  ngOnInit(): void {
    this.api.getTemplates().subscribe({ next: t => this.templates.set(t), error: () => {} });
    this.roomsApi.getAll().subscribe({ next: r => this.roomList.set(r), error: () => this.toast.show("Rooms couldn't be loaded. Refresh to try again.", 'error') });
    this.rolesApi.getRoles().subscribe({
      next: r => { this.roles.set(r); },
      error: () => {},
    });
    this.devicesApi.getMyDevices().subscribe({ next: d => this.deviceList.set(d), error: () => {} });
    this.refresh();
  }

  private refresh(): void {
    this.api.getAll().subscribe({
      next: s => {
        this.scenes.set(s);
        this.loaded.set(true);
        this.loadFailed.set(false);
      },
      error: () => {
        this.loaded.set(true);
        this.loadFailed.set(true);
      },
    });
  }

  private canView(scene: SmartScene): boolean {
    const allowed = scene.allowedRoleIds;
    if (this.isAdmin || !allowed || allowed.length === 0) return true;
    const mine = this.roles().find(r => r.name === this.auth.currentUser?.role);
    // Roles may not load for every user; the server already filters by role, so show what it sent.
    return mine ? allowed.includes(mine.id) : true;
  }

  // Switch
  protected toggle(scene: SmartScene, on: boolean): void {
    this.patch(scene.id, on);
    this.api.toggle(scene.id, on).subscribe({
      next: () => this.toast.show(`${scene.name} turned ${on ? 'on' : 'off'}`, 'info'),
      error: () => {
        this.patch(scene.id, !on);
        this.toast.show(`Could not turn ${scene.name} ${on ? 'on' : 'off'}. Try again.`, 'error');
      },
    });
  }

  private patch(id: string, isEnabled: boolean): void {
    this.scenes.update(list => list.map(s => (s.id === id ? { ...s, isEnabled } : s)));
  }

  // Sheet
  protected openCreate(): void {
    this.editing.set(null);
    this.submitted.set(false);
    this.name.set('');
    this.time.set('');
    this.selectedRoles.set(this.roles().map(r => r.id));
    this.setTemplate(4, true);
    this.sheetOpen.set(true);
  }

  protected openEdit(scene: SmartScene): void {
    this.editing.set(scene);
    this.submitted.set(false);
    this.name.set(scene.name);
    this.templateType.set(Number(scene.templateType));
    this.time.set(cronToTime(scene.cronExpression));
    this.selectedRoles.set(editRoles(scene.allowedRoleIds, this.roles().map(r => r.id)));
    const { rooms, actions } = this.currentScene(scene);
    this.selectedRooms.set(rooms);
    this.actions.set(actions);
    this.sheetOpen.set(true);
  }

  /** The scene's rooms and actions as the home is set up now. */
  private currentScene(scene: SmartScene) {
    const config = parseConfig(scene.configJson);
    const rooms = config?.roomNames?.length ? config.roomNames : scene.roomName ? [scene.roomName] : [];
    return rebaseScene(rooms, actionsOf(config), this.devices());
  }

  protected closeSheet(): void {
    if (this.saving()) return;
    this.sheetOpen.set(false);
  }

  protected onTemplate(value: string): void {
    this.setTemplate(Number(value), true);
  }

  /** Picking a template resets rooms and actions to its defaults, like the old wizard. */
  private setTemplate(type: number, reset: boolean): void {
    this.templateType.set(type);
    if (!reset) return;
    const auto = Object.values(TEMPLATE_NAMES).map(n => `${n} routine`);
    if (!this.name().trim() || auto.includes(this.name())) {
      this.name.set(type === 4 ? '' : `${TEMPLATE_NAMES[type]} routine`);
    }
    this.time.set(type === 0 ? '08:00' : '');
    const rooms = defaultRoomNames(type, this.knownRooms());
    this.selectedRooms.set(rooms);
    this.actions.set(rooms.flatMap(r => this.defaultActionsFor(r, type)));
  }

  private defaultActionsFor(room: string, type: number): SceneAction[] {
    const inRoom = this.devices().filter(d => d.room === room);
    return devicesForTemplate(inRoom, type, room)
      .map(d => defaultAction(d, room, type))
      .filter((a): a is SceneAction => !!a);
  }

  protected roomOn(room: string): boolean {
    return this.selectedRooms().includes(room);
  }

  protected toggleRoom(room: string, on: boolean): void {
    if (on) {
      this.selectedRooms.update(r => [...r, room]);
      this.actions.update(a => [...a, ...this.defaultActionsFor(room, this.templateType())]);
    } else {
      this.selectedRooms.update(r => r.filter(x => x !== room));
      this.actions.update(a => a.filter(x => x.room !== room));
    }
  }

  protected actionFor(deviceId: string): SceneAction | undefined {
    return this.actions().find(a => a.deviceId === deviceId);
  }

  protected toggleDevice(d: Device, room: string, on: boolean): void {
    if (!on) {
      this.actions.update(a => a.filter(x => x.deviceId !== d.id));
      return;
    }
    const a = defaultAction(d, room, this.templateType());
    if (a) this.actions.update(list => [...list, a]);
  }

  protected setState(deviceId: string, value: string): void {
    this.actions.update(list => list.map(a => (a.deviceId === deviceId ? { ...a, targetState: value as 'ON' | 'OFF' } : a)));
  }

  protected roleOn(id: string): boolean {
    return this.selectedRoles().includes(id);
  }

  protected isAdminRole(r: Role): boolean {
    return r.name.toLowerCase() === 'admin';
  }

  protected toggleRole(r: Role, on: boolean): void {
    if (this.isAdminRole(r)) return;
    this.selectedRoles.update(list => (on ? [...list, r.id] : list.filter(x => x !== r.id)));
  }

  protected save(): void {
    this.submitted.set(true);
    if (this.nameError() || this.roomsError() || this.actionsError()) return;

    const editing = this.editing();
    const roleIds = savedRoles(this.selectedRoles(), this.roles().find(r => this.isAdminRole(r))?.id);
    const cron = editing ? editedCron(editing.cronExpression, this.time()) : timeToCron(this.time());
    const oldSchedule = editing && cron === editing.cronExpression ? parseConfig(editing.configJson)?.schedule : undefined;
    const config: SmartSceneConfig = {
      roomNames: this.selectedRooms(),
      triggers: [{ room: 'Scene', sensorType: 'Manual/Scheduled Activation', condition: 'ACTIVATED', actions: this.actions() }],
      schedule: oldSchedule ?? { cron, days: [], time: cron },
    };
    this.saving.set(true);

    const done = (message: string) => {
      this.saving.set(false);
      this.sheetOpen.set(false);
      this.toast.show(message, 'info');
      this.refresh();
    };
    const failed = (message: string) => {
      this.saving.set(false);
      this.toast.show(message, 'error');
    };

    if (editing) {
      const req: UpdateSmartSceneRequest = {
        name: this.name().trim(),
        description: editing.description,
        imageUrl: editing.imageUrl,
        cronExpression: cron,
        isEnabled: editing.isEnabled,
        config,
        // Only an admin edits who can see a scene; others keep the current setting.
        allowedRoleIds: this.isAdmin ? roleIds : editing.allowedRoleIds,
      };
      this.api.update(editing.id, req).subscribe({
        next: () => done('Changes saved'),
        error: () => failed('Could not save changes. Check the scene and try again.'),
      });
    } else {
      const tpl = this.templates().find(t => Number(t.type) === this.templateType());
      const req: CreateSmartSceneRequest = {
        name: this.name().trim(),
        roomNames: this.selectedRooms(),
        templateType: this.templateType(),
        cronExpression: cron,
        description: tpl?.description,
        allowedRoleIds: roleIds,
        config,
      };
      this.api.create(req).subscribe({
        next: () => done('Scene created'),
        error: () => failed('Could not create the scene. Check the name, rooms and devices, then try again.'),
      });
    }
  }

  /** Undo for a delete: the same scene is created again (it gets a new id). */
  private restore(scene: SmartScene): void {
    let config: SmartSceneConfig | undefined;
    try { config = scene.configJson ? JSON.parse(scene.configJson) : undefined; } catch { config = undefined; }
    this.api.create({
      name: scene.name,
      roomName: scene.roomName,
      templateType: scene.templateType,
      actionCommand: scene.actionCommand,
      cronExpression: scene.cronExpression,
      imageUrl: scene.imageUrl,
      description: scene.description,
      allowedRoleIds: scene.allowedRoleIds,
      config,
    }).subscribe({
      next: id => {
        if (!scene.isEnabled && id) this.api.toggle(id, false).subscribe({ complete: () => this.refresh() });
        else this.refresh();
        this.toast.show(`${scene.name} is back`);
      },
      error: () => this.toast.show(`Could not bring ${scene.name} back. Create it again from Add scene.`, 'error'),
    });
  }

  // Delete
  protected confirmDelete(): void {
    const scene = this.deleting();
    if (!scene) return;
    this.deleting.set(null);
    this.api.delete(scene.id).subscribe({
      next: () => {
        this.scenes.update(l => l.filter(s => s.id !== scene.id));
        this.toast.show(`${scene.name} deleted`, 'info', { label: 'Undo', run: () => this.restore(scene) });
      },
      error: () => this.toast.show(`Could not delete ${scene.name}. Try again.`, 'error'),
    });
  }
}

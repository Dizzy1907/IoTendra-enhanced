import {
  ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, inject, input, output, signal, viewChild, viewChildren,
} from '@angular/core';
import { ButtonComponent, IconComponent } from '../../ui';
import {
  EditMode, PLAN_COLS, PLAN_ROWS, PlanRoom, Rect, blockedNote, cellAt, cellDelta, checkPlacement, dragRect, dropRect, editKey, freeSpotFor,
} from './plan-layout';
import { nearestRoom } from './plan-nav';

let nextId = 0;

interface Drag {
  room: PlanRoom;
  mode: EditMode | 'add';
  x0: number;
  y0: number;
  pointerId: number;
  moved: boolean;
}

/**
 * The house drawn as a floor plan on the 12 x 8 grid. Each placed room is a button
 * ("Kitchen, 2 lights on"); one tab stop, arrows move between rooms, Enter selects,
 * Escape clears the selection. Rooms with a light on are tinted warm with a lamp dot.
 * Cells no room covers stay blank (Child users see only their rooms).
 *
 * With `editing` on (Admin layout editor) every room is a tab stop: pointer drag moves it,
 * its corner resizes it, arrows move and Shift+arrows resize the focused room. The parent
 * owns the draft layout; this component only emits `place` for positions that fit. Blocked
 * positions show as an alert-styled ghost with a note and are not applied.
 */
@Component({
  selector: 'app-plan',
  standalone: true,
  imports: [ButtonComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.is-editing]': 'editing()',
  },
  template: `
    <div class="editor" (pointermove)="onPointerMove($event)" (pointerup)="onPointerUp($event)" (pointercancel)="cancelDrag()">
      <div
        #grid
        class="plan"
        [class.is-editing]="editing()"
        role="group"
        [attr.aria-label]="editing() ? 'Floor plan, editing layout' : 'Floor plan'"
        (keydown)="onKey($event)"
      >
        @for (room of placed(); track room.id) {
          <button
            #roomBtn
            type="button"
            class="room"
            [attr.data-id]="room.id"
            [class.is-lit]="!editing() && lit().has(room.id)"
            [class.is-selected]="!editing() && room.id === selectedId()"
            [class.is-dragging]="drag()?.room?.id === room.id && !!ghost()"
            [style.grid-column]="room.rect!.x + 1 + ' / span ' + room.rect!.w"
            [style.grid-row]="room.rect!.y + 1 + ' / span ' + room.rect!.h"
            [attr.aria-label]="editing() ? editName(room) : accessibleName(room)"
            [attr.aria-pressed]="editing() ? null : room.id === selectedId()"
            [attr.aria-describedby]="editing() ? helpId : null"
            [tabindex]="editing() || room.id === tabStop() ? 0 : -1"
            (focus)="focused.set(room.id)"
            (pointerdown)="startDrag($event, room, 'move')"
            (click)="onRoomClick(room.id)"
          >
            <span class="name">{{ room.name }}</span>
            @if (editing()) {
              <span class="summary">{{ room.rect!.w }} × {{ room.rect!.h }}</span>
              <span class="handle" aria-hidden="true" (pointerdown)="startDrag($event, room, 'resize'); $event.stopPropagation()"></span>
            } @else {
              @if (summaries()[room.id]) {
                <span class="summary">{{ summaries()[room.id] }}</span>
              }
              @if (lit().has(room.id)) {
                <span class="lamp" aria-hidden="true"></span>
                <span class="cb-lit" aria-hidden="true">Lights on</span>
              }
            }
          </button>
        }
        @if (editing()) {
          <div class="lines" aria-hidden="true"></div>
          @if (ghost(); as g) {
            <div
              class="ghost"
              [class.is-blocked]="!g.ok"
              [style.grid-column]="g.rect.x + 1 + ' / span ' + g.rect.w"
              [style.grid-row]="g.rect.y + 1 + ' / span ' + g.rect.h"
              aria-hidden="true"
            >
              @if (!g.ok) {
                <span class="ghost-note"><ui-icon name="alert" [size]="14" /><span class="ghost-text">{{ g.note }}</span></span>
              }
            </div>
          }
        }
      </div>

      @if (editing()) {
        <aside class="tray" aria-label="Layout tools">
          <p class="help" [id]="helpId">
            Drag a room to move it, or drag its corner to resize. Arrow keys move the focused room; Shift with arrow keys resizes it.
            Rooms can't overlap, so make space first.
          </p>
          <p class="status" [class.is-blocked]="statusBlocked()" role="status">
            @if (statusBlocked()) {
              <ui-icon name="alert" [size]="16" />
            }
            {{ status() }}
          </p>
          <h3 class="tray-title">Not on the plan</h3>
          @if (unplaced().length) {
            <ul class="chips">
              @for (room of unplaced(); track room.id) {
                <li>
                  <button
                    ui-button
                    type="button"
                    class="chip"
                    [attr.aria-label]="'Add ' + room.name + ' to the plan'"
                    (pointerdown)="startDrag($event, room, 'add')"
                    (click)="onChipClick(room)"
                  >
                    <ui-icon name="plus" [size]="16" />
                    {{ room.name }}
                  </button>
                </li>
              }
            </ul>
          } @else {
            <p class="empty">Every room is on the plan.</p>
          }
        </aside>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      --wall-w: 5px;
    }
    :host(.is-editing) .editor {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 220px;
      gap: 24px;
      align-items: start;
    }
    .plan {
      position: relative;
      display: grid;
      grid-template-columns: repeat(12, minmax(0, 1fr));
      grid-template-rows: repeat(8, minmax(0, 1fr));
      gap: 1px;
      aspect-ratio: 3 / 2;
      padding: 1px;
      border: var(--wall-w) solid var(--wall);
      border-radius: var(--radius-wall);
      background: var(--bg);
    }

    .room {
      position: relative;
      display: flex;
      flex-direction: column;
      /* Labels sit in the middle of the room, as on an architect's plan. */
      align-items: center;
      justify-content: center;
      gap: 2px;
      min-width: 0;
      padding: 12px 22px;
      border: 0;
      /* Inner walls: each room draws a 1px line into the 1px gap, so shared walls stay single. */
      box-shadow: 0 0 0 1px var(--line);
      background: var(--surface);
      color: var(--ink);
      font: inherit;
      text-align: center;
      cursor: pointer;
      overflow: hidden;
      transition: background-color var(--dur-fast) var(--ease);
    }
    .room:hover {
      background: var(--surface-2);
    }
    .room:focus-visible {
      z-index: 2;
      outline: var(--focus-w) solid var(--focus);
      outline-offset: -6px;
    }
    .name {
      font-size: var(--text-md);
      font-weight: var(--weight-semibold);
      line-height: 1.25;
    }
    .summary {
      color: var(--muted);
      font-size: var(--text-sm);
      line-height: 1.3;
      font-variant-numeric: tabular-nums;
    }

    .room.is-lit {
      background: var(--lit);
    }
    .room.is-lit:hover {
      background: color-mix(in srgb, var(--lit) 85%, var(--lamp));
    }
    .lamp {
      position: absolute;
      top: 14px;
      right: 14px;
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: var(--lamp);
      box-shadow: 0 0 0 4px color-mix(in srgb, var(--lamp) 22%, transparent);
    }
    .cb-lit {
      display: none;
    }

    /* Selected: an accent wall drawn inside the room, plus heavier name; never colour alone. */
    .room.is-selected {
      z-index: 1;
      box-shadow: 0 0 0 1px var(--line), inset 0 0 0 calc(var(--border-w) + 1px) var(--focus);
    }
    .room.is-selected .name {
      text-decoration: underline;
      text-decoration-thickness: 2px;
      text-underline-offset: 4px;
      text-decoration-color: var(--focus);
    }

    /* Colorblind: lit rooms also get hatching and words. */
    :host-context([data-cb='on']) .room.is-lit {
      background-image: repeating-linear-gradient(
        135deg,
        transparent 0 7px,
        color-mix(in srgb, var(--lamp) 40%, transparent) 7px 8.5px
      );
    }
    :host-context([data-cb='on']) .cb-lit {
      display: inline;
      margin-top: 4px;
      padding: 1px 8px;
      border: 1px solid var(--lamp);
      border-radius: var(--radius-chip);
      background: var(--surface);
      font-size: var(--text-xs);
      font-weight: var(--weight-medium);
    }

    /* ---- Edit mode: grid lines over the plan, drag targets, a ghost of where the room would go. */
    .plan.is-editing {
      overflow: clip;
      user-select: none;
      -webkit-user-select: none;
    }
    /* Rooms go see-through so the cell lines behind them show; each room keeps a solid outline. */
    .plan.is-editing .room {
      z-index: 1;
      background: color-mix(in srgb, var(--surface) 72%, transparent);
      cursor: grab;
      touch-action: none;
    }
    .plan.is-editing .room:hover {
      background: color-mix(in srgb, var(--surface-2) 80%, transparent);
    }
    .plan.is-editing .room:focus-visible {
      z-index: 2;
    }
    .plan.is-editing .room::before {
      content: '';
      position: absolute;
      inset: 3px;
      border: var(--border-w) solid var(--control-line);
      border-radius: 4px;
      pointer-events: none;
    }
    .plan.is-editing .room:active {
      cursor: grabbing;
    }
    .plan.is-editing .room.is-dragging {
      background: color-mix(in srgb, var(--surface-2) 80%, transparent);
    }
    .room.is-dragging::before {
      border-style: dashed;
    }
    .lines {
      position: absolute;
      inset: 1px;
      z-index: 0;
      pointer-events: none;
      background-image:
        linear-gradient(to right, var(--wall) 1px, transparent 1px),
        linear-gradient(to bottom, var(--wall) 1px, transparent 1px);
      background-size: calc(100% / 12) calc(100% / 8);
    }
    /* Corner grip: a bigger hit area than it looks. */
    .handle {
      position: absolute;
      right: 0;
      bottom: 0;
      z-index: 1;
      width: 28px;
      height: 28px;
      cursor: nwse-resize;
      touch-action: none;
    }
    .handle::after {
      content: '';
      position: absolute;
      right: 6px;
      bottom: 6px;
      width: 10px;
      height: 10px;
      border-right: 2px solid var(--muted);
      border-bottom: 2px solid var(--muted);
      border-bottom-right-radius: 3px;
    }
    .room:focus-visible .handle::after,
    .room:hover .handle::after {
      border-color: var(--focus);
    }
    .ghost {
      position: relative;
      z-index: 4;
      pointer-events: none;
      border: 2px dashed var(--focus);
      border-radius: 3px;
      background: color-mix(in srgb, var(--accent-fill) 55%, transparent);
    }
    /* Blocked: alert outline plus hatching and a note, never colour alone. */
    .ghost.is-blocked {
      border: 2px solid var(--alert);
      background-color: color-mix(in srgb, var(--alert-tint) 70%, transparent);
      background-image: repeating-linear-gradient(
        135deg,
        transparent 0 7px,
        color-mix(in srgb, var(--alert) 35%, transparent) 7px 8.5px
      );
    }
    .ghost-note {
      position: absolute;
      top: 6px;
      left: 6px;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 8px;
      border: 1px solid var(--alert);
      border-radius: var(--radius-chip);
      background: var(--alert-tint);
      color: var(--alert-ink);
      font-size: var(--text-xs);
      font-weight: var(--weight-medium);
      white-space: nowrap;
      /* Small ghosts cut the note short; the full reason is in the tray status. */
      max-width: calc(100% - 12px);
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .ghost-text {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .ghost-note ui-icon {
      flex: none;
    }

    .tray {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .help {
      color: var(--muted);
      font-size: var(--text-sm);
      line-height: 1.45;
    }
    .status {
      display: flex;
      align-items: flex-start;
      gap: 6px;
      min-height: 1.45em;
      font-size: var(--text-sm);
      line-height: 1.45;
    }
    .status.is-blocked {
      color: var(--alert-ink);
    }
    .status ui-icon {
      flex: none;
      margin-top: 2px;
    }
    .tray-title {
      font-size: var(--text-sm);
      font-weight: var(--weight-semibold);
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .chip {
      cursor: grab;
      touch-action: none;
    }
    .empty {
      color: var(--muted);
      font-size: var(--text-sm);
    }

    @media (max-width: 899.98px) {
      :host {
        --wall-w: 4px;
      }
      :host(.is-editing) .editor {
        grid-template-columns: minmax(0, 1fr);
        gap: 16px;
      }
      .plan {
        aspect-ratio: 1 / 1;
      }
      .room {
        padding: 8px 10px;
      }
      .name {
        font-size: var(--text-sm);
      }
      .summary {
        font-size: var(--text-xs);
      }
      .lamp {
        top: 10px;
        right: 9px;
        width: 8px;
        height: 8px;
        box-shadow: 0 0 0 3px color-mix(in srgb, var(--lamp) 22%, transparent);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .room {
        transition: none;
      }
      .ghost {
        transition: none;
      }
    }
  `,
})
export class PlanComponent {
  readonly rooms = input.required<PlanRoom[]>();
  /** Room id -> short status ("2 lights, Locked"). */
  readonly summaries = input<Record<string, string>>({});
  /** Ids of rooms with any light on. */
  readonly lit = input<Set<string>>(new Set());
  readonly selectedId = input<string | null>(null);
  /** Layout editing: grid lines, drag/resize, tray of unplaced rooms. */
  readonly editing = input(false);
  /** Rooms without a position, listed in the edit tray. */
  readonly unplaced = input<PlanRoom[]>([]);
  /** A room was chosen, or null to clear the selection. */
  readonly select = output<string | null>();
  /** Edit mode: room `id` takes `rect` (already checked to fit). */
  readonly place = output<{ id: string; rect: Rect }>();

  protected readonly helpId = `plan-edit-help-${nextId++}`;
  protected readonly placed = computed(() => this.rooms().filter(r => !!r.rect));
  protected readonly focused = signal<string | null>(null);
  protected readonly drag = signal<Drag | null>(null);
  /** Where the room being edited would go; `ok` false = blocked, with a note saying why. */
  protected readonly ghost = signal<{ rect: Rect; ok: boolean; note: string } | null>(null);
  protected readonly status = signal('');
  protected readonly statusBlocked = signal(false);
  private readonly buttons = viewChildren<ElementRef<HTMLButtonElement>>('roomBtn');
  private readonly grid = viewChild.required<ElementRef<HTMLElement>>('grid');
  private readonly injector = inject(Injector);
  /** A chip that was dragged also fires click on release; ignore that one. */
  private skipChipClick = false;

  /** The one room reachable with Tab: last focused, else the selected one, else the first. */
  protected readonly tabStop = computed(() => {
    const ids = this.placed().map(r => r.id);
    for (const id of [this.focused(), this.selectedId()]) if (id && ids.includes(id)) return id;
    return nearestRoom(this.placed(), null, 'Home');
  });

  protected accessibleName(room: PlanRoom): string {
    const s = this.summaries()[room.id];
    if (!s) return room.name;
    // "2 lights, Locked" reads as "Kitchen, 2 lights on, locked".
    return `${room.name}, ${s.replace(/(\d+ lights?)/, '$1 on').toLowerCase()}`;
  }

  protected editName(room: PlanRoom): string {
    const r = room.rect!;
    return `${room.name}, ${r.w} by ${r.h}, ${where(r)}`;
  }

  protected onRoomClick(id: string): void {
    if (!this.editing()) this.select.emit(id);
  }

  protected onKey(e: KeyboardEvent): void {
    if (this.editing()) {
      this.onEditKey(e);
      return;
    }
    if (e.key === 'Escape') {
      if (this.selectedId()) {
        e.preventDefault();
        this.select.emit(null);
      }
      return;
    }
    const next = nearestRoom(this.placed(), this.roomIdOf(e.target), e.key);
    if (next === null) return;
    e.preventDefault();
    this.focused.set(next);
    this.focusRoom(next);
  }

  // ---- Editing ----------------------------------------------------------

  private onEditKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      // Escape drops a drag in progress or a blocked preview; it never throws away the draft.
      if (this.drag() || this.ghost()) {
        e.preventDefault();
        this.drag.set(null);
        this.ghost.set(null);
        this.say('');
      }
      return;
    }
    const k = editKey(e.key, e.shiftKey);
    const room = this.placed().find(r => r.id === this.roomIdOf(e.target));
    if (!k || !room || this.drag()) return;
    e.preventDefault();
    const rect = dragRect(room.rect!, k.mode, k.dx, k.dy);
    if (sameRect(rect, room.rect!)) {
      this.ghost.set(null);
      this.say(`${room.name} can't go further that way.`);
      return;
    }
    const p = checkPlacement(rect, room.id, this.placed());
    if (p.ok) {
      this.ghost.set(null);
      this.commit(room, rect, k.mode);
    } else {
      this.ghost.set({ rect, ok: false, note: blockedNote(p) });
      this.sayBlocked(room, k.mode, blockedNote(p));
    }
  }

  protected startDrag(e: PointerEvent, room: PlanRoom, mode: EditMode | 'add'): void {
    if (!this.editing() || e.button !== 0 || this.drag()) return;
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture?.(e.pointerId);
    el.closest('button')?.focus();
    this.ghost.set(null);
    this.drag.set({ room, mode, x0: e.clientX, y0: e.clientY, pointerId: e.pointerId, moved: false });
  }

  protected onPointerMove(e: PointerEvent): void {
    const d = this.drag();
    if (!d || e.pointerId !== d.pointerId) return;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 4) return;
      this.drag.set({ ...d, moved: true });
    }
    const box = this.gridBox();
    let rect: Rect | null;
    if (d.mode === 'add') {
      const cell = cellAt(e.clientX, e.clientY, box);
      rect = cell && dropRect(cell, d.room.id, this.placed());
    } else {
      const [dc, dr] = cellDelta(dx, dy, box.width / PLAN_COLS, box.height / PLAN_ROWS);
      rect = dragRect(d.room.rect!, d.mode, dc, dr);
      if (sameRect(rect, d.room.rect!)) rect = null;
    }
    const g = this.ghost();
    if (!rect) {
      if (g) this.ghost.set(null);
      return;
    }
    if (g && sameRect(g.rect, rect)) return;
    const p = checkPlacement(rect, d.room.id, this.placed());
    this.ghost.set({ rect, ok: p.ok, note: blockedNote(p) });
  }

  protected onPointerUp(e: PointerEvent): void {
    const d = this.drag();
    if (!d || e.pointerId !== d.pointerId) return;
    this.drag.set(null);
    if (!d.moved) return;
    if (d.mode === 'add') this.skipChipClick = true;
    const g = this.ghost();
    this.ghost.set(null);
    if (!g) return;
    if (g.ok) this.commit(d.room, g.rect, d.mode);
    else this.sayBlocked(d.room, d.mode, g.note);
  }

  protected cancelDrag(): void {
    if (!this.drag()) return;
    this.drag.set(null);
    this.ghost.set(null);
  }

  /** Click or Enter on an unplaced room: put it in the first free spot. */
  protected onChipClick(room: PlanRoom): void {
    if (this.skipChipClick) {
      this.skipChipClick = false;
      return;
    }
    const rect = freeSpotFor(this.placed());
    if (!rect) {
      this.say('No free space on the plan. Make a room smaller first.', true);
      return;
    }
    this.commit(room, rect, 'add');
  }

  private commit(room: PlanRoom, rect: Rect, mode: EditMode | 'add'): void {
    this.place.emit({ id: room.id, rect });
    if (mode === 'resize') this.say(`${room.name} is now ${rect.w} by ${rect.h}.`);
    else if (mode === 'move') this.say(`${room.name} moved to ${where(rect)}.`);
    else {
      this.say(`${room.name} added at ${where(rect)}. Arrow keys move it.`);
      afterNextRender(() => this.focusRoom(room.id), { injector: this.injector });
    }
  }

  private sayBlocked(room: PlanRoom, mode: EditMode | 'add', note: string): void {
    const verb = mode === 'resize' ? 'resized' : mode === 'add' ? 'added' : 'moved';
    this.say(`${room.name} not ${verb}: ${note.charAt(0).toLowerCase()}${note.slice(1)}.`, true);
  }

  private say(text: string, blocked = false): void {
    this.status.set(text);
    this.statusBlocked.set(blocked);
  }

  /** The cell area of the plan in viewport pixels (inside the wall and the 1px padding). */
  private gridBox() {
    const el = this.grid().nativeElement;
    const b = el.getBoundingClientRect();
    return { left: b.left + el.clientLeft + 1, top: b.top + el.clientTop + 1, width: el.clientWidth - 2, height: el.clientHeight - 2 };
  }

  private roomIdOf(target: EventTarget | null): string | null {
    return (target as HTMLElement | null)?.closest<HTMLElement>('.room')?.dataset['id'] ?? null;
  }

  private focusRoom(id: string): void {
    this.buttons().find(b => b.nativeElement.dataset['id'] === id)?.nativeElement.focus();
  }
}

function sameRect(a: Rect, b: Rect): boolean {
  return a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
}

function where(r: Rect): string {
  return `column ${r.x + 1}, row ${r.y + 1}`;
}

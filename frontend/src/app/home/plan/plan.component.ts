import {
  ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, inject, input, output, signal, viewChild, viewChildren,
} from '@angular/core';
import { ButtonComponent, IconComponent } from '../../ui';
import {
  EditMode, PLAN_COLS, PLAN_ROWS, PlanRoom, Rect, blockedNote, cellAt, cellDelta, checkPlacement, dragRect, dropRect, editKey, freeSpotFor,
  labelBox, outlinePath, squares, toggleSquare,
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
  templateUrl: './plan.component.html',
  styleUrl: './plan.component.css',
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
  /** A room was held down: switch its lights. */
  readonly toggleLights = output<string>();
  /** Edit mode: room `id` takes `rect` (already checked to fit). */
  readonly place = output<{ id: string; rect: Rect; cells?: string | null }>();

  protected readonly helpId = `plan-edit-help-${nextId++}`;
  protected readonly placed = computed(() => this.rooms().filter(r => !!r.rect));
  protected readonly focused = signal<string | null>(null);
  /** Room whose squares are being clicked on or off (the Reshape tool); null = not reshaping. */
  protected readonly reshaping = signal<string | null>(null);
  protected readonly cellStop = signal(0);
  protected readonly allSquares = Array.from({ length: PLAN_COLS * PLAN_ROWS }, (_, i) => i);
  protected readonly reshapeTarget = computed(() => this.placed().find(r => r.id === this.focused()) ?? null);
  private readonly reshapeRoom = computed(() => this.placed().find(r => r.id === this.reshaping()) ?? null);
  protected readonly mine = computed(() => { const r = this.reshapeRoom(); return r ? squares(r.rect!, r.cells) : new Set<number>(); });
  protected readonly others = computed(() => {
    const out = new Set<number>();
    for (const r of this.placed()) if (r.id !== this.reshaping()) for (const q of squares(r.rect!, r.cells)) out.add(q);
    return out;
  });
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
    return `${room.name}, ${room.cells ? 'custom shape' : `${r.w} by ${r.h}`}, ${where(r)}`;
  }

  protected outline(room: PlanRoom): string {
    return outlinePath(room.rect!, room.cells);
  }

  /** The room's label box in percent of the room's own box. */
  protected box(room: PlanRoom): { x: number; y: number; w: number; h: number } {
    const r = room.rect!;
    const b = labelBox(r, room.cells);
    return { x: (b.x / r.w) * 100, y: (b.y / r.h) * 100, w: (b.w / r.w) * 100, h: (b.h / r.h) * 100 };
  }

  protected roomName(id: string): string {
    return this.placed().find(r => r.id === id)?.name ?? '';
  }

  // ---- Reshape: click squares on or off ----------------------------------

  protected toggleReshape(): void {
    if (this.reshaping()) {
      this.reshaping.set(null);
      this.say('');
      return;
    }
    const room = this.reshapeTarget();
    if (!room) return;
    this.reshaping.set(room.id);
    this.cellStop.set([...squares(room.rect!, room.cells)][0]);
    this.say(`Reshaping ${room.name}: press a square to add it or take it away.`);
    afterNextRender(() => this.cellButton(this.cellStop())?.focus(), { injector: this.injector });
  }

  protected squareName(q: number): string {
    const col = q % PLAN_COLS, row = Math.floor(q / PLAN_COLS);
    const owner = this.mine().has(q) ? 'part of this room' : this.others().has(q) ? 'another room' : 'empty';
    return `Column ${col + 1}, row ${row + 1}: ${owner}`;
  }

  protected onSquare(q: number): void {
    const room = this.reshapeRoom();
    if (!room) return;
    const res = toggleSquare(room, q % PLAN_COLS, Math.floor(q / PLAN_COLS), this.placed());
    if (res.ok) {
      this.place.emit({ id: room.id, rect: res.rect, cells: res.cells });
      this.say(`${room.name} now covers ${squares(res.rect, res.cells).size} squares.`);
    } else {
      this.say(res.note, true);
    }
  }

  protected onCellKey(e: KeyboardEvent): void {
    const d: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -PLAN_COLS, ArrowDown: PLAN_COLS };
    const step = d[e.key];
    if (step === undefined) return;
    const from = this.cellStop();
    const to = from + step;
    if (to < 0 || to >= PLAN_COLS * PLAN_ROWS || (Math.abs(step) === 1 && Math.floor(to / PLAN_COLS) !== Math.floor(from / PLAN_COLS))) return;
    e.preventDefault();
    this.cellButton(to)?.focus();
  }

  private cellButton(q: number): HTMLElement | null {
    return this.grid().nativeElement.querySelector<HTMLElement>(`.cell[data-c="${q}"]`);
  }

  protected onRoomClick(id: string): void {
    // The press that just switched the lights must not also open the room.
    if (this.held) { this.held = false; return; }
    if (!this.editing()) this.select.emit(id);
  }

  private holdTimer: ReturnType<typeof setTimeout> | undefined;
  protected holding = false;
  private held = false;

  protected holdStart(id: string): void {
    if (this.editing()) return;
    this.held = false;
    this.holding = true;
    clearTimeout(this.holdTimer);
    this.holdTimer = setTimeout(() => { this.held = true; this.toggleLights.emit(id); }, 600);
  }

  protected holdEnd(): void {
    clearTimeout(this.holdTimer);
    this.holding = false;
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
    if (this.reshaping()) {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.toggleReshape();
      }
      return;
    }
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
    if (room.cells && k.mode === 'resize') {
      this.say(`${room.name} has its own shape. Use Reshape room to change it.`);
      return;
    }
    const rect = dragRect(room.rect!, k.mode, k.dx, k.dy);
    if (sameRect(rect, room.rect!)) {
      this.ghost.set(null);
      this.say(`${room.name} can't go further that way.`);
      return;
    }
    const p = checkPlacement(rect, room.id, this.placed(), room.cells);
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
    const p = checkPlacement(rect, d.room.id, this.placed(), d.mode === 'move' ? d.room.cells : null);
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
    // Moving keeps a room's shape; resizing or adding makes it a plain box again.
    this.place.emit({ id: room.id, rect, cells: mode === 'move' ? room.cells ?? null : null });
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

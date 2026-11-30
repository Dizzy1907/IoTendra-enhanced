import { ChangeDetectionStrategy, Component, ElementRef, computed, input, output, signal, viewChildren } from '@angular/core';
import { PlanRoom } from './plan-layout';
import { nearestRoom } from './plan-nav';

/**
 * The house drawn as a floor plan on the 12 x 8 grid. Each placed room is a button
 * ("Kitchen, 2 lights on"); one tab stop, arrows move between rooms, Enter selects,
 * Escape clears the selection. Rooms with a light on are tinted warm with a lamp dot.
 * Cells no room covers stay blank (Child users see only their rooms).
 */
@Component({
  selector: 'app-plan',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.is-editing]': 'editing()',
  },
  template: `
    <div class="plan" role="group" aria-label="Floor plan" (keydown)="onKey($event)">
      @for (room of placed(); track room.id) {
        <button
          #roomBtn
          type="button"
          class="room"
          [attr.data-id]="room.id"
          [class.is-lit]="lit().has(room.id)"
          [class.is-selected]="room.id === selectedId()"
          [style.grid-column]="room.rect!.x + 1 + ' / span ' + room.rect!.w"
          [style.grid-row]="room.rect!.y + 1 + ' / span ' + room.rect!.h"
          [attr.aria-label]="accessibleName(room)"
          [attr.aria-pressed]="room.id === selectedId()"
          [tabindex]="room.id === tabStop() ? 0 : -1"
          (focus)="focused.set(room.id)"
          (click)="select.emit(room.id)"
        >
          <span class="name">{{ room.name }}</span>
          @if (summaries()[room.id]) {
            <span class="summary">{{ summaries()[room.id] }}</span>
          }
          @if (lit().has(room.id)) {
            <span class="lamp" aria-hidden="true"></span>
            <span class="cb-lit" aria-hidden="true">Lights on</span>
          }
        </button>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      --wall-w: 5px;
    }
    .plan {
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

    @media (max-width: 899.98px) {
      :host {
        --wall-w: 4px;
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
  /** Layout editing (Task 9); view mode ignores it for now. */
  readonly editing = input(false);
  /** A room was chosen, or null to clear the selection. */
  readonly select = output<string | null>();

  protected readonly placed = computed(() => this.rooms().filter(r => !!r.rect));
  protected readonly focused = signal<string | null>(null);
  private readonly buttons = viewChildren<ElementRef<HTMLButtonElement>>('roomBtn');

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

  protected onKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      if (this.selectedId()) {
        e.preventDefault();
        this.select.emit(null);
      }
      return;
    }
    const from = (e.target as HTMLElement).closest<HTMLElement>('.room')?.dataset['id'] ?? null;
    const next = nearestRoom(this.placed(), from, e.key);
    if (next === null) return;
    e.preventDefault();
    this.focused.set(next);
    this.buttons().find(b => b.nativeElement.dataset['id'] === next)?.nativeElement.focus();
  }
}

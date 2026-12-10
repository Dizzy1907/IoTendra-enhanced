import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, model, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { SmartSceneService } from '../core/services/smart-scene.service';
import { DeviceService } from '../services/device.service';
import { SubAccountService } from '../services/sub-account.service';
import { IconComponent } from '../ui';
import { navItemsFor } from './nav-items';
import { type PaletteItem, search } from './palette-logic';

/**
 * Search anything: press / (or Ctrl+K) from any page. Pages, rooms, scenes and, for an admin, devices.
 * Arrow keys choose, Enter goes, Esc closes. The lists load once each time it opens, so they are never stale.
 */
@Component({
  selector: 'app-command-palette',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (open()) {
      <div class="scrim" (click)="close()"></div>
      <div class="box" role="dialog" aria-modal="true" aria-label="Search" (keydown)="keys($event)">
        <div class="field">
          <ui-icon name="search" [size]="18" class="mag" />
          <input
            #box
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-controls="palette-list"
            [attr.aria-expanded]="true"
            [attr.aria-activedescendant]="results().length ? 'pal-' + active() : null"
            placeholder="Search rooms, devices, scenes, pages"
            autocomplete="off"
            spellcheck="false"
            [value]="text()"
            (input)="onType($event)"
          />
        </div>
        <ul id="palette-list" class="list" role="listbox" aria-label="Results">
          @for (r of results(); track r.id; let i = $index) {
            @if (i === 0 || results()[i - 1].group !== r.group) { <li class="group" role="presentation">{{ r.group }}</li> }
            <li
              [id]="'pal-' + i"
              class="item"
              role="option"
              [class.is-active]="i === active()"
              [attr.aria-selected]="i === active()"
              (pointermove)="active.set(i)"
              (click)="go(r)"
            >
              <span class="label">{{ r.label }}</span>
              @if (r.hint) { <span class="hint">{{ r.hint }}</span> }
            </li>
          } @empty {
            <li class="none" role="presentation">{{ loading() ? 'Loading...' : 'Nothing matches that.' }}</li>
          }
        </ul>
        <p class="foot">Up and down to choose, Enter to open, Esc to close. Press <kbd>/</kbd> anywhere to search, <kbd>g</kbd> then <kbd>h</kbd>, <kbd>s</kbd>, <kbd>r</kbd>, <kbd>a</kbd> or <kbd>t</kbd> to jump to a page.</p>
      </div>
    }
  `,
  styles: `
    :host { font-family: var(--font); }
    .scrim { position: fixed; inset: 0; z-index: 70; background: color-mix(in srgb, #000 45%, transparent); animation: fade var(--dur-med) var(--ease) both; }
    .box {
      position: fixed; z-index: 71; top: 14vh; left: 50%; translate: -50% 0;
      width: min(560px, calc(100vw - 24px)); max-height: 70vh; display: flex; flex-direction: column;
      border: var(--border-w) solid var(--line); border-radius: var(--radius-tile);
      background: var(--surface); color: var(--ink); box-shadow: var(--shadow-overlay);
      overflow: hidden; animation: drop var(--dur-med) var(--ease) both;
    }
    .field { position: relative; border-bottom: var(--border-w) solid var(--line); }
    .mag { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); color: var(--muted); }
    input { all: unset; box-sizing: border-box; width: 100%; padding: 16px 16px 16px 44px; font-size: var(--text-md); }
    input::placeholder { color: var(--muted); }
    .list { margin: 0; padding: 6px; list-style: none; overflow-y: auto; scrollbar-width: none; }
    .list::-webkit-scrollbar { display: none; }
    .group { padding: 8px 10px 4px; color: var(--muted); font-size: var(--text-xs); font-weight: var(--weight-medium); }
    .item { display: flex; align-items: baseline; gap: 10px; padding: 9px 10px; border-radius: var(--radius-control); cursor: pointer; }
    .item.is-active { background: var(--accent-fill); color: var(--accent-ink); }
    .label { font-weight: var(--weight-medium); }
    .hint { color: var(--muted); font-size: var(--text-sm); }
    .item.is-active .hint { color: inherit; opacity: 0.8; }
    .none { padding: 14px 10px; color: var(--muted); }
    .foot { margin: 0; padding: 10px 16px; border-top: var(--border-w) solid var(--line); color: var(--muted); font-size: var(--text-xs); }
    kbd { padding: 1px 5px; border: var(--border-w) solid var(--line); border-radius: 4px; font: inherit; background: var(--surface-2); }
    @keyframes fade { from { opacity: 0; } }
    @keyframes drop { from { opacity: 0; transform: translateY(-8px) scale(0.98); } }
  `,
})
export class CommandPaletteComponent {
  /** The role in the URL, e.g. "Admin". */
  readonly role = input.required<string>();
  readonly isAdmin = input(false);
  readonly open = model(false);

  private readonly router = inject(Router);
  private readonly rooms = inject(SubAccountService);
  private readonly devices = inject(DeviceService);
  private readonly scenes = inject(SmartSceneService);
  private readonly box = viewChild<ElementRef<HTMLInputElement>>('box');

  protected readonly text = signal('');
  protected readonly active = signal(0);
  protected readonly loading = signal(false);
  private readonly data = signal<PaletteItem[]>([]);

  protected readonly results = computed(() => search([...this.pages(), ...this.data()], this.text()));
  private readonly pages = computed<PaletteItem[]>(() =>
    navItemsFor(this.role()).map(n => ({ id: 'page-' + n.path, group: 'Pages', label: n.label, go: ['/', this.role(), n.path] })),
  );

  constructor() {
    effect(() => {
      if (!this.open()) return;
      this.text.set('');
      this.active.set(0);
      this.load();
      setTimeout(() => this.box()?.nativeElement.focus());
    });
  }

  private load(): void {
    const role = this.role();
    this.loading.set(true);
    forkJoin({
      rooms: this.rooms.getAll().pipe(catchError(() => of([]))),
      devices: this.isAdmin() ? this.devices.getMyDevices().pipe(catchError(() => of([]))) : of([]),
      scenes: this.scenes.getAll().pipe(catchError(() => of([]))),
    }).subscribe(({ rooms, devices, scenes }) => {
      const roomName = new Map(rooms.map(r => [r.id, r.name]));
      this.data.set([
        ...rooms.map<PaletteItem>(r => ({ id: 'room-' + r.id, group: 'Rooms', label: r.name, go: ['/', role, 'home'], query: { room: r.id } })),
        ...scenes.map<PaletteItem>(s => ({ id: 'scene-' + s.id, group: 'Scenes', label: s.name, hint: s.roomName, go: ['/', role, 'scenes'] })),
        ...devices.map<PaletteItem>(d => ({
          id: 'dev-' + d.id, group: 'Devices', label: d.name, hint: (d.subAccountId && roomName.get(d.subAccountId)) || undefined,
          go: ['/', role, 'settings', 'devices'], query: { q: d.name },
        })),
      ]);
      this.loading.set(false);
    });
  }

  protected onType(e: Event): void {
    this.text.set((e.target as HTMLInputElement).value);
    this.active.set(0);
  }

  protected keys(e: KeyboardEvent): void {
    const n = this.results().length;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.close(); }
    else if (e.key === 'ArrowDown' && n) { e.preventDefault(); this.move(1, n); }
    else if (e.key === 'ArrowUp' && n) { e.preventDefault(); this.move(-1, n); }
    else if (e.key === 'Enter' && n) { e.preventDefault(); this.go(this.results()[this.active()]); }
    else if (e.key === 'Tab') e.preventDefault(); // one control inside: keep focus in the box
  }

  private move(by: number, n: number): void {
    this.active.update(i => (i + by + n) % n);
    setTimeout(() => document.getElementById('pal-' + this.active())?.scrollIntoView({ block: 'nearest' }));
  }

  protected close(): void {
    this.open.set(false);
  }

  protected go(item: PaletteItem): void {
    this.close();
    this.router.navigate(item.go, { queryParams: item.query });
  }
}

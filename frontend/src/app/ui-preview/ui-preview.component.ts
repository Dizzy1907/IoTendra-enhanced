import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ThemeService } from '../services/theme.service';
import { IconName, SegmentOption, ToastService, UI } from '../ui';

/** Temporary page (Admin): every UI kit component in every state. Removed in Task 17. */
@Component({
  selector: 'app-ui-preview',
  standalone: true,
  imports: [...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="top">
        <h1>UI kit</h1>
        <div class="theme">
          <ui-segmented label="Mode" [options]="modes" [value]="theme.state().mode" (valueChange)="setMode($event)" />
          <ui-segmented label="Accent" [options]="accents" [value]="theme.state().accent" (valueChange)="setAccent($event)" />
          <ui-switch [checked]="theme.state().colorblind" (checkedChange)="theme.set({ colorblind: $event })">Colorblind mode</ui-switch>
        </div>
      </header>

      <section>
        <h2>Tiles</h2>
        <div class="grid">
          <ui-tile label="Temperature" [value]="21.5" unit="°C">
            <p class="meta">Kitchen, updated 2 min ago</p>
          </ui-tile>
          <ui-tile label="Humidity" value="48" unit="%" />
          <ui-tile label="Lights">
            <ui-switch variant="lamp" [(checked)]="ceiling">Ceiling 1</ui-switch>
            <ui-switch variant="lamp" [(checked)]="counter">Counter strip</ui-switch>
            <ui-switch variant="lamp" [checked]="true" [disabled]="true">Hood light (offline)</ui-switch>
          </ui-tile>
          <ui-tile label="Window">
            <ui-segmented label="Kitchen window" [options]="windowSides" [(value)]="windowSide" />
            <ui-status [kind]="windowSide() === 'closed' ? 'ok' : 'warning'">{{ windowSide() === 'closed' ? 'Closed' : 'Open' }}</ui-status>
          </ui-tile>
          <ui-tile label="Front door">
            <ui-status kind="ok">Locked</ui-status>
            <button ui-button variant="secondary" type="button"><ui-icon name="unlock" [size]="18" />Unlock</button>
          </ui-tile>
          <ui-tile label="Empty tile" />
        </div>
      </section>

      <section>
        <h2>Switches</h2>
        <div class="row">
          <ui-switch variant="lamp" [(checked)]="lampA">Lamp off</ui-switch>
          <ui-switch variant="lamp" [(checked)]="lampB">Lamp on</ui-switch>
          <ui-switch variant="lamp" [checked]="true" [disabled]="true">Lamp on, disabled</ui-switch>
          <ui-switch [(checked)]="accA">Accent off</ui-switch>
          <ui-switch [(checked)]="accB">Accent on</ui-switch>
          <ui-switch [checked]="false" [disabled]="true">Accent off, disabled</ui-switch>
          <ui-switch label="Scene enabled" [(checked)]="accB" />
        </div>
      </section>

      <section>
        <h2>Buttons</h2>
        <div class="row">
          <button ui-button variant="primary" type="button">Save changes</button>
          <button ui-button variant="secondary" type="button">Cancel</button>
          <button ui-button variant="ghost" type="button">Edit layout</button>
          <button ui-button variant="danger" type="button"><ui-icon name="trash" [size]="18" />Delete room</button>
          <button ui-button variant="primary" type="button"><ui-icon name="plus" [size]="18" />Add room</button>
          <button ui-button variant="ghost" icon-only type="button" aria-label="Edit"><ui-icon name="edit" /></button>
        </div>
        <div class="row">
          <button ui-button variant="primary" type="button" disabled>Save changes</button>
          <button ui-button variant="secondary" type="button" disabled>Cancel</button>
          <button ui-button variant="ghost" type="button" disabled>Edit layout</button>
          <button ui-button variant="danger" type="button" disabled>Delete room</button>
        </div>
      </section>

      <section>
        <h2>Segmented</h2>
        <div class="row">
          <ui-segmented label="Mode example" [options]="modes" [(value)]="segMode" />
          <ui-segmented label="Window side" [options]="sides" [(value)]="segSide" />
          <ui-segmented label="Disabled example" [options]="sides" value="right" [disabled]="true" />
        </div>
      </section>

      <section>
        <h2>Status</h2>
        <div class="row">
          <ui-status kind="ok">Locked</ui-status>
          <ui-status kind="warning">Window open</ui-status>
          <ui-status kind="alert">Smoke detected</ui-status>
          <ui-status kind="info">Updating</ui-status>
        </div>
      </section>

      <section>
        <h2>Fields</h2>
        <div class="grid fields">
          <ui-field label="Room name" hint="Shown on the plan and in the room panel.">
            <input type="text" placeholder="Kitchen" />
          </ui-field>
          <ui-field label="Email" [error]="emailError()">
            <input type="email" [value]="email()" (input)="email.set($any($event.target).value)" />
          </ui-field>
          <ui-field label="Sensor type">
            <select>
              <option>Temperature</option>
              <option>Humidity</option>
              <option>Motion</option>
            </select>
          </ui-field>
          <ui-field label="Message">
            <textarea placeholder="What happened, and when?"></textarea>
          </ui-field>
          <ui-field label="Device ID">
            <input type="text" value="esp32-kitchen-01" disabled />
          </ui-field>
        </div>
      </section>

      <section>
        <h2>Empty</h2>
        <div class="grid">
          <ui-tile label="Scenes">
            <ui-empty icon="scenes" message="No scenes yet. A scene sets several devices at once." actionLabel="Create scene" (action)="toast.show('Create scene clicked')" />
          </ui-tile>
          <ui-tile label="Activity">
            <ui-empty message="Nothing happened in this period." />
          </ui-tile>
        </div>
      </section>

      <section>
        <h2>Icons</h2>
        <ul class="icons">
          @for (n of icons; track n) {
            <li><ui-icon [name]="n" /><span>{{ n }}</span></li>
          }
        </ul>
      </section>

      <section>
        <h2>Overlays</h2>
        <div class="row">
          <button ui-button variant="secondary" type="button" (click)="sheetOpen.set(true)">Open sheet</button>
          <button ui-button variant="danger" type="button" (click)="deleteOpen.set(true)">Delete room</button>
          <button ui-button variant="secondary" type="button" (click)="runOpen.set(true)">Run scene</button>
          <button ui-button variant="secondary" type="button" (click)="toast.show('Kitchen ceiling 1 turned off')">Show toast</button>
          <button ui-button variant="secondary" type="button" (click)="toast.show('Could not reach Kitchen ceiling 1. It is back on.', 'error')">Show error toast</button>
        </div>
      </section>
    </div>

    <ui-sheet heading="Kitchen" [open]="sheetOpen()" (close)="sheetOpen.set(false)">
      <div class="sheet-body">
        <ui-tile label="Climate" [value]="21.5" unit="°C"><p class="meta">Humidity 48%</p></ui-tile>
        <ui-tile label="Lights">
          <ui-switch variant="lamp" [(checked)]="ceiling">Ceiling 1</ui-switch>
          <ui-switch variant="lamp" [(checked)]="counter">Counter strip</ui-switch>
        </ui-tile>
        <ui-tile label="Window">
          <ui-segmented label="Kitchen window" [options]="windowSides" [(value)]="windowSide" />
        </ui-tile>
      </div>
    </ui-sheet>

    <ui-dialog
      [open]="deleteOpen()"
      title="Delete Kitchen?"
      confirmLabel="Delete room"
      [danger]="true"
      (confirm)="deleteOpen.set(false); toast.show('Kitchen deleted')"
      (cancel)="deleteOpen.set(false)"
    >
      Its 4 devices become unassigned. This cannot be undone.
    </ui-dialog>

    <ui-dialog
      [open]="runOpen()"
      title="Run Good night?"
      confirmLabel="Run scene"
      (confirm)="runOpen.set(false); toast.show('Good night ran')"
      (cancel)="runOpen.set(false)"
    >
      Turns off 6 lights and locks the front door.
    </ui-dialog>
  `,
  styles: `
    :host {
      /* Old fixed navbar height; the new shell (later task) sets its own. */
      --sheet-top: 64px;
    }
    .page {
      max-width: 1120px;
      margin: 0 auto;
      padding: 32px 24px 96px;
      font-family: var(--font);
      color: var(--ink);
      display: flex;
      flex-direction: column;
      gap: 40px;
    }
    .top {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
    .theme {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
    }
    section {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      gap: 12px;
    }
    .grid.fields {
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: 20px;
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px 20px;
    }
    .meta {
      color: var(--muted);
      font-size: var(--text-xs);
    }
    .icons {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
      gap: 4px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .icons li {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px;
      color: var(--muted);
      font-size: var(--text-xs);
    }
    .icons ui-icon {
      color: var(--ink);
    }
    .sheet-body {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
  `,
})
export class UiPreviewComponent {
  protected readonly theme = inject(ThemeService);
  protected readonly toast = inject(ToastService);

  protected readonly modes: SegmentOption[] = [
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
    { value: 'system', label: 'System' },
  ];
  protected readonly accents: SegmentOption[] = [
    { value: 'amber', label: 'Amber' },
    { value: 'sage', label: 'Sage' },
    { value: 'sky', label: 'Sky' },
    { value: 'rose', label: 'Rose' },
  ];
  protected readonly sides: SegmentOption[] = [
    { value: 'left', label: 'Left' },
    { value: 'right', label: 'Right' },
  ];
  protected readonly windowSides: SegmentOption[] = [
    { value: 'closed', label: 'Closed' },
    { value: 'left', label: 'Left' },
    { value: 'right', label: 'Right' },
  ];
  protected readonly icons: IconName[] = [
    'home', 'scenes', 'rules', 'activity', 'settings', 'bell', 'user', 'mic', 'lamp', 'window', 'curtain', 'door', 'lock',
    'unlock', 'thermometer', 'droplet', 'motion', 'smoke', 'leak', 'plus', 'edit', 'trash', 'close', 'check', 'warning',
    'chevron', 'info', 'alert',
  ];

  protected readonly ceiling = signal(true);
  protected readonly counter = signal(false);
  protected readonly lampA = signal(false);
  protected readonly lampB = signal(true);
  protected readonly accA = signal(false);
  protected readonly accB = signal(true);
  protected readonly windowSide = signal('closed');
  protected readonly segMode = signal('system');
  protected readonly segSide = signal('left');
  protected readonly email = signal('admin@');
  protected readonly emailError = computed(() =>
    /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(this.email()) ? '' : 'Enter an email like name@example.com.',
  );

  protected readonly sheetOpen = signal(false);
  protected readonly deleteOpen = signal(false);
  protected readonly runOpen = signal(false);

  protected setMode(v: string): void {
    if (v === 'light' || v === 'dark' || v === 'system') this.theme.set({ mode: v });
  }

  protected setAccent(v: string): void {
    if (v === 'amber' || v === 'sage' || v === 'sky' || v === 'rose') this.theme.set({ accent: v });
  }
}

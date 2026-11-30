import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

/** Frame for the Settings pages: a sub-nav and the child route. */
@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="frame">
      <h1>Settings</h1>
      <nav aria-label="Settings">
        @for (t of tabs; track t.path) {
          <a [routerLink]="t.path" routerLinkActive="is-active" ariaCurrentWhenActive="page">{{ t.label }}</a>
        }
      </nav>
      <router-outlet />
    </div>
  `,
  styles: `
    :host { display: block; }
    .frame { max-width: 880px; margin: 0 auto; padding: 28px 16px 40px; }
    h1 { font-size: var(--text-xl); font-weight: var(--weight-semibold); margin-bottom: 12px; }
    nav { display: flex; gap: 4px; overflow-x: auto; overflow-y: hidden; scrollbar-width: none; border-bottom: var(--border-w) solid var(--line); margin-bottom: 20px; }
    a {
      flex: none; padding: 10px 12px; margin-bottom: calc(-1 * var(--border-w));
      color: var(--muted); text-decoration: none; border-bottom: 2px solid transparent;
      font-weight: var(--weight-medium);
    }
    a:hover { color: var(--ink); }
    a.is-active { color: var(--ink); border-bottom-color: var(--focus); }
    a:focus-visible { outline: var(--focus-w) solid var(--focus); outline-offset: -2px; border-radius: var(--radius-control); }
  `,
})
export class SettingsComponent {
  protected readonly tabs = [
    { path: 'devices', label: 'Devices' },
    { path: 'rooms', label: 'Rooms' },
    { path: 'users', label: 'Users and roles' },
    { path: 'contacts', label: 'Security contacts' },
  ];
}

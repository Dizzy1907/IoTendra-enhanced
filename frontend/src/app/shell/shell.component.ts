import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { DashboardApiService } from '../services/dashboard-api.service';
import { SignalRService } from '../services/signalr.service';
import { ThemeService } from '../services/theme.service';
import { ButtonComponent, IconComponent, type IconName, SegmentedComponent, SheetComponent, ToastService } from '../ui';
import { navItemsFor, roleSegment } from './nav-items';

/**
 * Signed-in frame for every `/:role/...` page.
 * 900 px and up: one top bar (name, pages, notifications, profile menu).
 * Below: a slim top bar (name, notifications, profile menu) and the pages as a bottom tab bar.
 * Also turns live alarms from the hub into toasts. The toast host itself stays in AppComponent.
 */
@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ButtonComponent, IconComponent, SegmentedComponent, SheetComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:click)': 'onDocClick($event)',
    '(document:keydown.escape)': 'closeMenu(true)',
  },
  template: `
    <a class="skip" href="#main" (click)="skip($event)">Skip to content</a>

    <header class="bar">
      <a class="name" [routerLink]="['/', role(), 'home']">IoTendra</a>

      <nav class="pages" aria-label="Pages">
        @for (item of items(); track item.path) {
          <a
            class="page"
            [routerLink]="['/', role(), item.path]"
            routerLinkActive="is-active"
            ariaCurrentWhenActive="page"
          >
            <ui-icon [name]="icon(item.icon)" [size]="18" />
            {{ item.label }}
          </a>
        }
      </nav>

      <div class="tools">
        <button
          ui-button
          variant="ghost"
          type="button"
          class="bell"
          [attr.aria-label]="unread() ? 'Notifications, ' + unread() + ' unread' : 'Notifications'"
          (click)="notesOpen.set(true)"
        >
          <ui-icon name="bell" />
          @if (unread()) {
            <span class="count num" aria-hidden="true">{{ unread() > 99 ? '99+' : unread() }}</span>
          }
        </button>

        <div class="menu-wrap" #menuWrap (focusout)="onMenuFocusOut($event)">
          <button
            ui-button
            variant="ghost"
            type="button"
            class="me"
            [attr.aria-expanded]="menuOpen()"
            aria-controls="profile-menu"
            [attr.aria-label]="'Account menu, ' + userName()"
            (click)="menuOpen.set(!menuOpen())"
          >
            <span class="avatar" aria-hidden="true">{{ initial() }}</span>
            <span class="me-name">{{ userName() }}</span>
            <ui-icon name="chevron" [size]="16" class="chev" />
          </button>

          @if (menuOpen()) {
            <div class="menu" id="profile-menu">
              <div class="who">
                <span class="who-name">{{ userName() }}</span>
                <span class="who-role">{{ role() }}</span>
              </div>
              <a class="item" [routerLink]="['/', role(), 'profile']" (click)="closeMenu()">
                Profile
              </a>
              <a class="item" [routerLink]="['/', role(), 'support']" (click)="closeMenu()">
                Support
              </a>
              <div class="mode">
                <ui-segmented label="Appearance" [options]="modes" [value]="theme.effectiveMode()" (valueChange)="setMode($event)" />
              </div>
              <button type="button" class="item" (click)="logout()">
                Log out
              </button>
            </div>
          }
        </div>
      </div>
    </header>

    <main id="main" class="main" tabindex="-1" #main>
      <router-outlet />
    </main>

    <nav class="tabs" aria-label="Pages">
      @for (item of items(); track item.path) {
        <a
          class="tab"
          [routerLink]="['/', role(), item.path]"
          routerLinkActive="is-active"
          ariaCurrentWhenActive="page"
        >
          <span class="tab-icon"><ui-icon [name]="icon(item.icon)" /></span>
          {{ item.label }}
        </a>
      }
    </nav>

    <ui-sheet heading="Notifications" [open]="notesOpen()" (close)="notesOpen.set(false)">
      @if (notes().length) {
        <ul class="notes">
          @for (n of notes(); track n.id) {
            <li class="note" [class.is-alert]="n.type === 'alert'">
              <div class="note-text">
                <span class="note-title">
                  @if (n.type === 'alert') {
                    <ui-icon name="alert" [size]="16" label="Alert" />
                  } @else if (n.type === 'warning') {
                    <ui-icon name="warning" [size]="16" label="Warning" />
                  }
                  {{ n.title }}
                </span>
                <span class="note-msg">{{ n.message }}</span>
                <span class="note-time">{{ n.time }}</span>
              </div>
              <button ui-button variant="ghost" type="button" (click)="dismiss(n.id)" [attr.aria-label]="'Dismiss ' + n.title">
                Dismiss
              </button>
            </li>
          }
        </ul>
        <button ui-button variant="secondary" type="button" class="clear" (click)="clearAll()">Clear all</button>
      } @else {
        <p class="none">No notifications. Alarms and rule alerts show up here.</p>
      }
    </ui-sheet>
  `,
  styles: `
    :host {
      --bar-h: 56px;
      --tabs-h: 64px;
      /* Side sheets open below the top bar. */
      --sheet-top: var(--bar-h);
      display: flex;
      flex-direction: column;
      min-height: 100vh;
      background: var(--bg);
      color: var(--ink);
      font-family: var(--font);
    }

    .skip {
      position: absolute;
      left: 12px;
      top: -48px;
      z-index: 50;
      padding: 8px 12px;
      border-radius: var(--radius-control);
      background: var(--surface);
      color: var(--ink);
    }
    .skip:focus {
      top: 8px;
    }

    /* Top bar */
    .bar {
      position: sticky;
      top: 0;
      z-index: 30;
      display: flex;
      align-items: center;
      gap: 24px;
      height: var(--bar-h);
      padding: 0 16px 0 24px;
      background: var(--surface);
      border-bottom: var(--border-w) solid var(--line);
    }
    .name {
      color: var(--ink);
      font-size: var(--text-md);
      font-weight: var(--weight-semibold);
      text-decoration: none;
    }
    .pages {
      display: flex;
      gap: 4px;
    }
    .page {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      height: 36px;
      padding: 0 12px;
      border-radius: var(--radius-control);
      color: var(--muted);
      font-weight: var(--weight-medium);
      text-decoration: none;
    }
    .page:hover {
      background: var(--surface-2);
      color: var(--ink);
    }
    .page.is-active {
      background: var(--accent-fill);
      color: var(--accent-ink);
      font-weight: var(--weight-semibold);
    }

    .tools {
      display: flex;
      align-items: center;
      gap: 4px;
      margin-left: auto;
    }
    .bell {
      position: relative;
      padding: 0 10px;
      gap: 6px;
    }
    .count {
      min-width: 20px;
      height: 20px;
      padding: 0 6px;
      border-radius: var(--radius-chip);
      background: var(--accent-fill);
      color: var(--accent-ink);
      font-size: var(--text-xs);
      font-weight: var(--weight-semibold);
      line-height: 20px;
      text-align: center;
    }

    .menu-wrap {
      position: relative;
    }
    .me {
      padding: 0 8px 0 4px;
    }
    .avatar {
      display: inline-grid;
      place-items: center;
      width: 28px;
      height: 28px;
      border-radius: var(--radius-chip);
      background: var(--surface-2);
      border: var(--border-w) solid var(--line);
      font-size: var(--text-xs);
      font-weight: var(--weight-semibold);
    }
    .chev {
      color: var(--muted);
      transform: rotate(90deg);
    }
    .menu {
      position: absolute;
      right: 0;
      top: calc(100% + 6px);
      z-index: 35;
      display: flex;
      flex-direction: column;
      width: 240px;
      padding: 6px;
      background: var(--surface);
      border: var(--border-w) solid var(--line);
      border-radius: var(--radius-control);
      box-shadow: var(--shadow-overlay);
    }
    .who {
      display: flex;
      flex-direction: column;
      padding: 8px 10px 10px;
      border-bottom: var(--border-w) solid var(--line);
      margin-bottom: 4px;
    }
    .who-name {
      font-weight: var(--weight-semibold);
    }
    .who-role {
      color: var(--muted);
      font-size: var(--text-xs);
    }
    .item {
      display: flex;
      align-items: center;
      gap: 10px;
      height: 36px;
      padding: 0 10px;
      border: 0;
      border-radius: var(--radius-control);
      background: transparent;
      color: var(--ink);
      text-align: left;
      text-decoration: none;
      cursor: pointer;
    }
    .item:hover {
      background: var(--surface-2);
    }
    .mode {
      padding: 8px 4px;
      margin: 4px 0;
      border-top: var(--border-w) solid var(--line);
      border-bottom: var(--border-w) solid var(--line);
    }

    .main {
      flex: 1;
      outline: none;
    }

    /* Bottom tab bar (phone) */
    .tabs {
      display: none;
    }

    @media (max-width: 899.98px) {
      .bar {
        gap: 12px;
        padding: 0 8px 0 16px;
      }
      .pages,
      .me-name {
        display: none;
      }
      .main {
        padding-bottom: calc(var(--tabs-h) + env(safe-area-inset-bottom));
      }
      .tabs {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 30;
        display: flex;
        height: calc(var(--tabs-h) + env(safe-area-inset-bottom));
        padding-bottom: env(safe-area-inset-bottom);
        background: var(--surface);
        border-top: var(--border-w) solid var(--line);
      }
      .tab {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 2px;
        color: var(--muted);
        font-size: var(--text-xs);
        font-weight: var(--weight-medium);
        text-decoration: none;
      }
      .tab-icon {
        display: grid;
        place-items: center;
        width: 48px;
        height: 28px;
        border-radius: var(--radius-chip);
      }
      .tab.is-active {
        color: var(--accent-ink);
        font-weight: var(--weight-semibold);
      }
      .tab.is-active .tab-icon {
        background: var(--accent-fill);
      }
      .tab:focus-visible {
        outline-offset: -4px;
      }
    }

    /* Notifications */
    .notes {
      list-style: none;
      margin: 0 0 16px;
      padding: 0;
    }
    .note {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      padding: 12px 0;
      border-bottom: var(--border-w) solid var(--line);
    }
    .note-text {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .note-title {
      display: flex;
      align-items: center;
      gap: 6px;
      font-weight: var(--weight-semibold);
    }
    .is-alert .note-title {
      color: var(--alert-ink);
    }
    .note-msg {
      overflow-wrap: anywhere;
    }
    .note-time {
      color: var(--muted);
      font-size: var(--text-xs);
    }
    .none {
      color: var(--muted);
    }
  `,
})
export class ShellComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly dashboard = inject(DashboardApiService);
  private readonly toast = inject(ToastService);
  protected readonly theme = inject(ThemeService);

  private readonly user = toSignal(this.auth.currentUser$, { initialValue: this.auth.currentUser });
  /** URL role segment, e.g. "Admin" (same casing as roleGuard). */
  protected readonly role = computed(() => roleSegment(this.user()?.role ?? ''));
  protected readonly items = computed(() => navItemsFor(this.role()));
  protected readonly userName = computed(() => this.user()?.userName ?? '');
  protected readonly initial = computed(() => this.userName().charAt(0).toUpperCase());

  protected readonly notes = toSignal(this.dashboard.notifications$, { initialValue: [] });
  protected readonly unread = computed(() => this.notes().length);
  protected readonly notesOpen = signal(false);
  protected readonly menuOpen = signal(false);

  protected readonly modes = [
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ];

  private readonly menuWrap = viewChild<ElementRef<HTMLElement>>('menuWrap');
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  constructor() {
    this.dashboard.refreshNotifications();

    // Live alarms (smoke, leak, rule alerts) become toasts that stay until dismissed.
    const signalR = inject(SignalRService);
    effect(() => {
      const alarm = signalR.latestAlarm();
      if (alarm) untracked(() => this.toast.show(`${alarm.ruleName}: ${alarm.message}`, 'error'));
    });

    this.router.events
      .pipe(
        filter(e => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.menuOpen.set(false));
  }

  protected icon(name: string): IconName {
    return name as IconName;
  }

  protected setMode(mode: string): void {
    this.theme.set({ mode: mode as 'light' | 'dark' });
  }

  protected closeMenu(returnFocus = false): void {
    if (!this.menuOpen()) return;
    this.menuOpen.set(false);
    if (returnFocus) this.menuWrap()?.nativeElement.querySelector<HTMLElement>('.me')?.focus();
  }

  protected onDocClick(e: MouseEvent): void {
    if (this.menuOpen() && !this.menuWrap()?.nativeElement.contains(e.target as Node)) this.menuOpen.set(false);
  }

  /** Tabbing out of the open menu closes it (clicks outside are handled by onDocClick). */
  protected onMenuFocusOut(e: FocusEvent): void {
    const next = e.relatedTarget as Node | null;
    if (this.menuOpen() && next && !this.menuWrap()?.nativeElement.contains(next)) this.menuOpen.set(false);
  }

  protected skip(e: Event): void {
    e.preventDefault();
    this.main().nativeElement.focus();
  }

  protected dismiss(id: string): void {
    this.dashboard.dismissNotification(id).subscribe({
      error: () => this.toast.show('Could not dismiss the notification. Try again.', 'error'),
    });
  }

  protected clearAll(): void {
    this.dashboard.clearAllNotifications(!this.auth.isChild()).subscribe({
      error: () => this.toast.show('Could not clear notifications. Try again.', 'error'),
    });
  }

  protected logout(): void {
    this.menuOpen.set(false);
    this.auth.logout();
  }
}

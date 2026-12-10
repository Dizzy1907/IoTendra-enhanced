import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { DashboardApiService } from '../services/dashboard-api.service';
import { SignalRService } from '../services/signalr.service';
import { ThemeService } from '../services/theme.service';
import { ButtonComponent, IconComponent, type IconName, SegmentedComponent, SheetComponent, ToastService, recall, remember } from '../ui';
import { navItemsFor, roleSegment } from './nav-items';
import { CommandPaletteComponent } from './command-palette.component';
import { NotificationStackComponent } from './notification-stack.component';
import { StackItem, TIER_LABEL, stackItems, tierOf } from './notification-tier';

/**
 * Signed-in frame for every `/:role/...` page.
 * 900 px and up: one top bar (name, pages, notifications, profile menu).
 * Below: a slim top bar (name, notifications, profile menu) and the pages as a bottom tab bar.
 * Live alarms from the hub become notifications; the ones that need attention are stacked on screen.
 */
@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ButtonComponent, IconComponent, SegmentedComponent, SheetComponent, NotificationStackComponent, CommandPaletteComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:click)': 'onDocClick($event)',
    '(document:keydown.escape)': 'closeMenu(true)',
    '(document:keydown)': 'onShortcut($event)',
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
        <button ui-button variant="ghost" icon-only type="button" aria-label="Search (press /)" aria-keyshortcuts="/" (click)="paletteOpen.set(true)">
          <ui-icon name="search" />
        </button>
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
                <ui-icon name="user" [size]="16" />
                Profile
              </a>
              <a class="item" [routerLink]="['/', role(), 'support']" (click)="closeMenu()">
                <ui-icon name="help" [size]="16" />
                Support
              </a>
              <div class="mode">
                <ui-segmented label="Appearance" [options]="modes" [value]="theme.effectiveMode()" (valueChange)="setMode($event)" />
              </div>
              <button type="button" class="item" (click)="logout()">
                <ui-icon name="logout" [size]="16" />
                Log out
              </button>
            </div>
          }
        </div>
      </div>
    </header>

    <main id="main" class="main" [class.has-stack]="stack().length > 0" tabindex="-1" #main>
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

    <app-command-palette [role]="role()" [isAdmin]="isAdminUser()" [(open)]="paletteOpen" />

    <app-notification-stack [items]="stack()" [away]="notesOpen()" (dismiss)="dismissStack($event)" (snooze)="snoozeStack($event)" (dismissAll)="clearAll()" (openList)="notesOpen.set(true)" />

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
                  @if (tierLabel(n); as tier) { <span class="note-tier">{{ tier }}</span> }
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
    .item ui-icon {
      color: var(--focus);
    }
    /* Light / Dark as one full-width pill. */
    .mode {
      padding: 8px 4px;
      margin: 4px 0;
      border-top: var(--border-w) solid var(--line);
      border-bottom: var(--border-w) solid var(--line);
    }
    .mode ui-segmented {
      display: flex;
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
    .note-tier {
      padding: 0 8px;
      border: 1px solid currentColor;
      border-radius: var(--radius-chip);
      font-size: var(--text-xs);
      font-weight: var(--weight-medium);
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
  protected readonly isAdminUser = computed(() => this.user()?.role === 'Admin');
  protected readonly items = computed(() => navItemsFor(this.role()));
  protected readonly userName = computed(() => this.user()?.userName ?? '');
  protected readonly initial = computed(() => this.userName().charAt(0).toUpperCase());

  protected readonly notes = toSignal(this.dashboard.notifications$, { initialValue: [] });
  protected readonly unread = computed(() => this.notes().length);
  /** What needs attention, most urgent first: shown stacked on screen until dismissed. */
  /** Cards hidden for a while: key -> time they come back. Kept on this device. */
  private readonly snoozed = signal<Record<string, number>>(recall('notes.snoozed', {}));
  private readonly clock = signal(Date.now());
  protected readonly stack = computed(() => stackItems(this.notes()).filter(i => !((this.snoozed()[i.key] ?? 0) > this.clock())));
  protected readonly notesOpen = signal(false);
  protected readonly paletteOpen = signal(false);
  private pendingG = 0;

  /** "/" or Ctrl+K opens the search; "g" then a letter jumps to a page. Ignored while typing or when a dialog is open. */
  protected onShortcut(e: KeyboardEvent): void {
    const t = e.target as HTMLElement | null;
    const typing = !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); this.paletteOpen.set(true); return; }
    if (typing || e.ctrlKey || e.metaKey || e.altKey || this.paletteOpen()) return;
    if (e.key === '/') { e.preventDefault(); this.paletteOpen.set(true); return; }
    const to: Record<string, string> = { h: 'home', s: 'scenes', r: 'rules', a: 'activity', t: 'settings' };
    if (this.pendingG && Date.now() - this.pendingG < 1200 && to[e.key]) {
      this.pendingG = 0;
      if (this.items().some(i => i.path === to[e.key])) this.router.navigate(['/', this.role(), to[e.key]]);
      return;
    }
    this.pendingG = e.key === 'g' ? Date.now() : 0;
  }
  protected readonly menuOpen = signal(false);

  protected readonly modes = [
    { value: 'light', label: 'Light', icon: 'sun' as const },
    { value: 'dark', label: 'Dark', icon: 'moon' as const },
  ];

  private readonly menuWrap = viewChild<ElementRef<HTMLElement>>('menuWrap');
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  constructor() {
    // Lets a snoozed card come back on time.
    setInterval(() => this.clock.set(Date.now()), 60_000);
    this.dashboard.refreshNotifications();

    // Live alarms arrive as notifications (see SignalRService) and show in the on-screen stack.
    inject(SignalRService);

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

  protected tierLabel(n: { type: 'info' | 'warning' | 'alert'; title: string; message: string }): string {
    const t = tierOf(n);
    return t === 'info' ? '' : TIER_LABEL[t];
  }

  protected snoozeStack(e: { item: StackItem; hours: number }): void {
    const next = { ...this.snoozed(), [e.item.key]: Date.now() + e.hours * 3_600_000 };
    for (const k of Object.keys(next)) if (next[k] <= Date.now()) delete next[k];
    this.snoozed.set(next);
    remember('notes.snoozed', next);
    const label = e.hours === 1 ? 'an hour' : e.hours === 24 ? 'a day' : 'a week';
    this.toast.show(`${e.item.title} hidden for ${label}. It stays in the bell list.`);
  }

  protected dismissStack(item: StackItem): void {
    for (const id of item.ids) this.dismiss(id);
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

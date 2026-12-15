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
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.css',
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

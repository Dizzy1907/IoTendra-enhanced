import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { ThemeService } from '../services/theme.service';
import { ACCENTS, Accent, ThemeMode } from '../theme/theme-prefs';
import { UI, ToastService } from '../ui';
import { NotificationPrefs, parseNotificationPrefs } from './notification-prefs';
import { environment } from '../../environments/environment';

const MODES = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];
const UNITS = [
  { value: 'C', label: 'Celsius' },
  { value: 'F', label: 'Fahrenheit' },
];
const ACCENT_NAMES: Record<Accent, string> = { amber: 'Amber', sage: 'Sage', sky: 'Sky', rose: 'Rose' };

/** Profile: account details and photo, notification preferences, and Appearance (theme, via ThemeService only). */
@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [UI, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="frame">
      <h1>Profile</h1>

      <section aria-labelledby="h-account">
        <h2 id="h-account">Account</h2>
        <div class="photo">
          @if (user()?.profilePictureUrl) {
            <img class="avatar" [src]="photoSrc(user()?.profilePictureUrl)" alt="Your profile photo" />
          } @else {
            <span class="avatar initial" aria-hidden="true">{{ initial() }}</span>
          }
          <div>
            <input #file class="visually-hidden" type="file" accept="image/*" tabindex="-1" aria-hidden="true" (change)="onPhoto($event)" />
            <button ui-button variant="secondary" type="button" [disabled]="uploading()" (click)="file.click()">
              {{ uploading() ? 'Uploading photo' : 'Change photo' }}
            </button>
            <p class="hint">JPG or PNG.</p>
          </div>
        </div>

        <form class="form" (ngSubmit)="saveAccount()">
          <ui-field label="Username" [error]="nameError()">
            <input name="userName" autocomplete="username" [(ngModel)]="userName" [disabled]="!canRename()" />
          </ui-field>
          @if (!isChild()) {
            <ui-field label="Email" hint="Your email is used to sign in and cannot be changed here.">
              <input name="email" type="email" [value]="user()?.email ?? ''" disabled />
            </ui-field>
            <ui-field label="Phone number">
              <input name="phone" type="tel" autocomplete="tel" [(ngModel)]="phone" />
            </ui-field>
          }
          <div class="actions">
            <button ui-button variant="primary" type="submit" [disabled]="saving()">{{ saving() ? 'Saving' : 'Save changes' }}</button>
          </div>
        </form>
      </section>

      <section aria-labelledby="h-password">
        <h2 id="h-password">Password</h2>
        <form class="form" (ngSubmit)="changePassword()">
          <ui-field label="Current password">
            <input name="current" type="password" autocomplete="current-password" required [(ngModel)]="currentPassword" />
          </ui-field>
          <ui-field label="New password" hint="At least 8 characters, with a capital letter, a small letter, a number and a symbol." [error]="passwordError()">
            <input name="new" type="password" autocomplete="new-password" required [(ngModel)]="newPassword" />
          </ui-field>
          <div class="actions">
            <button ui-button variant="secondary" type="submit" [disabled]="changing()">{{ changing() ? 'Changing' : 'Change password' }}</button>
          </div>
        </form>
      </section>

      <section aria-labelledby="h-notify">
        <h2 id="h-notify">Notifications</h2>
        <div class="master" [class.is-on]="notify().notifications">
          <ui-switch [checked]="notify().notifications" (checkedChange)="saveNotify({ notifications: $event })">
            <span class="master-title">Send me alerts</span>
          </ui-switch>
          <p class="master-hint">{{ notify().notifications ? 'Alarms always show in the app.' : 'No email or texts. Alarms still show in the app.' }}</p>
        </div>
        @if (!isChild()) {
          <div class="ways" [class.is-open]="notify().notifications" [attr.inert]="notify().notifications ? null : ''">
            <div class="ways-in">
              <div class="rows sub">
                <div class="row">
                  <ui-switch [checked]="notify().notifyByEmail" (checkedChange)="saveNotify({ notifyByEmail: $event })">By email</ui-switch>
                </div>
                <div class="row">
                  <ui-switch [checked]="notify().notifyBySms" (checkedChange)="saveNotify({ notifyBySms: $event })">By text message</ui-switch>
                </div>
              </div>
            </div>
          </div>
          <div class="rows">
            <div class="row">
              <span class="row-label">Temperature unit</span>
              <ui-segmented label="Temperature unit" [options]="units" [value]="notify().tempUnit" (valueChange)="saveNotify({ tempUnit: $any($event) })" />
            </div>
          </div>
        }
        @if (notifyError()) {
          <ui-status kind="alert">{{ notifyError() }}</ui-status>
        }
      </section>

      <section aria-labelledby="h-appearance">
        <h2 id="h-appearance">Appearance</h2>
        <div class="appearance">
          <div class="controls">
            <div class="group">
              <span class="group-label">Mode</span>
              <ui-segmented label="Mode" [options]="modes" [value]="theme.state().mode" (valueChange)="setMode($event)" />
              @if (theme.state().mode === 'system') {
                <p class="hint">Follows your device: {{ theme.effectiveMode() }} right now.</p>
              }
            </div>

            <fieldset class="group">
              <legend class="group-label">Accent</legend>
              <div class="swatches">
                @for (a of accents; track a) {
                  <label class="accent" [class.is-picked]="theme.state().accent === a">
                    <input type="radio" name="accent" class="visually-hidden" [value]="a" [checked]="theme.state().accent === a" (change)="theme.set({ accent: a })" />
                    <span class="swatch" [attr.data-accent]="a" aria-hidden="true">
                      @if (theme.state().accent === a) { <span class="tick"><ui-icon name="check" [size]="12" /></span> }
                    </span>
                    <span class="accent-name">{{ names[a] }}</span>
                  </label>
                }
              </div>
            </fieldset>

            <div class="group">
              <ui-switch [checked]="theme.state().colorblind" (checkedChange)="theme.set({ colorblind: $event })">Colorblind mode</ui-switch>
              <p class="hint">Adds shapes and words to every status and uses colours that are easier to tell apart.</p>
            </div>
          </div>

          <ui-tile class="preview" label="Preview">
            <div class="mini" [class.is-lit]="lampOn()">
              <span class="mini-name">Living room</span>
              <span class="mini-meta">{{ lampOn() ? '1 light' : 'Lights off' }}</span>
              @if (lampOn()) {
                <span class="lamp" aria-hidden="true"></span>
                <span class="cb-lit" aria-hidden="true">Lights on</span>
              }
            </div>
            <ui-switch variant="accent" [checked]="lampOn()" (checkedChange)="lampOn.set($event)">Ceiling light</ui-switch>
            <ui-status kind="ok">Front door locked</ui-status>
          </ui-tile>
        </div>
      </section>
    </div>
  `,
  styles: `
    :host { display: block; }
    .frame { max-width: 880px; margin: 0 auto; padding: 28px 16px 48px; }
    h1 { font-size: var(--text-xl); font-weight: var(--weight-semibold); margin-bottom: 8px; }
    section { padding: 24px 0; border-top: var(--border-w) solid var(--line); }
    h2 { font-size: var(--text-lg); font-weight: var(--weight-semibold); margin-bottom: 16px; }
    .hint { margin: 6px 0 0; color: var(--muted); font-size: var(--text-xs); }
    .visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

    .photo { display: flex; align-items: center; gap: 16px; margin-bottom: 20px; }
    .avatar { width: 72px; height: 72px; border-radius: 50%; object-fit: cover; border: var(--border-w) solid var(--line); flex: none; }
    .avatar.initial { display: grid; place-items: center; background: var(--accent-fill); color: var(--accent-ink); font-size: var(--text-xl); font-weight: var(--weight-semibold); }
    .form { display: flex; flex-direction: column; gap: 16px; max-width: 420px; }
    .actions { display: flex; gap: 8px; }

    .rows { display: flex; flex-direction: column; }
    /* The main switch is a card of its own; the ways to be told open under it only while it is on. */
    .master { padding: 14px 16px; border: var(--border-w) solid var(--line); border-radius: var(--radius-tile); background: var(--surface-2); transition: border-color var(--dur-med) var(--ease), background-color var(--dur-med) var(--ease); }
    .master.is-on { border-color: var(--focus); background: var(--accent-fill); color: var(--accent-ink); }
    .master-title { font-size: var(--text-md); font-weight: var(--weight-semibold); }
    .master-hint { margin: 4px 0 0 56px; font-size: var(--text-sm); color: var(--muted); }
    .master.is-on .master-hint { color: inherit; opacity: 0.85; }
    .ways { display: grid; grid-template-rows: 0fr; opacity: 0; transition: grid-template-rows 360ms var(--ease), opacity 240ms var(--ease); }
    .ways.is-open { grid-template-rows: 1fr; opacity: 1; }
    .ways-in { min-height: 0; overflow: hidden; }
    .sub { margin: 4px 0 8px 20px; padding-left: 16px; border-left: 2px solid var(--line); }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 10px 0; border-bottom: var(--border-w) solid var(--line); }
    .rows .row:last-child { border-bottom: 0; }

    .appearance { display: grid; grid-template-columns: minmax(0, 1fr) 240px; gap: 24px; align-items: start; }
    .controls { display: flex; flex-direction: column; gap: 22px; }
    .group { display: flex; flex-direction: column; gap: 8px; align-items: flex-start; border: 0; padding: 0; margin: 0; min-width: 0; }
    .group-label { padding: 0; color: var(--ink); font-size: var(--text-sm); font-weight: var(--weight-medium); }

    .swatches { display: flex; flex-wrap: wrap; gap: 8px; }
    .accent { position: relative; display: inline-flex; align-items: center; gap: 8px; min-height: 40px; padding: 4px 12px 4px 6px; border: var(--control-w, 1px) solid var(--control-line); border-radius: var(--radius-chip); background: var(--surface); cursor: pointer; }
    .accent:hover { background: var(--surface-2); }
    .accent.is-picked { border: 2px solid var(--focus); padding: 3px 11px 3px 5px; font-weight: var(--weight-semibold); }
    .accent:has(input:focus-visible) { outline: var(--focus-w) solid var(--focus); outline-offset: 2px; }
    .swatch { display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; background: var(--accent-strong); color: var(--accent-ink); border: var(--border-w) solid var(--line); }
    /* The check sits on a surface chip so it reads against every accent (ink on surface passes AA). */
    .tick { display: grid; place-items: center; width: 18px; height: 18px; border-radius: 50%; background: var(--surface); color: var(--ink); }
    .accent-name { font-size: var(--text-sm); }

    .preview { position: sticky; top: calc(var(--sheet-top, 64px) + 12px); }
    .mini { position: relative; align-self: stretch; display: flex; flex-direction: column; gap: 2px; min-height: 84px; padding: 12px; border: var(--border-w) solid var(--wall); border-radius: var(--radius-wall); background: var(--surface-2); }
    .mini.is-lit { background: var(--accent-fill); border-color: var(--accent-strong); }
    .mini-name { font-weight: var(--weight-semibold); }
    .mini-meta { color: var(--muted); font-size: var(--text-sm); }
    .lamp { position: absolute; top: 12px; right: 12px; width: 10px; height: 10px; border-radius: 50%; background: var(--accent-strong); box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent-strong) 28%, transparent); }
    .cb-lit { display: none; }
    :host-context([data-cb='on']) .mini.is-lit {
      background-image: repeating-linear-gradient(135deg, transparent 0 7px, color-mix(in srgb, var(--accent-strong) 40%, transparent) 7px 8.5px);
    }
    :host-context([data-cb='on']) .mini.is-lit .mini-meta { color: var(--ink); }
    :host-context([data-cb='on']) .cb-lit { display: inline; align-self: flex-start; margin-top: 4px; padding: 1px 8px; border: 1px solid var(--accent-strong); border-radius: var(--radius-chip); background: var(--surface); font-size: var(--text-xs); font-weight: var(--weight-medium); }

    @media (max-width: 640px) {
      .appearance { grid-template-columns: minmax(0, 1fr); }
      .preview { position: static; }
      .photo { flex-direction: column; align-items: flex-start; }
    }
  `,
})
export class ProfileComponent {
  private auth = inject(AuthService);
  private toast = inject(ToastService);
  protected theme = inject(ThemeService);

  protected modes = MODES;
  protected units = UNITS;
  protected accents = ACCENTS;
  protected names = ACCENT_NAMES;

  protected user = toSignal(this.auth.currentUser$, { initialValue: this.auth.currentUser });
  protected isChild = computed(() => this.user()?.role === 'Child');
  protected canRename = computed(() => this.user()?.role === 'Admin' || this.isChild());
  protected initial = computed(() => (this.user()?.userName ?? '?').charAt(0).toUpperCase());

  protected userName = this.auth.currentUser?.userName ?? '';
  protected phone = this.auth.currentUser?.phoneNumber ?? '';

  /** Uploaded photos are saved as a path on the API server. */
  protected photoSrc(url?: string): string | undefined {
    return url?.startsWith('/') ? new URL(url, environment.apiUrl).href : url;
  }
  protected nameError = signal('');
  protected saving = signal(false);
  protected uploading = signal(false);
  protected currentPassword = '';
  protected newPassword = '';
  protected passwordError = signal('');
  protected changing = signal(false);

  protected notify = signal<NotificationPrefs>(parseNotificationPrefs(this.auth.currentUser?.preferences));
  protected notifyError = signal('');
  protected lampOn = signal(true);
  /** Set once a notification was changed here, so the initial refresh cannot overwrite it. */
  private touched = false;
  private photoBefore: string | undefined;

  constructor() {
    // Take the server's copy so changes from another device show up; the cache is updated too.
    void this.auth.refreshPreferences().then(raw => {
      if (raw !== null && !this.touched) this.notify.set(parseNotificationPrefs(raw));
    });
  }

  protected setMode(value: string): void {
    this.theme.set({ mode: value as ThemeMode });
  }

  protected async saveAccount(): Promise<void> {
    const name = this.userName.trim();
    if (!name) {
      this.nameError.set('Enter a username.');
      return;
    }
    this.nameError.set('');
    this.saving.set(true);
    try {
      // No `preferences` here: the server would replace the whole blob with a stale copy.
      await firstValueFrom(
        this.auth.updateProfile({
          userName: name,
          profilePictureUrl: this.user()?.profilePictureUrl,
          phoneNumber: this.isChild() ? this.user()?.phoneNumber : this.phone.trim(),
        }),
      );
      this.toast.show('Profile saved', 'info');
    } catch {
      this.toast.show('Your changes were not saved. Check your connection and try again.', 'error');
    } finally {
      this.saving.set(false);
    }
  }

  protected async changePassword(): Promise<void> {
    if (!this.currentPassword || !this.newPassword) {
      this.passwordError.set('Enter your current password and a new one.');
      return;
    }
    this.passwordError.set('');
    this.changing.set(true);
    try {
      await firstValueFrom(this.auth.changePassword(this.currentPassword, this.newPassword));
      this.currentPassword = this.newPassword = '';
      this.toast.show('Password changed', 'info');
    } catch (e) {
      this.passwordError.set((e as { error?: { message?: string } }).error?.message ?? 'The password was not changed. Try again.');
    } finally {
      this.changing.set(false);
    }
  }

  protected async onPhoto(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.uploading.set(true);
    try {
      this.photoBefore = this.user()?.profilePictureUrl;
      const { url } = await firstValueFrom(this.auth.uploadPhoto(file));
      // The upload only stores the file; saving the profile attaches it to the account.
      await firstValueFrom(
        this.auth.updateProfile({ userName: this.user()?.userName ?? this.userName, profilePictureUrl: url, phoneNumber: this.user()?.phoneNumber }),
      );
      this.toast.show('Photo updated', 'info');
    } catch {
      this.auth.restoreCachedPhoto(this.photoBefore);
      this.toast.show('The photo was not uploaded. Choose a smaller JPG or PNG and try again.', 'error');
    } finally {
      this.uploading.set(false);
    }
  }

  protected async saveNotify(patch: Partial<NotificationPrefs>): Promise<void> {
    this.touched = true;
    const current = this.notify();
    const before = Object.fromEntries(Object.keys(patch).map(k => [k, current[k as keyof NotificationPrefs]]));
    this.notify.set({ ...current, ...patch });
    this.notifyError.set('');
    try {
      await this.auth.savePreferences({ ...patch });
    } catch {
      this.notify.update(n => ({ ...n, ...before })); // only this save's keys
      this.notifyError.set('That change was not saved. Check your connection and try again.');
    }
  }
}

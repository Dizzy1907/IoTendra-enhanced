import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../environments/environment';
import { UI, ToastService } from '../ui';

interface Contact { id: string; email: string; description: string; isActive: boolean; }

/** Settings > Security contacts: the people who get security alert emails. */
@Component({
  selector: 'app-settings-contacts',
  standalone: true,
  imports: [UI, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="head">
      <p class="note">These addresses get an email when a security alert, such as smoke or a leak, is raised.</p>
      <button ui-button variant="primary" type="button" (click)="startAdd()"><ui-icon name="plus" /> Add contact</button>
    </div>

    @if (adding()) {
      <form class="form" (ngSubmit)="add()">
        <ui-field label="Email address" [error]="errors().email"><input name="e" type="email" [(ngModel)]="email" (keydown.escape)="adding.set(false)" /></ui-field>
        <ui-field label="Who is this?" hint="Optional, for example Mum."><input name="d" [(ngModel)]="description" (keydown.escape)="adding.set(false)" /></ui-field>
        <button ui-button variant="primary" type="submit" [disabled]="busy()">Add contact</button>
        <button ui-button variant="ghost" type="button" (click)="adding.set(false)">Cancel</button>
      </form>
    }

    @if (!loaded()) {
      <p class="note" role="status">Loading contacts...</p>
    } @else if (failed()) {
      <div class="notice" role="alert"><ui-icon name="alert" /><p>Contacts could not be loaded. Refresh the page to try again.</p></div>
    } @else if (contacts().length === 0) {
      <ui-empty icon="bell" message="No security contacts yet. Add an email address to get alerts outside the app." actionLabel="Add a contact" (action)="startAdd()" />
    } @else {
      <ul class="list">
        @for (c of contacts(); track c.id) {
          <li class="row">
            <div class="text">
              <span class="title">{{ c.email }}</span>
              @if (c.description) { <span class="meta">{{ c.description }}</span> }
            </div>
            <button ui-button variant="ghost" icon-only type="button" [attr.aria-label]="'Delete ' + c.email" (click)="deleting.set(c)"><ui-icon name="trash" /></button>
          </li>
        }
      </ul>
    }

    <ui-dialog [open]="!!deleting()" [title]="'Delete ' + (deleting()?.email ?? '') + '?'" confirmLabel="Delete contact" [danger]="true" (confirm)="remove()" (cancel)="deleting.set(null)">
      This address stops getting security alerts. You can add it again later.
    </ui-dialog>
  `,
  styles: `
    :host { display: block; }
    .head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 16px; }
    .note { color: var(--muted); margin: 0; }
    .form { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 8px; margin-bottom: 16px; }
    .form ui-field { flex: 1 1 220px; }
    .form button { margin-top: 24px; }
    .notice { display: flex; align-items: flex-start; gap: 10px; padding: 12px; margin-bottom: 12px; border: var(--border-w) solid var(--alert); border-radius: var(--radius-control); background: var(--alert-tint); color: var(--alert-ink); }
    .notice p { margin: 0; flex: 1; }
    .list { list-style: none; margin: 0; padding: 0; border-top: var(--border-w) solid var(--line); }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 0; border-bottom: var(--border-w) solid var(--line); }
    .text { display: flex; flex-direction: column; min-width: 0; }
    .title { font-weight: var(--weight-semibold); overflow-wrap: anywhere; }
    .meta { color: var(--muted); font-size: var(--text-sm); }
  `,
})
export class SettingsContactsComponent {
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly url = `${environment.apiUrl || 'http://localhost:5083/api'}/Security/emails`;

  protected readonly contacts = signal<Contact[]>([]);
  protected readonly loaded = signal(false);
  protected readonly failed = signal(false);
  protected readonly adding = signal(false);
  protected readonly busy = signal(false);
  protected readonly deleting = signal<Contact | null>(null);
  protected readonly errors = signal<{ email?: string }>({});
  protected email = '';
  protected description = '';

  constructor() { this.load(); }

  private load(done?: (l: Contact[]) => void): void {
    this.http.get<Contact[]>(this.url).subscribe({
      next: l => { this.contacts.set(l); this.loaded.set(true); done?.(l); },
      error: () => { this.failed.set(true); this.loaded.set(true); },
    });
  }

  protected startAdd(): void {
    this.email = ''; this.description = ''; this.errors.set({});
    this.adding.set(true);
    setTimeout(() => document.querySelector<HTMLInputElement>('app-settings-contacts form input')?.focus());
  }

  protected add(): void {
    const email = this.email.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) { this.errors.set({ email: 'Enter a full email address, like name@example.com.' }); return; }
    if (this.contacts().some(c => c.email.toLowerCase() === email.toLowerCase())) { this.errors.set({ email: 'This address is already a contact.' }); return; }
    this.errors.set({});
    this.busy.set(true);
    this.http.post(this.url, { email, description: this.description.trim() }).subscribe({
      next: () => {
        this.busy.set(false);
        this.adding.set(false);
        // Reload and check the server really kept it, so a silent failure never looks like success.
        this.load(l => this.toast.show(l.some(c => c.email === email) ? 'Contact added' : "The contact wasn't saved by the server. Try again later.", l.some(c => c.email === email) ? 'info' : 'error'));
      },
      error: () => { this.busy.set(false); this.toast.show("Couldn't add the contact. Try again.", 'error'); },
    });
  }

  protected remove(): void {
    const c = this.deleting();
    if (!c) return;
    this.deleting.set(null);
    this.http.delete(`${this.url}/${c.id}`).subscribe({
      next: () => { this.contacts.update(l => l.filter(x => x.id !== c.id)); this.toast.show(`${c.email} deleted`); },
      error: () => this.toast.show(`Couldn't delete ${c.email}. Try again.`, 'error'),
    });
  }
}

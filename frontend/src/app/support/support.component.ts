import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from '../services/auth.service';
import { UI } from '../ui';

/** Support: title and message, sent to the support inbox with the account email as the reply address. */
@Component({
  selector: 'app-support',
  standalone: true,
  imports: [UI, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="frame">
      <h1>Support</h1>
      <p class="lead">Tell us what went wrong or what you need. We reply by email, usually within a day.</p>

      <form class="form" (ngSubmit)="send()">
        <ui-field label="Title" [error]="titleError()">
          <input name="title" [(ngModel)]="title" placeholder="For example: the kitchen light does not respond" />
        </ui-field>
        <ui-field label="Message" [error]="messageError()" [hint]="replyHint">
          <textarea name="message" rows="7" [(ngModel)]="message"></textarea>
        </ui-field>

        <div class="actions">
          <button ui-button variant="primary" type="submit" [disabled]="sending()">{{ sending() ? 'Sending' : 'Send message' }}</button>
        </div>

        <div role="status" aria-live="polite">
          @if (state() === 'sent') {
            <ui-status kind="ok">Message sent</ui-status>
            <p class="note">We will reply to {{ email }}.</p>
          } @else if (state() === 'failed') {
            <ui-status kind="alert">Message not sent</ui-status>
            <p class="note">Check your connection, then select Send message to try again. Your text is still here.</p>
          }
        </div>
      </form>
    </div>
  `,
  styles: `
    :host { display: block; }
    .frame { max-width: 880px; margin: 0 auto; padding: 28px 16px 48px; }
    h1 { font-size: var(--text-xl); font-weight: var(--weight-semibold); margin-bottom: 8px; }
    .lead { color: var(--muted); margin: 0 0 20px; max-width: 60ch; }
    .form { display: flex; flex-direction: column; gap: 16px; max-width: 560px; }
    .actions { display: flex; gap: 8px; }
    .note { margin: 6px 0 0; color: var(--muted); font-size: var(--text-sm); }
  `,
})
export class SupportComponent {
  private http = inject(HttpClient);
  protected email = inject(AuthService).currentUser?.email ?? '';

  protected replyHint = this.email ? `Replies go to ${this.email}.` : '';
  protected title = '';
  protected message = '';
  protected titleError = signal('');
  protected messageError = signal('');
  protected sending = signal(false);
  protected state = signal<'idle' | 'sent' | 'failed'>('idle');

  protected async send(): Promise<void> {
    this.titleError.set(this.title.trim() ? '' : 'Add a short title.');
    this.messageError.set(this.message.trim() ? '' : 'Describe the problem or question.');
    if (this.titleError() || this.messageError()) return;

    this.sending.set(true);
    this.state.set('idle');
    try {
      await firstValueFrom(this.http.post(`${environment.apiUrl}/Support`, { email: this.email, title: this.title.trim(), message: this.message.trim() }));
      this.title = '';
      this.message = '';
      this.state.set('sent');
    } catch {
      this.state.set('failed');
    } finally {
      this.sending.set(false);
    }
  }
}

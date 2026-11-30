import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../environments/environment';
import { UI } from '../ui';
import { Filters, buildQuery, datesInvalid, eventKind, eventSentence, readable } from './activity-logic';

interface LogEntry { id?: string; username?: string; actorUsername?: string; eventType: string; timestamp: string; details?: string }

const LIMIT = 200;

/** Activity (admin only): who did what, newest first, filtered by event, person and dates. */
@Component({
  selector: 'app-activity',
  standalone: true,
  imports: [UI, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './activity.component.html',
  styleUrl: './activity.component.css',
})
export class ActivityComponent implements OnInit, OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/AuditLogs`;

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly logs = signal<LogEntry[]>([]);
  protected readonly types = signal<string[]>([]);
  protected readonly limit = LIMIT;
  protected readonly dateError = signal('');
  protected readonly filtered = signal(false);

  protected eventType = '';
  protected user = '';
  protected from = '';
  protected to = '';
  private timer: ReturnType<typeof setTimeout> | undefined;
  private seq = 0;

  protected readonly rows = computed(() =>
    this.logs().map(l => ({
      id: l.id,
      time: this.time(l.timestamp),
      iso: l.timestamp,
      user: l.username || 'System',
      actor: l.actorUsername && l.actorUsername !== l.username ? l.actorUsername : '',
      text: eventSentence(l.eventType, l.username || '', l.details || ''),
      kind: eventKind(l.eventType),
      details: l.details || '',
    })),
  );

  ngOnDestroy(): void {
    clearTimeout(this.timer);
    this.seq++;
  }

  ngOnInit(): void {
    this.http.get<string[]>(`${this.base}/eventtypes`).subscribe({ next: t => this.types.set(t), error: () => this.types.set([]) });
    this.load();
  }

  protected label(t: string): string {
    return readable(t);
  }

  /** Select and date changes load at once; typing waits for a pause. */
  protected changed(wait = 0): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.load(), wait);
  }

  protected clear(): void {
    clearTimeout(this.timer);
    this.eventType = this.user = this.from = this.to = '';
    this.load();
  }

  protected load(): void {
    const f = this.filters();
    this.filtered.set(!!(f.eventType || f.user.trim() || f.from || f.to));
    this.dateError.set(datesInvalid(f) ? 'The start date is after the end date.' : '');
    clearTimeout(this.timer);
    const seq = ++this.seq;
    if (this.dateError()) { this.logs.set([]); this.loading.set(false); this.failed.set(false); return; }
    this.loading.set(true);
    this.failed.set(false);
    this.http.get<LogEntry[]>(`${this.base}/filter?${buildQuery(f, new Date(), LIMIT)}`).subscribe({
      next: d => { if (seq === this.seq) { this.logs.set(d); this.loading.set(false); } },
      error: () => { if (seq === this.seq) { this.logs.set([]); this.failed.set(true); this.loading.set(false); } },
    });
  }

  private filters(): Filters {
    return { eventType: this.eventType, user: this.user, from: this.from, to: this.to };
  }

  private time(ts: string): string {
    const d = new Date(ts);
    const year = d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' as const };
    return isNaN(d.getTime()) ? '' : d.toLocaleString('en-GB', { ...year, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }
}

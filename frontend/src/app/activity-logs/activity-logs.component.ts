import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ThemeService } from '../services/theme.service';
import { AuthService } from '../services/auth.service';
import { AuditLogService } from '../services/audit-log.service';

@Component({
  selector: 'app-activity-logs',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="cyber-shell" [attr.data-theme]="themeService.theme$ | async">
      <div class="page-content">
        <div class="logs-container">
          <div class="logs-header">
            <h1>Activity Stream</h1>
            <button class="refresh-btn" (click)="loadLogs()" [disabled]="isLoading">
              <svg viewBox="0 0 24 24" [class.spinning]="isLoading">
                <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2"/>
              </svg>
              Refresh
            </button>
          </div>

          <!-- FILTERS SECTION -->
          <div class="filters-section">
            <div class="filter-row">
              <!-- Time Span Filter -->
              <div class="filter-group">
                <label>Time Span</label>
                <select [(ngModel)]="selectedTimeSpan" (change)="onFilterChange()">
                  <option value="1h">Last 1 Hour</option>
                  <option value="6h">Last 6 Hours</option>
                  <option value="24h">Last 24 Hours</option>
                  <option value="7d">Last 7 Days</option>
                  <option value="30d">Last 30 Days</option>
                  <option value="all">All Time</option>
                </select>
              </div>

              <!-- Event Type Filter -->
              <div class="filter-group">
                <label>Event Type</label>
                <select [(ngModel)]="selectedEventType" (change)="onFilterChange()">
                  <option value="">All Events</option>
                  <option *ngFor="let type of eventTypes" [value]="type">{{ formatEventType(type) }}</option>
                </select>
              </div>

              <!-- User Filter -->
              <div class="filter-group">
                <label>User</label>
                <input type="text"
                       [(ngModel)]="userFilter"
                       (input)="onFilterChange()"
                       placeholder="Filter by user...">
              </div>

              <!-- Actor Filter -->
              <div class="filter-group">
                <label>Actor</label>
                <input type="text"
                       [(ngModel)]="actorFilter"
                       (input)="onFilterChange()"
                       placeholder="Filter by actor...">
              </div>

              <!-- Clear Filters -->
              <button class="clear-filters-btn" (click)="clearFilters()" *ngIf="hasActiveFilters()">
                <svg viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12"/></svg>
                Clear
              </button>
            </div>

            <!-- Active Filters Display -->
            <div class="active-filters" *ngIf="hasActiveFilters()">
              <span class="filter-tag" *ngIf="selectedTimeSpan !== 'all'">
                {{ getTimeSpanLabel() }}
                <button (click)="selectedTimeSpan = 'all'; onFilterChange()">×</button>
              </span>
              <span class="filter-tag" *ngIf="selectedEventType">
                {{ formatEventType(selectedEventType) }}
                <button (click)="selectedEventType = ''; onFilterChange()">×</button>
              </span>
              <span class="filter-tag" *ngIf="userFilter">
                User: {{ userFilter }}
                <button (click)="userFilter = ''; onFilterChange()">×</button>
              </span>
              <span class="filter-tag" *ngIf="actorFilter">
                Actor: {{ actorFilter }}
                <button (click)="actorFilter = ''; onFilterChange()">×</button>
              </span>
            </div>
          </div>

          <!-- Results Count -->
          <div class="results-info" *ngIf="!isLoading">
            <span>{{ filteredLogs.length }} {{ filteredLogs.length === 1 ? 'entry' : 'entries' }} found</span>
          </div>

          <div class="logs-table-wrapper">
            <table class="logs-table">
              <thead>
                <tr>
                  <th>TIME</th>
                  <th>USER</th>
                  <th>EVENT TYPE</th>
                  <th>ACTOR</th>
                  <th>DETAILS</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let log of filteredLogs" [class.critical]="isCriticalEvent(log.eventType)">
                  <td class="time-cell">{{ formatTimestamp(log.timestamp) }}</td>
                  <td class="user-cell">{{ log.userName || '-' }}</td>
                  <td class="event-cell">
                    <span class="event-badge" [class]="getEventClass(log.eventType)">
                      {{ formatEventType(log.eventType) }}
                    </span>
                  </td>
                  <td class="actor-cell">{{ log.actor || '-' }}</td>
                  <td class="details-cell">{{ log.details || '-' }}</td>
                </tr>
                <tr *ngIf="filteredLogs.length === 0 && !isLoading">
                  <td colspan="5" class="empty-state">No activity logs found</td>
                </tr>
                <tr *ngIf="isLoading">
                  <td colspan="5" class="loading-state">
                    <div class="loading-spinner"></div>
                    Loading...
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; font-family: 'Outfit', sans-serif; height: 100vh; overflow: hidden; }
    .cyber-shell { height: 100%; color: var(--txt); display: flex; flex-direction: column; overflow: hidden; }

    .page-content { padding: 40px; flex: 1; overflow-y: auto; }

    .logs-container {
      max-width: 1400px;
      margin: 0 auto;
      background: var(--bg-card);
      backdrop-filter: blur(20px);
      border-radius: 20px;
      border: 1px solid var(--bord);
      box-shadow: 0 20px 50px rgba(0,0,0,0.3);
      overflow: hidden;
    }

    .logs-header {
      padding: 24px 30px;
      border-bottom: 1px solid var(--bord);
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: rgba(0,0,0,0.2);
    }

    .logs-header h1 {
      margin: 0;
      font-size: 1.6rem;
      color: var(--pri);
      font-weight: 600;
    }

    .refresh-btn {
      display: flex;
      align-items: center;
      gap: 8px;
      background: rgba(59, 130, 246, 0.1);
      border: 1px solid rgba(59, 130, 246, 0.3);
      color: var(--pri);
      padding: 8px 16px;
      border-radius: 8px;
      cursor: pointer;
      font-weight: 500;
      font-size: 0.85rem;
      transition: all 0.2s;
    }

    .refresh-btn:hover:not(:disabled) {
      background: rgba(59, 130, 246, 0.2);
      border-color: var(--pri);
    }

    .refresh-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .refresh-btn svg {
      width: 16px;
      height: 16px;
      stroke: currentColor;
      fill: none;
      stroke-width: 2;
    }

    .refresh-btn svg.spinning {
      animation: spin 1s linear infinite;
    }

    @keyframes spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }

    /* FILTERS */
    .filters-section {
      padding: 20px 30px;
      background: rgba(0,0,0,0.1);
      border-bottom: 1px solid var(--bord);
    }

    .filter-row {
      display: flex;
      gap: 16px;
      align-items: flex-end;
      flex-wrap: wrap;
    }

    .filter-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-width: 150px;
    }

    .filter-group label {
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--mut);
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .filter-group select,
    .filter-group input {
      padding: 10px 14px;
      background: rgba(255,255,255,0.05);
      border: 1px solid var(--bord);
      border-radius: 8px;
      color: var(--txt);
      font-size: 0.9rem;
      outline: none;
      transition: all 0.2s;
    }

    .filter-group select:focus,
    .filter-group input:focus {
      border-color: var(--pri);
      background: rgba(59, 130, 246, 0.05);
    }

    .filter-group select option {
      background: var(--bg-card);
      color: var(--txt);
    }

    .filter-group input::placeholder {
      color: var(--mut);
      opacity: 0.7;
    }

    .clear-filters-btn {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 10px 16px;
      background: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(239, 68, 68, 0.3);
      border-radius: 8px;
      color: #ef4444;
      cursor: pointer;
      font-size: 0.85rem;
      font-weight: 500;
      transition: all 0.2s;
    }

    .clear-filters-btn:hover {
      background: rgba(239, 68, 68, 0.2);
    }

    .clear-filters-btn svg {
      width: 14px;
      height: 14px;
      stroke: currentColor;
      fill: none;
      stroke-width: 2;
    }

    .active-filters {
      display: flex;
      gap: 8px;
      margin-top: 14px;
      flex-wrap: wrap;
    }

    .filter-tag {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      background: rgba(59, 130, 246, 0.15);
      border: 1px solid rgba(59, 130, 246, 0.3);
      border-radius: 20px;
      font-size: 0.8rem;
      color: var(--pri);
    }

    .filter-tag button {
      background: none;
      border: none;
      color: var(--pri);
      cursor: pointer;
      font-size: 1rem;
      line-height: 1;
      padding: 0;
      opacity: 0.7;
      transition: opacity 0.2s;
    }

    .filter-tag button:hover {
      opacity: 1;
    }

    .results-info {
      padding: 12px 30px;
      font-size: 0.85rem;
      color: var(--mut);
      border-bottom: 1px solid rgba(255,255,255,0.03);
    }

    .logs-table-wrapper {
      overflow-x: auto;
      max-height: calc(100vh - 400px);
      overflow-y: auto;
    }

    .logs-table {
      width: 100%;
      border-collapse: collapse;
    }

    .logs-table thead {
      background: rgba(0,0,0,0.3);
      position: sticky;
      top: 0;
      z-index: 10;
    }

    .logs-table th {
      padding: 14px 20px;
      text-align: left;
      font-size: 0.7rem;
      font-weight: 700;
      color: var(--mut);
      text-transform: uppercase;
      letter-spacing: 0.5px;
      border-bottom: 1px solid var(--bord);
    }

    .logs-table td {
      padding: 14px 20px;
      border-bottom: 1px solid rgba(255,255,255,0.05);
      font-size: 0.85rem;
    }

    .logs-table tbody tr {
      transition: background 0.2s;
    }

    .logs-table tbody tr:hover {
      background: rgba(59, 130, 246, 0.05);
    }

    .logs-table tbody tr.critical {
      background: rgba(239, 68, 68, 0.1);
    }

    .time-cell {
      color: var(--mut);
      font-family: monospace;
      font-size: 0.8rem;
      white-space: nowrap;
    }

    .user-cell {
      font-weight: 500;
      color: var(--txt);
    }

    .event-badge {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 6px;
      font-size: 0.7rem;
      font-weight: 600;
      letter-spacing: 0.3px;
      white-space: nowrap;
    }

    .event-badge.success {
      background: rgba(34, 197, 94, 0.2);
      color: #22c55e;
      border: 1px solid rgba(34, 197, 94, 0.3);
    }

    .event-badge.warning {
      background: rgba(251, 191, 36, 0.2);
      color: #fbbf24;
      border: 1px solid rgba(251, 191, 36, 0.3);
    }

    .event-badge.error {
      background: rgba(239, 68, 68, 0.2);
      color: #ef4444;
      border: 1px solid rgba(239, 68, 68, 0.3);
    }

    .event-badge.info {
      background: rgba(59, 130, 246, 0.2);
      color: #3b82f6;
      border: 1px solid rgba(59, 130, 246, 0.3);
    }

    .actor-cell, .details-cell {
      color: var(--mut);
    }

    .details-cell {
      max-width: 300px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .empty-state, .loading-state {
      text-align: center;
      padding: 40px;
      color: var(--mut);
      font-style: italic;
    }

    .loading-state {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 12px;
    }

    .loading-spinner {
      width: 20px;
      height: 20px;
      border: 2px solid rgba(59, 130, 246, 0.2);
      border-top-color: var(--pri);
      border-radius: 50%;
      animation: spin 1s linear infinite;
    }

    /* Light theme overrides */
    [data-theme='light'] .logs-container {
      background: rgba(255,255,255,0.95);
    }

    [data-theme='light'] .logs-header,
    [data-theme='light'] .filters-section {
      background: rgba(0,0,0,0.02);
    }

    [data-theme='light'] .logs-table thead {
      background: rgba(0,0,0,0.05);
    }

    [data-theme='light'] .logs-table tbody tr:hover {
      background: rgba(59, 130, 246, 0.05);
    }

    [data-theme='light'] .filter-group select,
    [data-theme='light'] .filter-group input {
      background: rgba(0,0,0,0.03);
    }

    [data-theme='light'] .filter-group select option {
      background: #fff;
    }

    /* Responsive */
    @media (max-width: 900px) {
      .page-content { padding: 20px; }
      .logs-header { padding: 16px 20px; }
      .filters-section { padding: 16px 20px; }
      .filter-row { gap: 12px; }
      .filter-group { min-width: 120px; }
      .logs-table th, .logs-table td { padding: 10px 12px; }
    }
  `]
})
export class ActivityLogsComponent implements OnInit {
  logs: any[] = [];
  filteredLogs: any[] = [];
  isLoading = false;

  // Filter states
  selectedTimeSpan = '24h';
  selectedEventType = '';
  userFilter = '';
  actorFilter = '';

  // Available event types
  eventTypes: string[] = [];

  private filterDebounce: any;

  constructor(
    private http: HttpClient,
    public themeService: ThemeService,
    public authService: AuthService,
    private auditLogService: AuditLogService
  ) { }

  ngOnInit() {
    this.loadEventTypes();
    this.loadLogs();
  }

  loadEventTypes() {
    this.http.get<string[]>('http://localhost:5083/api/AuditLogs/eventtypes').subscribe({
      next: (types) => {
        this.eventTypes = types;
      },
      error: () => {
        // Fallback to common event types
        this.eventTypes = [
          'LOGIN_SUCCESS', 'LOGIN_FAILED', 'LOGOUT',
          'USER_CREATED', 'USER_UPDATED', 'USER_DELETED',
          'DEVICE_CONTROL', 'RULE_CREATED', 'RULE_UPDATED', 'RULE_DELETED'
        ];
      }
    });
  }

  loadLogs() {
    this.isLoading = true;

    // Build query params
    const params = new URLSearchParams();

    // Time range
    const { from, to } = this.getTimeRange();
    if (from) params.append('from', from.toISOString());
    if (to) params.append('to', to.toISOString());

    // Event type
    if (this.selectedEventType) {
      params.append('eventType', this.selectedEventType);
    }

    // User
    if (this.userFilter.trim()) {
      params.append('username', this.userFilter.trim());
    }

    // Actor
    if (this.actorFilter.trim()) {
      params.append('actor', this.actorFilter.trim());
    }

    params.append('limit', '200');

    const url = `http://localhost:5083/api/AuditLogs/filter?${params.toString()}`;

    this.http.get<any[]>(url).subscribe({
      next: (data) => {
        this.logs = data;
        this.applyClientFilters();
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Failed to load logs', err);
        // Fallback to basic endpoint
        this.http.get<any[]>('http://localhost:5083/api/AuditLogs').subscribe({
          next: (data) => {
            this.logs = data;
            this.applyClientFilters();
            this.isLoading = false;
          },
          error: () => {
            this.logs = [];
            this.filteredLogs = [];
            this.isLoading = false;
          }
        });
      }
    });
  }

  getTimeRange(): { from: Date | null; to: Date | null } {
    const now = new Date();
    let from: Date | null = null;
    const to = now;

    switch (this.selectedTimeSpan) {
      case '1h':
        from = new Date(now.getTime() - 60 * 60 * 1000);
        break;
      case '6h':
        from = new Date(now.getTime() - 6 * 60 * 60 * 1000);
        break;
      case '24h':
        from = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        break;
      case '7d':
        from = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '30d':
        from = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case 'all':
      default:
        return { from: null, to: null };
    }

    return { from, to };
  }

  applyClientFilters() {
    let result = [...this.logs];

    // Additional client-side filtering for user and actor (in case backend doesn't support it)
    if (this.userFilter.trim()) {
      const filter = this.userFilter.toLowerCase();
      result = result.filter(log =>
        log.userName?.toLowerCase().includes(filter)
      );
    }

    if (this.actorFilter.trim()) {
      const filter = this.actorFilter.toLowerCase();
      result = result.filter(log =>
        log.actor?.toLowerCase().includes(filter)
      );
    }

    this.filteredLogs = result;
  }

  onFilterChange() {
    // Debounce filter changes
    clearTimeout(this.filterDebounce);
    this.filterDebounce = setTimeout(() => {
      this.loadLogs();
    }, 300);
  }

  clearFilters() {
    this.selectedTimeSpan = 'all';
    this.selectedEventType = '';
    this.userFilter = '';
    this.actorFilter = '';
    this.loadLogs();
  }

  hasActiveFilters(): boolean {
    return this.selectedTimeSpan !== 'all' ||
           !!this.selectedEventType ||
           !!this.userFilter.trim() ||
           !!this.actorFilter.trim();
  }

  getTimeSpanLabel(): string {
    const labels: Record<string, string> = {
      '1h': 'Last 1 Hour',
      '6h': 'Last 6 Hours',
      '24h': 'Last 24 Hours',
      '7d': 'Last 7 Days',
      '30d': 'Last 30 Days'
    };
    return labels[this.selectedTimeSpan] || '';
  }

  formatTimestamp(timestamp: any): string {
    if (!timestamp) return '-';

    const date = new Date(timestamp);
    if (isNaN(date.getTime())) return '-';

    const year = date.getUTCFullYear();
    const month = date.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
    const day = date.getUTCDate();
    const hours = String(date.getUTCHours()).padStart(2, '0');
    const minutes = String(date.getUTCMinutes()).padStart(2, '0');
    const seconds = String(date.getUTCSeconds()).padStart(2, '0');

    return `${month} ${day}, ${hours}:${minutes}:${seconds}`;
  }

  /**
   * Converts event types like "LOGIN_SUCCESS" to "Login Success"
   */
  formatEventType(eventType: string): string {
    if (!eventType) return '-';

    // Replace underscores with spaces and convert to title case
    return eventType
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ');
  }

  getEventClass(eventType: string): string {
    if (!eventType) return 'info';

    const type = eventType.toUpperCase();

    if (type.includes('SUCCESS') || type.includes('LOGIN_SUCCESS') || type.includes('CREATED')) return 'success';
    if (type.includes('FAILED') || type.includes('ERROR') || type.includes('DELETED')) return 'error';
    if (type.includes('UPDATED') || type.includes('CONTROL')) return 'warning';

    return 'info';
  }

  isCriticalEvent(eventType: string): boolean {
    if (!eventType) return false;
    const type = eventType.toUpperCase();
    return type.includes('FAILED') || type.includes('ERROR') || type.includes('DELETED');
  }
}

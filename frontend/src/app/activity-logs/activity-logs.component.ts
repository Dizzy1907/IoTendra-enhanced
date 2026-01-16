import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ThemeService } from '../services/theme.service';
import { AuthService } from '../services/auth.service';
import { AuditLogService } from '../services/audit-log.service';

@Component({
  selector: 'app-activity-logs',
  standalone: true,
  imports: [CommonModule],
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
              Refresh Logs
            </button>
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
                <tr *ngFor="let log of logs" [class.critical]="log.eventType === 'LOGIN_FAILED'">
                  <td class="time-cell">{{ formatTimestamp(log.timestamp) }}</td>
                  <td class="user-cell">{{ log.userName || '-' }}</td>
                  <td class="event-cell">
                    <span class="event-badge" [class]="getEventClass(log.eventType)">
                      {{ log.eventType }}
                    </span>
                  </td>
                  <td class="actor-cell">{{ log.actor || '-' }}</td>
                  <td class="details-cell">{{ log.details || '-' }}</td>
                </tr>
                <tr *ngIf="logs.length === 0 && !isLoading">
                  <td colspan="5" class="empty-state">No activity logs found</td>
                </tr>
                <tr *ngIf="isLoading">
                  <td colspan="5" class="loading-state">Loading...</td>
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
      padding: 30px;
      border-bottom: 1px solid var(--bord);
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: rgba(0,0,0,0.2);
    }
    
    .logs-header h1 {
      margin: 0;
      font-size: 1.8rem;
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
      padding: 10px 20px;
      border-radius: 8px;
      cursor: pointer;
      font-weight: 500;
      transition: all 0.2s;
    }
    
    .refresh-btn:hover:not(:disabled) {
      background: rgba(59, 130, 246, 0.2);
      border-color: var(--pri);
      transform: translateY(-2px);
    }
    
    .refresh-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    
    .refresh-btn svg {
      width: 18px;
      height: 18px;
      stroke: currentColor;
      fill: none;
      stroke-width: 2;
      transition: transform 0.3s;
    }
    
    .refresh-btn svg.spinning {
      animation: spin 1s linear infinite;
    }
    
    @keyframes spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    
    .logs-table-wrapper {
      overflow-x: auto;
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
      padding: 15px 20px;
      text-align: left;
      font-size: 0.75rem;
      font-weight: 700;
      color: var(--mut);
      text-transform: uppercase;
      letter-spacing: 0.5px;
      border-bottom: 1px solid var(--bord);
    }
    
    .logs-table td {
      padding: 15px 20px;
      border-bottom: 1px solid rgba(255,255,255,0.05);
      font-size: 0.9rem;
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
      font-size: 0.85rem;
    }
    
    .user-cell {
      font-weight: 500;
      color: var(--txt);
    }
    
    .event-badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 6px;
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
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
    
    .empty-state, .loading-state {
      text-align: center;
      padding: 40px;
      color: var(--mut);
      font-style: italic;
    }
    
    /* Light theme overrides */
    [data-theme='light'] .logs-container {
      background: rgba(255,255,255,0.9);
    }
    
    [data-theme='light'] .logs-header {
      background: rgba(0,0,0,0.02);
    }
    
    [data-theme='light'] .logs-table thead {
      background: rgba(0,0,0,0.05);
    }
    
    [data-theme='light'] .logs-table tbody tr:hover {
      background: rgba(59, 130, 246, 0.05);
    }
  `]
})
export class ActivityLogsComponent implements OnInit {
  logs: any[] = [];
  isLoading = false;

  constructor(
    private http: HttpClient,
    public themeService: ThemeService,
    public authService: AuthService,
    private auditLogService: AuditLogService
  ) { }

  ngOnInit() {
    this.loadLogs();
  }

  loadLogs() {
    this.isLoading = true;
    this.http.get<any[]>('http://localhost:5083/api/AuditLogs').subscribe({
      next: (data) => {
        this.logs = data;
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Failed to load logs', err);
        this.isLoading = false;
      }
    });
  }

  formatTimestamp(timestamp: any): string {
    if (!timestamp) return '-';

    // Parse the ISO timestamp string
    const date = new Date(timestamp);

    // Check if date is valid
    if (isNaN(date.getTime())) {
      return '-';
    }

    // Get individual components in UTC to avoid timezone conversion
    const year = date.getUTCFullYear();
    const month = date.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
    const day = date.getUTCDate();
    const hours = String(date.getUTCHours()).padStart(2, '0');
    const minutes = String(date.getUTCMinutes()).padStart(2, '0');
    const seconds = String(date.getUTCSeconds()).padStart(2, '0');

    // Format: "Jan 16, 15:27:51" (showing UTC time as-is)
    return `${month} ${day}, ${hours}:${minutes}:${seconds}`;
  }

  getEventClass(eventType: string): string {
    if (!eventType) return 'info';

    const type = eventType.toUpperCase();

    if (type.includes('SUCCESS') || type.includes('LOGIN_SUCCESS')) return 'success';
    if (type.includes('FAILED') || type.includes('ERROR')) return 'error';
    if (type.includes('UPDATED') || type.includes('CREATED')) return 'warning';

    return 'info';
  }
}

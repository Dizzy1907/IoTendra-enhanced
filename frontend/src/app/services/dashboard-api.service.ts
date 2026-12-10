import { environment } from '../../environments/environment';
import { Injectable, InjectionToken, Optional, Inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of, BehaviorSubject } from 'rxjs';
import type { SafetyReading } from '../home/alerts';

/**
 * İstersen app.config.ts / app.module.ts tarafında override edebil:
 * providers: [{ provide: API_BASE_URL, useValue: 'http://localhost:5083' }]
 */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL');

export interface DeviceDto {
  id: string;
  name: string;
  type: string;
  lastSeen?: string | null; // ISO
  lastReading?: {
    value: number;
    unit: string;
    timestamp: string; // ISO
  } | null;
  batteryLevel?: number; // Added battery level
  subAccountId?: string;
  room?: string;
  sensorType?: string;
  isActive?: boolean;
}

export interface LatestReadingDto {
  id: string;
  value: number;
  unit: string;
  timestamp: string; // ISO
  deviceName: string;
}

export interface ReadingDto {
  /** Average of the time slot; min and max are its true low and high. */
  value: number;
  min: number;
  max: number;
  unit: string;
  timestamp: string; // ISO
}

export interface NotificationDto {
  id: string;
  title: string;
  message: string;
  time: string;
  type: 'info' | 'warning' | 'alert';
}

@Injectable({ providedIn: 'root' })
export class DashboardApiService {
  /**
   * Default: http://localhost:5083/api
   * API_BASE_URL token ile base’i değiştirebilirsin.
   */
  private readonly apiRoot: string;

  // Shared Notification State
  private _notifications = new BehaviorSubject<NotificationDto[]>([]);
  public notifications$ = this._notifications.asObservable();

  constructor(
    private http: HttpClient,
    @Optional() @Inject(API_BASE_URL) baseUrl?: string
  ) {
    const normalizedBase = (baseUrl ?? environment.apiUrl.replace(/\/api$/, '')).replace(/\/+$/, '');
    this.apiRoot = `${normalizedBase}/api`;

    // Initialize with some mock backend data
    this.refreshNotifications();
  }

  /** Forgets the previous user's notifications. */
  resetNotifications() {
    this._notifications.next([]);
  }

  refreshNotifications() {
    this.http.get<NotificationDto[]>(`${this.apiRoot}/Notification`).subscribe({
      next: (data) => {
        // Keep client-generated and alarm notifications, merge with server notifications
        const current = this._notifications.value.filter(n => n.id.startsWith('client-') || n.id.startsWith('alarm-'));
        this._notifications.next([...current, ...data]);
      },
      error: () => console.warn('Failed to fetch notifications')
    });
  }

  getDevices(): Observable<DeviceDto[]> {
    return this.http.get<DeviceDto[]>(`${this.apiRoot}/Devices`);
  }

  getLatestReadings(): Observable<LatestReadingDto[]> {
    return this.http.get<LatestReadingDto[]>(`${this.apiRoot}/Readings/latest`);
  }

  /** Smoke and leak sensors of the whole home; every signed-in user may see these. */
  getSafetyReadings(): Observable<SafetyReading[]> {
    return this.http.get<SafetyReading[]>(`${this.apiRoot}/Readings/safety`);
  }

  getReadingsByDevice(deviceId: string, hours = 24): Observable<ReadingDto[]> {
    const params = new HttpParams().set('hours', String(hours));
    return this.http.get<ReadingDto[]>(`${this.apiRoot}/Readings/device/${encodeURIComponent(deviceId)}`, { params });
  }

  /**
   * Called by Simulated Sensors (Client-Side)
   */
  addClientNotification(n: NotificationDto) {
    const current = this._notifications.value;
    // Prevent duplicates by ID
    if (!current.find(x => x.id === n.id)) {
      // Prepend new
      this._notifications.next([n, ...current]);
    }
  }

  dismissNotification(id: string): Observable<void> {
    // Remove from local state immediately
    const current = this._notifications.value;
    this._notifications.next(current.filter(n => n.id !== id));

    // Mark as read on the backend if it's a server notification
    if (!id.startsWith('client-') && !id.startsWith('alarm-')) {
      this.http.post(`${this.apiRoot}/Notification/mark-read/${id}`, {}).subscribe({
        error: () => console.warn('Failed to mark notification as read')
      });
    }

    return of<void>(undefined);
  }

  /** Clears this user's own list. Only an Admin or Adult may also silence the buzzer. */
  clearAllNotifications(silenceBuzzer: boolean): Observable<void> {
    this._notifications.next([]);
    // Also clear the buzzer on physical devices
    if (silenceBuzzer) this.clearBuzzer().subscribe({ error: () => console.warn('Failed to silence the buzzer') });
    return this.http.post<void>(`${this.apiRoot}/Notification/clear-all`, {});
  }

  // Clear buzzer alert on physical devices (Arduino/ESP32)
  clearBuzzer(): Observable<any> {
    return this.http.post(`${this.apiRoot}/Dashboard/clear-buzzer`, {});
  }
}

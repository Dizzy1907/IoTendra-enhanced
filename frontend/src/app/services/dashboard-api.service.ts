import { Injectable, InjectionToken, Optional, Inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of, BehaviorSubject } from 'rxjs';
import { delay, tap } from 'rxjs/operators';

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
  readingCount?: number;
}

export interface LatestReadingDto {
  id: string;
  value: number;
  unit: string;
  timestamp: string; // ISO
  deviceId: string;
  DeviceName: string;
}

export interface DeviceStatusDto {
  name: string;
  isActive: boolean;
  lastSeen?: string | null; // ISO
  lastReading?: { value: number; unit: string; timestamp: string } | null;
  status: 'Online' | 'Offline';
}

export interface ReadingDto {
  value: number;
  unit: string;
  timestamp: string; // ISO
}

export interface AlarmHistoryDto {
  id: string;
  message: string;
  triggeredValue: number;
  occurredAt: string; // ISO
}

// New DTOs
export interface SceneDto {
  id: string;
  name: string;
  icon: string;
  active: boolean;
  color: string;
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
    const normalizedBase = (baseUrl ?? 'http://localhost:5083').replace(/\/+$/, '');
    this.apiRoot = `${normalizedBase}/api`;

    // Initialize with some mock backend data
    this.refreshNotifications();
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

  getDeviceStatus(): Observable<DeviceStatusDto[]> {
    return this.http.get<DeviceStatusDto[]>(`${this.apiRoot}/Dashboard/device-status`);
  }

  getReadingsByDevice(deviceId: string, hours = 24): Observable<ReadingDto[]> {
    const params = new HttpParams().set('hours', String(hours));
    return this.http.get<ReadingDto[]>(`${this.apiRoot}/Readings/device/${encodeURIComponent(deviceId)}`, { params });
  }

  getAlarmHistory(deviceId: string): Observable<AlarmHistoryDto[]> {
    return this.http.get<AlarmHistoryDto[]>(
      `${this.apiRoot}/AlarmRules/history/${encodeURIComponent(deviceId)}`
    );
  }

  getReadingsByTime(minutes: number): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiRoot}/Readings?minutes=${minutes}`);
  }


  getScenes(): Observable<SceneDto[]> {

    return of([
      { id: '1', name: 'Good Morning', icon: '☀️', active: false, color: '#f6ad55' },
      { id: '2', name: 'Cinema Mode', icon: '🎬', active: true, color: '#9f7aea' },
      { id: '3', name: 'Away', icon: '🛡️', active: false, color: '#fc8181' },
      { id: '4', name: 'Relax', icon: '🍵', active: false, color: '#68d391' }
    ]).pipe(delay(300));
  }

  /**
   * Returns the BehaviorSubject observable so all components stay in sync
   */
  getNotifications(): Observable<NotificationDto[]> {
    return this.notifications$;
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

  removeClientNotification(id: string) {
    const current = this._notifications.value;
    // Only remove if it exists
    if (current.find(x => x.id === id)) {
      this._notifications.next(current.filter(x => x.id !== id));
    }
  }

  activateScene(sceneId: string, config?: any): Observable<boolean> {
    return of(true).pipe(delay(600));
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

  clearAllNotifications(): Observable<void> {
    this._notifications.next([]);
    // Also clear the buzzer on physical devices
    this.clearBuzzer().subscribe();
    return this.http.post<void>(`${this.apiRoot}/Notification/clear-all`, {});
  }

  // Clear buzzer alert on physical devices (Arduino/ESP32)
  clearBuzzer(): Observable<any> {
    return this.http.post(`${this.apiRoot}/Dashboard/clear-buzzer`, {});
  }
}

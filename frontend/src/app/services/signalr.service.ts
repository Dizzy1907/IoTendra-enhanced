import { Injectable, signal, OnDestroy, inject } from '@angular/core';
import * as signalR from '@microsoft/signalr';
import { environment } from '../../environments/environment';
import { DashboardApiService } from './dashboard-api.service';

export interface AlarmData {
  ruleName: string;
  message: string;
}

@Injectable({
  providedIn: 'root'
})
export class SignalRService implements OnDestroy {
  private hubConnection: signalR.HubConnection | null = null;
  private alarms = signal<AlarmData[]>([]);
  private dashboardApi = inject(DashboardApiService);

  // Expose latest alarm as a signal for reactive UI
  latestAlarm = signal<AlarmData | null>(null);

  constructor() {
    this.startConnection();
  }

  private startConnection(): void {
    const hubUrl = `${environment.apiUrl?.replace('/api', '') || 'http://localhost:5083'}/hubs/iot`;

    this.hubConnection = new signalR.HubConnectionBuilder()
      .withUrl(hubUrl)
      .withAutomaticReconnect()
      .build();

    this.hubConnection
      .start()
      .catch(() => { /* Connection failed silently */ });

    // Listen for alarm events from backend
    this.hubConnection.on('ReceiveAlarm', (data: AlarmData) => {
      this.alarms.update(current => [...current, data]);
      this.latestAlarm.set(data);

      // Immediately add a client-side notification for instant UI feedback
      this.dashboardApi.addClientNotification({
        id: `alarm-${Date.now()}`,
        title: data.ruleName,
        message: data.message,
        time: 'Now',
        type: 'alert'
      });

      // Also refresh from server after a short delay to sync with persisted data
      setTimeout(() => this.dashboardApi.refreshNotifications(), 500);
    });

    // Listen for sensor updates
    this.hubConnection.on('ReceiveSensorData', () => {
      // Sensor data received - handled by UI
    });
  }

  clearAlarms(): void {
    this.alarms.set([]);
    this.latestAlarm.set(null);
    // Also clear the buzzer on physical devices (Arduino/ESP32)
    this.dashboardApi.clearBuzzer().subscribe();
  }

  getAlarms(): AlarmData[] {
    return this.alarms();
  }

  ngOnDestroy(): void {
    if (this.hubConnection) {
      this.hubConnection.stop();
    }
  }
}

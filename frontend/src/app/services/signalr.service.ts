import { Injectable, signal, OnDestroy } from '@angular/core';
import * as signalR from '@microsoft/signalr';
import { environment } from '../../environments/environment';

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
      .then(() => console.log('SignalR Connected'))
      .catch(err => console.error('SignalR Connection Error:', err));

    // Listen for alarm events from backend
    this.hubConnection.on('ReceiveAlarm', (data: AlarmData) => {
      console.log('🚨 Alarm received:', data);
      this.alarms.update(current => [...current, data]);
      this.latestAlarm.set(data);
    });

    // Listen for sensor updates
    this.hubConnection.on('ReceiveSensorData', (data: any) => {
      console.log('📊 Sensor data received:', data);
    });
  }

  clearAlarms(): void {
    this.alarms.set([]);
    this.latestAlarm.set(null);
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

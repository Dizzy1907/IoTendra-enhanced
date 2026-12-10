import { Injectable, signal, OnDestroy, inject } from '@angular/core';
import * as signalR from '@microsoft/signalr';
import { environment } from '../../environments/environment';
import { DashboardApiService } from './dashboard-api.service';
import { AuthService } from './auth.service';
import { ToastService } from '../ui';
import { distinctUntilChanged, map } from 'rxjs';

export interface AlarmData {
  ruleName: string;
  message: string;
}

@Injectable({
  providedIn: 'root'
})
export class SignalRService implements OnDestroy {
  private hubConnection: signalR.HubConnection | null = null;
  private dashboardApi = inject(DashboardApiService);
  private auth = inject(AuthService);
  private toast = inject(ToastService);
  private switching: Promise<unknown> = Promise.resolve();

  // Expose latest alarm as a signal for reactive UI
  latestAlarm = signal<AlarmData | null>(null);

  constructor() {
    // The connection belongs to one signed-in user: on a shared browser the next person must not keep it.
    this.auth.currentUser$
      .pipe(map(user => user?.id ?? null), distinctUntilChanged())
      .subscribe(id => {
        this.latestAlarm.set(null);
        this.dashboardApi.resetNotifications();
        this.toast.toasts.set([]);
        this.switching = this.switching.then(async () => {
          await this.hubConnection?.stop();
          this.hubConnection = null;
          if (id) this.startConnection();
        });
      });
  }

  private startConnection(): void {
    const hubUrl = `${environment.apiUrl.replace(/\/api$/, '')}/hubs/iot`;

    // Never give up: a screen that stopped listening looks the same as a quiet home.
    const connection = new signalR.HubConnectionBuilder()
      .withUrl(hubUrl, { accessTokenFactory: () => this.auth.token ?? '' })
      .withAutomaticReconnect({ nextRetryDelayInMilliseconds: c => Math.min(2000 * c.previousRetryCount, 30_000) })
      .build();
    this.hubConnection = connection;

    // Alarms raised while we were away are in the notification list.
    connection.onreconnected(() => this.dashboardApi.refreshNotifications());
    // The automatic reconnect only covers a connection that once worked.
    const start = (): void => {
      connection.start()
        .then(() => this.dashboardApi.refreshNotifications())
        .catch(() => setTimeout(() => { if (this.hubConnection === connection) start(); }, 10_000));
    };
    start();

    // Listen for alarm events from backend
    this.hubConnection.on('ReceiveAlarm', (data: AlarmData) => {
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
  }

  ngOnDestroy(): void {
    if (this.hubConnection) {
      this.hubConnection.stop();
    }
  }
}

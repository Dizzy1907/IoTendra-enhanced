import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { environment } from '../../environments/environment';

export enum DeviceType {
    Sensor = 0,
    Actuator = 1
}

export interface Device {
    id: string;
    name: string;
    serialNumber: string;
    type: DeviceType | string; // Backend returns "Sensor" or "Actuator" string
    sensorType?: string;
    isActive: boolean;
    lastSeen?: string;
    subAccountId?: string;
    subAccount?: {
        name: string;
    };
    room?: string;
    mqttTopic?: string;
}

export interface AssignDeviceRequest {
    subAccountId: string;
}

export interface DeviceControlRequest {
    command: string;
    value?: any;
}

@Injectable({
    providedIn: 'root'
})
export class DeviceService {
    private apiUrl = `${environment.apiUrl || 'http://localhost:5083/api'}/Devices`;

    private devicesSubject = new BehaviorSubject<Device[]>([]);
    public devices$ = this.devicesSubject.asObservable();

    /** 'failed' means the latest refresh failed, even if an older list is still shown. */
    readonly state = signal<'loading' | 'failed' | 'ready'>('loading');

    constructor(private http: HttpClient) { }

    loadDevices(): void {
        // On failure keep the last list; pages report their own errors.
        this.getMyDevices().subscribe({
            next: devices => {
                this.devicesSubject.next(devices);
                this.state.set('ready');
            },
            error: () => this.state.set('failed'),
        });
    }

    getMyDevices(): Observable<Device[]> {
        return this.http.get<Device[]>(this.apiUrl);
    }

    assignDevice(deviceId: string, subAccountId: string): Observable<any> {
        const payload: AssignDeviceRequest = { subAccountId };
        return this.http.put(`${this.apiUrl}/${deviceId}/assign`, payload);
    }

    unassignDevice(deviceId: string): Observable<any> {
        return this.http.put(`${this.apiUrl}/${deviceId}/unassign`, {});
    }

    /** Resolves only when the board confirmed the new state; errors carry why not (504 no answer, 503 not sent). */
    controlDevice(deviceId: string, on: boolean): Observable<any> {
        const payload: DeviceControlRequest = { command: on ? 'on' : 'off' };
        return this.http.post(`${this.apiUrl}/${deviceId}/control`, payload).pipe(
            tap(() => {
                this.devicesSubject.next(this.devicesSubject.value.map(d => (d.id === deviceId ? { ...d, isActive: on } : d)));
                this.loadDevices(); // a window pair may have changed too
            })
        );
    }

    addDevice(device: { name: string; type: 'Actuator' | 'Sensor'; kind: string; roomId: string }): Observable<Device> {
        const type = device.type === 'Sensor' ? DeviceType.Sensor : DeviceType.Actuator;
        return this.http.post<Device>(this.apiUrl, { ...device, type });
    }

    /** Names that boards sent but no sensor was added for (Admin only). */
    getHeard(): Observable<string[]> {
        return this.http.get<string[]>(`${this.apiUrl}/heard`);
    }

    /** Rules and scenes that removing the device would touch. */
    getUsage(deviceId: string): Observable<{ rules: string[]; scenes: string[] }> {
        return this.http.get<{ rules: string[]; scenes: string[] }>(`${this.apiUrl}/${deviceId}/usage`);
    }

    removeDevice(deviceId: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${deviceId}`).pipe(
            tap(() => this.devicesSubject.next(this.devicesSubject.value.filter(d => d.id !== deviceId)))
        );
    }

    renameDevice(deviceId: string, newName: string): Observable<any> {
        return this.http.put(`${this.apiUrl}/${deviceId}/rename`, { newName });
    }

    updateSensorType(deviceId: string, sensorType: string | null): Observable<any> {
        return this.http.put(`${this.apiUrl}/${deviceId}/sensor-type`, { sensorType });
    }
}

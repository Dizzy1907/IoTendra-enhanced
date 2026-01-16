import { Injectable } from '@angular/core';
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
    tenantId?: string;
    subAccountId?: string;
    subAccount?: {
        name: string;
    };
    isUnclaimed?: boolean;
    room?: string;
    mqttTopic?: string;
}

export interface ClaimDeviceRequest {
    serialNumber: string;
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

    constructor(private http: HttpClient) { }

    loadDevices(): void {
        this.getMyDevices().subscribe(devices => {
            this.devicesSubject.next(devices);
        });
    }

    getMyDevices(): Observable<Device[]> {
        return this.http.get<Device[]>(this.apiUrl);
    }

    getInventory(): Observable<Device[]> {
        return this.http.get<Device[]>(`${this.apiUrl}/inventory`);
    }

    claimDevice(serialNumber: string): Observable<any> {
        const payload: ClaimDeviceRequest = { serialNumber };
        return this.http.post(`${this.apiUrl}/claim`, payload);
    }

    assignDevice(deviceId: string, subAccountId: string): Observable<any> {
        const payload: AssignDeviceRequest = { subAccountId };
        return this.http.put(`${this.apiUrl}/${deviceId}/assign`, payload);
    }

    unassignDevice(deviceId: string): Observable<any> {
        return this.http.put(`${this.apiUrl}/${deviceId}/unassign`, {});
    }

    controlDevice(deviceId: string, command: string, value?: any): Observable<any> {
        const payload: DeviceControlRequest = { command, value };

        // Optimistic update: immediately update local state before backend responds
        if (command === 'toggle') {
            this.updateDeviceStateOptimistically(deviceId);
        }

        return this.http.post(`${this.apiUrl}/${deviceId}/control`, payload).pipe(
            tap(() => {
                // Delay reload to allow backend to process the change
                setTimeout(() => this.loadDevices(), 300);
            })
        );
    }

    /**
     * Immediately update device state in the local BehaviorSubject for instant UI sync
     * This provides real-time synchronization between 3D model and room cards
     */
    private updateDeviceStateOptimistically(deviceId: string): void {
        const currentDevices = this.devicesSubject.value;
        const targetDevice = currentDevices.find(d => d.id === deviceId);

        if (!targetDevice) return;

        const updatedDevices = currentDevices.map(device => {
            // Toggle the clicked device
            if (device.id === deviceId) {
                return { ...device, isActive: !device.isActive };
            }

            // Auto-close pair window when opening one side
            if (!targetDevice.isActive && this.isWindowDevice(targetDevice.name)) {
                const pairWindowName = this.getPairWindowName(targetDevice.name);
                if (pairWindowName && device.name === pairWindowName && device.isActive) {
                    return { ...device, isActive: false };
                }
            }

            return device;
        });
        this.devicesSubject.next(updatedDevices);
    }

    private isWindowDevice(deviceName: string): boolean {
        return deviceName.toLowerCase().includes('window');
    }

    private getPairWindowName(deviceName: string): string | null {
        // Kitchen Window 1 - Left <-> Kitchen Window 1 - Right
        if (deviceName.includes('- Left')) {
            return deviceName.replace('- Left', '- Right');
        } else if (deviceName.includes('- Right')) {
            return deviceName.replace('- Right', '- Left');
        }
        return null;
    }

    renameDevice(deviceId: string, newName: string): Observable<any> {
        return this.http.put(`${this.apiUrl}/${deviceId}/rename`, { newName });
    }

    updateSensorType(deviceId: string, sensorType: string | null): Observable<any> {
        return this.http.put(`${this.apiUrl}/${deviceId}/sensor-type`, { sensorType });
    }
}

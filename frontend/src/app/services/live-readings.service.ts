// frontend/src/app/services/live-readings.service.ts
import { Injectable, OnDestroy, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { interval, Subscription, catchError, of } from 'rxjs';
import { toObservable as fromSignal } from '@angular/core/rxjs-interop';
import { environment } from '../../environments/environment';

export interface SensorReading {
    id: string;
    value: number;
    unit: string;
    timestamp: string;
    deviceName: string;
}

@Injectable({ providedIn: 'root' })
export class LiveReadingsService implements OnDestroy {
    private _readings = signal<SensorReading[]>([]);
    readonly readings = this._readings.asReadonly();
    readonly readings$ = fromSignal(this._readings);

    private _pollingEnabled = signal<boolean>(false);
    readonly pollingEnabled = this._pollingEnabled.asReadonly();
    readonly pollingEnabled$ = fromSignal(this._pollingEnabled);

    private pollingSub?: Subscription;
    private apiUrl = environment.apiUrl;

    constructor(private http: HttpClient) { }

    startPolling(intervalMs = 2000): void {
        if (this.pollingSub) {
            this.pollingSub.unsubscribe();
        }
        this._pollingEnabled.set(true);

        // Fetch immediately, then poll
        this.fetchLatestReadings();

        this.pollingSub = interval(intervalMs).subscribe(() => {
            this.fetchLatestReadings();
        });
    }

    stopPolling(): void {
        if (this.pollingSub) {
            this.pollingSub.unsubscribe();
            this.pollingSub = undefined;
        }
        this._pollingEnabled.set(false);
    }

    fetchLatestReadings(): void {
        this.http.get<SensorReading[]>(`${this.apiUrl}/readings/latest`)
            .pipe(
                catchError(err => {
                    console.error('Failed to fetch readings:', err);
                    return of([]);
                })
            )
            .subscribe(readings => {
                this._readings.set(readings);
            });
    }

    fetchAllReadings(page = 1, size = 50): void {
        this.http.get<SensorReading[]>(`${this.apiUrl}/readings?page=${page}&size=${size}`)
            .pipe(
                catchError(err => {
                    console.error('Failed to fetch readings:', err);
                    return of([]);
                })
            )
            .subscribe(readings => {
                this._readings.set(readings);
            });
    }

    ngOnDestroy(): void {
        this.stopPolling();
    }
}

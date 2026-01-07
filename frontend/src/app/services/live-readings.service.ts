// frontend/src/app/services/live-readings.service.ts
import { Injectable, OnDestroy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, interval, Subscription, catchError, of } from 'rxjs';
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
    private readingsSubject = new BehaviorSubject<SensorReading[]>([]);
    readonly readings$ = this.readingsSubject.asObservable();

    private pollingEnabled = new BehaviorSubject<boolean>(false);
    readonly pollingEnabled$ = this.pollingEnabled.asObservable();

    private pollingSub?: Subscription;
    private apiUrl = environment.apiUrl;

    constructor(private http: HttpClient) { }

    startPolling(intervalMs = 2000): void {
        if (this.pollingSub) {
            this.pollingSub.unsubscribe();
        }
        this.pollingEnabled.next(true);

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
        this.pollingEnabled.next(false);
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
                this.readingsSubject.next(readings);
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
                this.readingsSubject.next(readings);
            });
    }

    ngOnDestroy(): void {
        this.stopPolling();
    }
}

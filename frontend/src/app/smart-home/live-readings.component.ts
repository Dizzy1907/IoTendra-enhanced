// frontend/src/app/smart-home/live-readings.component.ts
import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LiveReadingsService, SensorReading } from '../services/live-readings.service';
import { Subscription } from 'rxjs';

@Component({
    selector: 'app-live-readings',
    standalone: true,
    imports: [CommonModule],
    template: `
    <div class="live-readings-panel">
      <div class="panel-header">
        <h3 class="panel-title">📡 Canlı Sensör Verileri</h3>
        <button class="toggle-btn" [class.active]="isPolling" (click)="togglePolling()">
          {{ isPolling ? '⏸️ Durdur' : '▶️ Başlat' }}
        </button>
      </div>
      
      <div class="readings-container" *ngIf="readings.length; else noData">
        <div class="reading-card" *ngFor="let reading of readings">
          <div class="reading-icon">{{ getIcon(reading.unit) }}</div>
          <div class="reading-info">
            <span class="device-name">{{ reading.deviceName }}</span>
            <span class="reading-value">{{ reading.value | number:'1.1-2' }} {{ reading.unit }}</span>
            <span class="reading-time">{{ formatTime(reading.timestamp) }}</span>
          </div>
        </div>
      </div>
      
      <ng-template #noData>
        <div class="no-data">
          <p>Henüz sensör verisi yok</p>
          <p class="hint">Sensör bağlayın ve veri gönderin</p>
        </div>
      </ng-template>
    </div>
  `,
    styles: [`
    .live-readings-panel {
      background: rgba(26, 26, 59, 0.9);
      backdrop-filter: blur(10px);
      border-radius: 16px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      padding: 16px;
      color: #f5f5f5;
      margin: 16px;
    }

    .panel-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
    }

    .panel-title {
      margin: 0;
      font-size: 1.1rem;
      color: #00e5ff;
    }

    .toggle-btn {
      background: rgba(255, 255, 255, 0.1);
      border: 1px solid rgba(255, 255, 255, 0.2);
      border-radius: 8px;
      padding: 8px 16px;
      color: #f5f5f5;
      cursor: pointer;
      transition: all 0.2s;
    }

    .toggle-btn:hover {
      background: rgba(0, 229, 255, 0.2);
    }

    .toggle-btn.active {
      background: rgba(76, 175, 80, 0.3);
      border-color: #4caf50;
    }

    .readings-container {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .reading-card {
      display: flex;
      align-items: center;
      gap: 12px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 10px;
      padding: 12px;
      transition: all 0.2s;
    }

    .reading-card:hover {
      background: rgba(0, 229, 255, 0.1);
      border-color: rgba(0, 229, 255, 0.3);
    }

    .reading-icon {
      font-size: 1.5rem;
    }

    .reading-info {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .device-name {
      font-weight: 500;
      font-size: 0.9rem;
    }

    .reading-value {
      color: #00e5ff;
      font-size: 1.1rem;
      font-weight: 600;
    }

    .reading-time {
      color: #a8b3cf;
      font-size: 0.75rem;
    }

    .no-data {
      text-align: center;
      padding: 24px;
      color: #a8b3cf;
    }

    .no-data p {
      margin: 4px 0;
    }

    .hint {
      font-size: 0.85rem;
      opacity: 0.7;
    }
  `]
})
export class LiveReadingsComponent implements OnInit, OnDestroy {
    readings: SensorReading[] = [];
    isPolling = false;
    private subs = new Subscription();

    constructor(private liveReadings: LiveReadingsService) { }

    ngOnInit(): void {
        this.subs.add(
            this.liveReadings.readings$.subscribe(readings => {
                this.readings = readings;
            })
        );

        this.subs.add(
            this.liveReadings.pollingEnabled$.subscribe(enabled => {
                this.isPolling = enabled;
            })
        );

        // Auto-start polling
        this.liveReadings.startPolling(3000);
    }

    ngOnDestroy(): void {
        this.subs.unsubscribe();
        this.liveReadings.stopPolling();
    }

    togglePolling(): void {
        if (this.isPolling) {
            this.liveReadings.stopPolling();
        } else {
            this.liveReadings.startPolling(3000);
        }
    }

    getIcon(unit: string): string {
        switch (unit) {
            case '°C': return '🌡️';
            case 'bool': return '🚨';
            case 'cm': return '📏';
            case 'lx': return '💡';
            case '%': return '💧';
            case 'ppm': return '💨';
            default: return '📊';
        }
    }

    formatTime(timestamp: string): string {
        return new Date(timestamp).toLocaleTimeString('tr-TR');
    }
}

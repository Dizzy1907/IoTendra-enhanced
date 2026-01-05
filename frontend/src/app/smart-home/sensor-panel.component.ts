// frontend/src/app/smart-home/sensor-panel.component.ts
import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  SensorStateService,
  SensorType,
  SensorInstance,
} from '../services/sensor-state.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-sensor-panel',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="sensor-panel">
      <h2 class="panel-title">Sensör Paneli</h2>

      <!-- Sensor Type Selection -->
      <div class="sensor-types">
        <div class="sensor-type-grid">
          <button
            *ngFor="let type of sensorTypes"
            class="sensor-type-btn"
            [class.active]="placementType === type.id"
            (click)="selectSensorType(type.id)"
            [title]="type.name">
            <img class="sensor-icon" [src]="type.icon" [alt]="type.name" />
            <span class="sensor-name">{{ type.name }}</span>
          </button>
        </div>
        <div class="placement-hint" *ngIf="placementType">
          <span class="hint-text">
            {{ getSelectedTypeName() }} yerleştirmek için 3D evde bir yere tıklayın
          </span>
        </div>
      </div>

      <!-- Placed Sensors List -->
      <div class="sensors-list">
        <h3 class="list-title">Yerleştirilmiş Sensörler ({{ sensors.length }})</h3>
        <div class="sensors-container" *ngIf="sensors.length; else noSensors">
          <div
            *ngFor="let sensor of sensors"
            class="sensor-item"
            [class.highlighted]="highlightedSensorId === sensor.id"
            (mouseenter)="highlightSensor(sensor.id)"
            (mouseleave)="highlightSensor(null)"
            (click)="highlightSensor(sensor.id)">
            <div class="sensor-info">
              <div class="sensor-header">
                <img class="sensor-icon-small" [src]="getSensorIcon(sensor.type)" [alt]="sensor.name" />
                <span class="sensor-name-text">{{ sensor.name }}</span>
                <span class="sensor-status" [class.active]="sensor.active"></span>
              </div>
              <div class="sensor-details">
                <span class="sensor-room">📍 {{ sensor.roomName }}</span>
                <span class="sensor-value">
                  {{ formatSensorValue(sensor) }}
                </span>
              </div>
            </div>
          </div>
        </div>
        <ng-template #noSensors>
          <div class="no-sensors">
            <p>Henüz sensör yerleştirilmedi</p>
            <p>Yukarıdan bir sensör tipi seçip 3D evde yerleştirin</p>
          </div>
        </ng-template>
      </div>
    </div>
  `,
  styles: [
    `
      .sensor-panel {
        height: 100%;
        background: rgba(26, 26, 59, 0.85);
        backdrop-filter: blur(10px);
        border-radius: 16px;
        border: 1px solid rgba(255, 255, 255, 0.1);
        padding: 20px;
        color: #f5f5f5;
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }

      .panel-title {
        margin: 0 0 20px 0;
        font-size: 1.4rem;
        font-weight: 600;
        text-align: center;
        color: #00e5ff;
      }

      .sensor-types {
        margin-bottom: 24px;
      }

      .sensor-type-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 8px;
        margin-bottom: 12px;
      }

      .sensor-type-btn {
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 12px;
        padding: 12px 8px;
        color: #f5f5f5;
        cursor: pointer;
        transition: all 0.2s ease;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
      }

      .sensor-type-btn:hover {
        background: rgba(0, 229, 255, 0.1);
        border-color: rgba(0, 229, 255, 0.3);
        transform: translateY(-1px);
      }

      .sensor-type-btn.active {
        background: rgba(0, 229, 255, 0.2);
        border-color: #00e5ff;
        box-shadow: 0 0 12px rgba(0, 229, 255, 0.3);
      }

      .sensor-icon {
        width: 24px;
        height: 24px;
        object-fit: contain;
      }

      .sensor-name {
        font-size: 0.75rem;
        text-align: center;
      }

      .placement-hint {
        background: rgba(0, 229, 255, 0.1);
        border: 1px solid rgba(0, 229, 255, 0.3);
        border-radius: 8px;
        padding: 8px 12px;
        text-align: center;
      }

      .hint-text {
        font-size: 0.8rem;
        color: #00e5ff;
      }

      .sensors-list {
        flex: 1;
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }

      .list-title {
        margin: 0 0 12px 0;
        font-size: 1rem;
        font-weight: 500;
        color: #a8b3cf;
      }

      .sensors-container {
        flex: 1;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .sensor-item {
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 10px;
        padding: 12px;
        cursor: pointer;
        transition: all 0.2s ease;
      }

      .sensor-item:hover,
      .sensor-item.highlighted {
        background: rgba(0, 229, 255, 0.1);
        border-color: rgba(0, 229, 255, 0.3);
        transform: translateX(2px);
      }

      .sensor-header {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 6px;
      }

      .sensor-icon-small {
        width: 20px;
        height: 20px;
        object-fit: contain;
      }

      .sensor-name-text {
        flex: 1;
        font-weight: 500;
        font-size: 0.9rem;
      }

      .sensor-status {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #666;
      }

      .sensor-status.active {
        background: #4caf50;
        box-shadow: 0 0 6px rgba(76, 175, 80, 0.5);
      }

      .sensor-details {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 0.8rem;
      }

      .sensor-room {
        color: #a8b3cf;
      }

      .sensor-value {
        color: #00e5ff;
        font-weight: 500;
      }

      .no-sensors {
        text-align: center;
        color: #a8b3cf;
        padding: 20px;
      }

      .no-sensors p {
        margin: 8px 0;
        font-size: 0.9rem;
      }
    `,
  ],
})
export class SensorPanelComponent implements OnInit, OnDestroy {
  sensors: SensorInstance[] = [];
  placementType: SensorType | null = null;
  highlightedSensorId: number | null = null;

  private subs = new Subscription();

  sensorTypes = [
    { id: 'TEMP' as SensorType, name: 'Sıcaklık', icon: 'assets/models/Thermometer.png' },
    { id: 'LIGHT' as SensorType, name: 'Işık', icon: 'assets/models/Light.png' },
    { id: 'MOTION' as SensorType, name: 'Hareket', icon: 'assets/models/Motion Sensor.png' },
    { id: 'LEAK' as SensorType, name: 'Su Kaçağı', icon: 'assets/models/Water Leak Sensor.png' },
    { id: 'SMOKE' as SensorType, name: 'Duman/CO₂', icon: 'assets/models/Global Warming.png' },
    { id: 'CURTAIN' as SensorType, name: 'Perde', icon: 'assets/models/Light.png' },
  ];

  constructor(private sensorState: SensorStateService) { }

  ngOnInit(): void {
    this.subs.add(
      this.sensorState.sensors$.subscribe((sensors) => {
        this.sensors = sensors;
      }),
    );

    this.subs.add(
      this.sensorState.placementType$.subscribe((type) => {
        this.placementType = type;
      }),
    );

    this.subs.add(
      this.sensorState.highlightedSensorId$.subscribe((id) => {
        this.highlightedSensorId = id;
      }),
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  selectSensorType(type: SensorType): void {
    const newType = this.placementType === type ? null : type;
    this.sensorState.setPlacementType(newType);
  }

  getSelectedTypeName(): string {
    if (!this.placementType) return '';
    const type = this.sensorTypes.find((t) => t.id === this.placementType);
    return type ? type.name : '';
  }

  getSensorIcon(type: SensorType): string {
    const sensorType = this.sensorTypes.find((t) => t.id === type);
    return sensorType ? sensorType.icon : 'assets/models/Light.png';
  }

  highlightSensor(id: number | null): void {
    this.sensorState.setHighlightedSensor(id);
  }

  formatSensorValue(sensor: SensorInstance): string {
    switch (sensor.type) {
      case 'MOTION':
        return sensor.value > 50 ? 'Hareket Var' : 'Hareket Yok';
      case 'LEAK':
        return sensor.value > 50 ? 'Su Kaçağı Var' : 'Normal';
      case 'SMOKE':
        return sensor.value > 70 ? 'ALARM! Duman/CO₂' : 'Normal';
      case 'CURTAIN':
        return sensor.value > 50 ? 'Perde Açık' : 'Perde Kapalı';
      default:
        return `${sensor.value.toFixed(1)} ${sensor.unit}`;
    }
  }
}

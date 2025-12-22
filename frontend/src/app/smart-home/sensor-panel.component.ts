// frontend/src/app/smart-home/sensor-panel.component.ts
import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  SensorStateService,
  SensorType,
  SensorInstance,
} from '../services/sensor-state.service';
import { Subscription } from 'rxjs';
<<<<<<< HEAD
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
=======
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5

@Component({
  selector: 'app-sensor-panel',
  standalone: true,
  imports: [CommonModule],
  template: `
<<<<<<< HEAD
    <div class="sensor-panel glass">
      <h2 class="panel-title">Sensor Panel</h2>
=======
    <div class="sensor-panel">
      <h2 class="panel-title">Sensör Paneli</h2>
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5

      <!-- Sensor Type Selection -->
      <div class="sensor-types">
        <div class="sensor-type-grid">
          <button
            *ngFor="let type of sensorTypes"
            class="sensor-type-btn"
            [class.active]="placementType === type.id"
            (click)="selectSensorType(type.id)"
            [title]="type.name">
<<<<<<< HEAD
            <div class="sensor-icon-wrapper" [innerHTML]="type.svgIcon"></div>
=======
            <img class="sensor-icon" [src]="type.icon" [alt]="type.name" />
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
            <span class="sensor-name">{{ type.name }}</span>
          </button>
        </div>
        <div class="placement-hint" *ngIf="placementType">
          <span class="hint-text">
<<<<<<< HEAD
            Click anywhere in the 3D home to place <strong>{{ getSelectedTypeName() }}</strong>
=======
            {{ getSelectedTypeName() }} yerleştirmek için 3D evde bir yere tıklayın
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
          </span>
        </div>
      </div>

      <!-- Placed Sensors List -->
      <div class="sensors-list">
<<<<<<< HEAD
        <h3 class="list-title">Placed Sensors ({{ sensors.length }})</h3>
=======
        <h3 class="list-title">Yerleştirilmiş Sensörler ({{ sensors.length }})</h3>
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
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
<<<<<<< HEAD
                <div class="sensor-icon-small" [innerHTML]="getSensorIcon(sensor.type)"></div>
=======
                <img class="sensor-icon-small" [src]="getSensorIcon(sensor.type)" [alt]="sensor.name" />
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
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
<<<<<<< HEAD
            <div class="empty-icon">🔌</div>
            <p>No sensors placed yet</p>
            <small>Select a sensor type above and click on the 3D plan to add it.</small>
=======
            <p>Henüz sensör yerleştirilmedi</p>
            <p>Yukarıdan bir sensör tipi seçip 3D evde yerleştirin</p>
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
          </div>
        </ng-template>
      </div>
    </div>
  `,
  styles: [
    `
      .sensor-panel {
        height: 100%;
<<<<<<< HEAD
        display: flex;
        flex-direction: column;
        overflow: hidden;
        color: #edf2f7;
        padding: 24px;
        /* integrated glass style relies on parent context or we can force background if needed, 
           but parent usually provides background. We'll ensure transparent here to let parent glass show */
        background: transparent; 
      }

      .panel-title {
        margin: 0 0 24px 0;
        font-size: 1.25rem;
        font-weight: 700;
        color: #fff;
        letter-spacing: 0.5px;
        border-left: 4px solid #ed8936; /* Bohemian Orange */
        padding-left: 12px;
        line-height: 1;
=======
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
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
      }

      .sensor-types {
        margin-bottom: 24px;
<<<<<<< HEAD
        flex-shrink: 0;
=======
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
      }

      .sensor-type-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
<<<<<<< HEAD
        gap: 10px;
=======
        gap: 8px;
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
        margin-bottom: 12px;
      }

      .sensor-type-btn {
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
<<<<<<< HEAD
        border-radius: 14px;
        padding: 16px 8px;
        color: #e2e8f0;
=======
        border-radius: 12px;
        padding: 12px 8px;
        color: #f5f5f5;
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
        cursor: pointer;
        transition: all 0.2s ease;
        display: flex;
        flex-direction: column;
        align-items: center;
<<<<<<< HEAD
        gap: 8px;
      }

      .sensor-type-btn:hover {
        background: rgba(255, 255, 255, 0.1);
        transform: translateY(-2px);
      }

      .sensor-type-btn.active {
        background: rgba(44, 122, 123, 0.2); /* Deep Teal tint */
        border-color: #2c7a7b;
        box-shadow: 0 0 0 2px rgba(44, 122, 123, 0.3);
      }
      .sensor-type-btn.active .sensor-icon-wrapper {
        color: #4fd1c5; /* Brighter Teal for icon */
      }

      .sensor-icon-wrapper {
        width: 28px;
        height: 28px;
        display: flex;
        align-items: center;
        justify-content: center;
        color: #cbd5e0;
        transition: color 0.2s;
      }
      
      /* Target SVGs specially */
      ::ng-deep .sensor-icon-wrapper svg,
      ::ng-deep .sensor-icon-small svg { 
        width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 2; 
      }

      .sensor-name {
        font-size: 0.8rem;
        font-weight: 500;
=======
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
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
        text-align: center;
      }

      .placement-hint {
<<<<<<< HEAD
        background: rgba(237, 137, 54, 0.15); /* Orange tint */
        border: 1px solid rgba(237, 137, 54, 0.3);
        border-radius: 8px;
        padding: 10px 12px;
=======
        background: rgba(0, 229, 255, 0.1);
        border: 1px solid rgba(0, 229, 255, 0.3);
        border-radius: 8px;
        padding: 8px 12px;
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
        text-align: center;
      }

      .hint-text {
        font-size: 0.8rem;
<<<<<<< HEAD
        color: #fbd38d; /* Soft Orange */
        line-height: 1.4;
        display: block;
=======
        color: #00e5ff;
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
      }

      .sensors-list {
        flex: 1;
        display: flex;
        flex-direction: column;
        overflow: hidden;
<<<<<<< HEAD
        min-height: 0; /* Fix flex overflow */
      }

      .list-title {
        margin: 0 0 16px 0;
        font-size: 0.9rem;
        font-weight: 600;
        color: #a0aec0;
        text-transform: uppercase;
        letter-spacing: 0.05em;
=======
      }

      .list-title {
        margin: 0 0 12px 0;
        font-size: 1rem;
        font-weight: 500;
        color: #a8b3cf;
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
      }

      .sensors-container {
        flex: 1;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
<<<<<<< HEAD
        gap: 10px;
        padding-right: 4px; /* for scrollbar */
      }
      
      .sensors-container::-webkit-scrollbar { width: 4px; }
      .sensors-container::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.2); border-radius: 4px; }

      .sensor-item {
        background: rgba(0, 0, 0, 0.2);
        border: 1px solid rgba(255, 255, 255, 0.05);
        border-radius: 12px;
        padding: 14px;
=======
        gap: 8px;
      }

      .sensor-item {
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 10px;
        padding: 12px;
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
        cursor: pointer;
        transition: all 0.2s ease;
      }

      .sensor-item:hover,
      .sensor-item.highlighted {
<<<<<<< HEAD
        background: rgba(44, 122, 123, 0.15);
        border-color: rgba(44, 122, 123, 0.4);
=======
        background: rgba(0, 229, 255, 0.1);
        border-color: rgba(0, 229, 255, 0.3);
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
        transform: translateX(2px);
      }

      .sensor-header {
        display: flex;
        align-items: center;
<<<<<<< HEAD
        gap: 10px;
        margin-bottom: 8px;
=======
        gap: 8px;
        margin-bottom: 6px;
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
      }

      .sensor-icon-small {
        width: 20px;
        height: 20px;
<<<<<<< HEAD
        color: #ed8936;
=======
        object-fit: contain;
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
      }

      .sensor-name-text {
        flex: 1;
<<<<<<< HEAD
        font-weight: 600;
        font-size: 0.95rem;
        color: #fff;
=======
        font-weight: 500;
        font-size: 0.9rem;
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
      }

      .sensor-status {
        width: 8px;
        height: 8px;
        border-radius: 50%;
<<<<<<< HEAD
        background: #4a5568;
      }

      .sensor-status.active {
        background: #48bb78;
        box-shadow: 0 0 8px rgba(72, 187, 120, 0.5);
=======
        background: #666;
      }

      .sensor-status.active {
        background: #4caf50;
        box-shadow: 0 0 6px rgba(76, 175, 80, 0.5);
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
      }

      .sensor-details {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 0.8rem;
<<<<<<< HEAD
        padding-left: 30px; /* align with text */
      }

      .sensor-room {
        color: #a0aec0;
        display: flex;
        align-items:center;
        gap: 4px;
      }

      .sensor-value {
        color: #4fd1c5; /* Teal */
        font-weight: 600;
      }

      .no-sensors {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        color: #718096;
        padding: 20px;
        background: rgba(0,0,0,0.1);
        border-radius: 16px;
        border: 2px dashed rgba(255,255,255,0.05);
      }
      
      .empty-icon { font-size: 2rem; margin-bottom: 12px; opacity: 0.5; }

      .no-sensors p {
        margin: 0 0 6px 0;
        font-size: 1rem;
        font-weight: 500;
        color: #a0aec0;
      }
      .no-sensors small {
        font-size: 0.8rem;
        max-width: 180px;
        line-height: 1.4;
=======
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
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
      }
    `,
  ],
})
export class SensorPanelComponent implements OnInit, OnDestroy {
  sensors: SensorInstance[] = [];
  placementType: SensorType | null = null;
  highlightedSensorId: number | null = null;

  private subs = new Subscription();

<<<<<<< HEAD
  // Defined Clean SVGs
  sensorTypes: any[] = [];

  constructor(
    private sensorState: SensorStateService,
    private sanitizer: DomSanitizer
  ) {
    this.sensorTypes = [
      {
        id: 'TEMP' as SensorType,
        name: 'Temperature',
        svgIcon: this.sanitizer.bypassSecurityTrustHtml('<svg viewBox="0 0 24 24"><path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/></svg>')
      },
      {
        id: 'LIGHT' as SensorType,
        name: 'Light',
        svgIcon: this.sanitizer.bypassSecurityTrustHtml('<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/><path d="M12 1v2m0 18v2M4.22 4.22l1.42 1.42m12.72 12.72l1.42 1.42M1 12h2m18 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>')
      },
      {
        id: 'MOTION' as SensorType,
        name: 'Motion',
        svgIcon: this.sanitizer.bypassSecurityTrustHtml('<svg viewBox="0 0 24 24"><path d="M2 12h20"/><path d="M20 7.5c0 1.5-2 3-8 3s-8-1.5-8-3"/><path d="M20 16.5c0-1.5-2-3-8-3s-8 1.5-8 3"/></svg>') // simplified signal waves
      },
      {
        id: 'LEAK' as SensorType,
        name: 'Leak',
        svgIcon: this.sanitizer.bypassSecurityTrustHtml('<svg viewBox="0 0 24 24"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>') // water drop
      },
      {
        id: 'SMOKE' as SensorType,
        name: 'Smoke/CO₂',
        svgIcon: this.sanitizer.bypassSecurityTrustHtml('<svg viewBox="0 0 24 24"><path d="M8 9l2 11"/><path d="M16 9l-2 11"/><path d="M12 3a9 9 0 0 0-9 9a9 9 0 0 0 18 0a9 9 0 0 0-9-9z"/></svg>') // gas mask / generic hazard but simple
      },
      {
        id: 'CURTAIN' as SensorType,
        name: 'Curtain',
        svgIcon: this.sanitizer.bypassSecurityTrustHtml('<svg viewBox="0 0 24 24"><path d="M5 3v18"/><path d="M19 3v18"/><path d="M5 3h14"/><path d="M5 21h14"/><rect x="8" y="6" width="8" height="12" rx="1"/></svg>') // window/curtain
      },
    ];
  }
=======
  sensorTypes = [
    { id: 'TEMP' as SensorType, name: 'Sıcaklık', icon: 'assets/models/Thermometer.png' },
    { id: 'LIGHT' as SensorType, name: 'Işık', icon: 'assets/models/Light.png' },
    { id: 'MOTION' as SensorType, name: 'Hareket', icon: 'assets/models/Motion Sensor.png' },
    { id: 'LEAK' as SensorType, name: 'Su Kaçağı', icon: 'assets/models/Water Leak Sensor.png' },
    { id: 'SMOKE' as SensorType, name: 'Duman/CO₂', icon: 'assets/models/Global Warming.png' },
    { id: 'CURTAIN' as SensorType, name: 'Perde', icon: 'assets/models/Light.png' },
  ];

  constructor(private sensorState: SensorStateService) {}
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5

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

<<<<<<< HEAD
  getSensorIcon(type: SensorType): SafeHtml {
    const sensorType = this.sensorTypes.find((t) => t.id === type);
    return sensorType ? sensorType.svgIcon : '';
=======
  getSensorIcon(type: SensorType): string {
    const sensorType = this.sensorTypes.find((t) => t.id === type);
    return sensorType ? sensorType.icon : 'assets/models/Light.png';
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
  }

  highlightSensor(id: number | null): void {
    this.sensorState.setHighlightedSensor(id);
  }

  formatSensorValue(sensor: SensorInstance): string {
    switch (sensor.type) {
      case 'MOTION':
<<<<<<< HEAD
        return sensor.value > 50 ? 'Detected' : 'None';
      case 'LEAK':
        return sensor.value > 50 ? 'Leak Detected!' : 'Safe';
      case 'SMOKE':
        return sensor.value > 70 ? 'DANGER!' : 'Safe';
      case 'CURTAIN':
        return sensor.value > 50 ? 'Open' : 'Closed';
=======
        return sensor.value > 50 ? 'Hareket Var' : 'Hareket Yok';
      case 'LEAK':
        return sensor.value > 50 ? 'Su Kaçağı Var' : 'Normal';
      case 'SMOKE':
        return sensor.value > 70 ? 'ALARM! Duman/CO₂' : 'Normal';
      case 'CURTAIN':
        return sensor.value > 50 ? 'Perde Açık' : 'Perde Kapalı';
>>>>>>> 32ab458191adda3d940359d14e57f997a07850b5
      default:
        return `${sensor.value.toFixed(1)} ${sensor.unit}`;
    }
  }
}

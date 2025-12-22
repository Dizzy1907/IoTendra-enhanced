import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SensorStateService, SensorInstance, SensorType } from '../services/sensor-state.service';
import { Subscription } from 'rxjs';

interface VideoSensorOverlay {
  id: number;
  type: SensorType;
  name: string;
  roomName: string;
  nx: number;
  ny: number;
  value: number;
  unit: string;
  active: boolean;
  isAlarm: boolean;
}

@Component({
  selector: 'app-modern-apartment-video',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="video-container" (click)="onContainerClick($event)" (mousemove)="onMouseMove($event)">
      <video #videoElement 
             class="apartment-video"
             autoplay 
             loop 
             muted 
             playsinline
             (loadeddata)="onVideoLoaded()">
        <source src="assets/videos/modern-apartment-tour.mp4" type="video/mp4">
        <source src="assets/videos/modern-apartment-tour.webm" type="video/webm">
      </video>
      
      <div class="apartment-layout" [class.hidden]="videoLoaded">
        <div class="room salon"><span>SALON</span></div>
        <div class="room kitchen"><span>MUTFAK</span></div>
        <div class="room bedroom"><span>YATAK ODASI</span></div>
        <div class="room bathroom"><span>BANYO</span></div>
        <div class="room balcony"><span>BALKON</span></div>
        
        <div class="particle" *ngFor="let p of particles" 
             [style.left.%]="p.x" 
             [style.top.%]="p.y"
             [style.animation-delay]="p.delay + 's'"></div>
      </div>
      
      <div *ngFor="let sensor of sensorOverlays" 
           class="sensor-overlay"
           [style.left.%]="sensor.nx * 100"
           [style.top.%]="sensor.ny * 100"
           [class.alarm]="sensor.isAlarm">
        <div class="sensor-icon">{{ getSensorIcon(sensor.type) }}</div>
        <div class="sensor-info">
          <div>{{ sensor.name }}</div>
          <div>{{ formatSensorValue(sensor) }}</div>
        </div>
      </div>
      
      <div *ngIf="placementType" 
           class="placement-indicator"
           [style.left.px]="mouseX"
           [style.top.px]="mouseY">
        {{ getSensorIcon(placementType) }}
      </div>
    </div>
  `,
  styles: [`
    .video-container {
      width: 100%;
      height: 100%;
      position: relative;
      background: linear-gradient(45deg, #0a0a2e, #1a1a4e, #2a2a6e);
      border-radius: 12px;
      overflow: hidden;
      cursor: crosshair;
    }

    .apartment-video {
      width: 100%;
      height: 100%;
      object-fit: cover;
      border-radius: 12px;
    }

    .apartment-layout {
      width: 100%;
      height: 100%;
      position: relative;
    }

    .apartment-layout.hidden {
      display: none;
    }

    .room {
      position: absolute;
      border: 2px solid #00ffff;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #00ffff;
      font-size: 12px;
      font-weight: bold;
      text-shadow: 0 0 10px #00ffff;
      animation: roomPulse 3s ease-in-out infinite alternate;
    }

    .salon { top: 30%; left: 10%; width: 50%; height: 40%; }
    .kitchen { top: 20%; right: 10%; width: 30%; height: 30%; }
    .bedroom { bottom: 10%; left: 10%; width: 40%; height: 20%; }
    .bathroom { bottom: 20%; right: 20%; width: 20%; height: 20%; }
    .balcony { top: 20%; left: 0%; width: 20%; height: 60%; }

    .particle {
      position: absolute;
      width: 3px;
      height: 3px;
      background: #00ffff;
      border-radius: 50%;
      animation: float 4s ease-in-out infinite;
      box-shadow: 0 0 6px #00ffff;
    }

    .sensor-overlay {
      position: absolute;
      transform: translate(-50%, -50%);
      z-index: 10;
    }

    .sensor-icon {
      width: 30px;
      height: 30px;
      border-radius: 50%;
      background: rgba(0, 255, 255, 0.3);
      border: 2px solid #00ffff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 16px;
      animation: sensorGlow 2s ease-in-out infinite alternate;
    }

    .sensor-overlay.alarm .sensor-icon {
      background: rgba(255, 0, 0, 0.5);
      border-color: #ff0000;
      animation: alarmBlink 1s ease-in-out infinite;
    }

    .sensor-info {
      position: absolute;
      top: 35px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(0, 0, 0, 0.8);
      color: #00ffff;
      padding: 4px 8px;
      border-radius: 4px;
      font-size: 10px;
      white-space: nowrap;
      opacity: 0;
      transition: opacity 0.3s;
    }

    .sensor-overlay:hover .sensor-info {
      opacity: 1;
    }

    .placement-indicator {
      position: absolute;
      transform: translate(-50%, -50%);
      font-size: 20px;
      animation: placementBlink 1s ease-in-out infinite;
      pointer-events: none;
      z-index: 20;
    }

    @keyframes roomPulse {
      0% { border-color: rgba(0, 255, 255, 0.3); }
      100% { border-color: rgba(0, 255, 255, 0.8); }
    }

    @keyframes float {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-15px); }
    }

    @keyframes sensorGlow {
      0% { box-shadow: 0 0 5px #00ffff; }
      100% { box-shadow: 0 0 15px #00ffff; }
    }

    @keyframes alarmBlink {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.3; }
    }

    @keyframes placementBlink {
      0%, 100% { opacity: 0.5; }
      50% { opacity: 1; }
    }
  `]
})
export class ModernApartmentVideoComponent implements OnInit, OnDestroy {
  sensorOverlays: VideoSensorOverlay[] = [];
  placementType: SensorType | null = null;
  mouseX = 0;
  mouseY = 0;
  videoLoaded = false;
  
  particles = [
    { x: 20, y: 30, delay: 0 },
    { x: 60, y: 50, delay: 1 },
    { x: 80, y: 20, delay: 2 },
    { x: 40, y: 70, delay: 3 },
    { x: 90, y: 80, delay: 4 }
  ];

  private roomMap = [
    { name: 'SALON', bounds: { minX: 0.1, maxX: 0.6, minY: 0.3, maxY: 0.7 } },
    { name: 'MUTFAK', bounds: { minX: 0.6, maxX: 0.9, minY: 0.2, maxY: 0.6 } },
    { name: 'YATAK ODASI', bounds: { minX: 0.1, maxX: 0.5, minY: 0.7, maxY: 0.9 } },
    { name: 'BANYO', bounds: { minX: 0.5, maxX: 0.8, minY: 0.6, maxY: 0.9 } },
    { name: 'BALKON', bounds: { minX: 0.0, maxX: 0.2, minY: 0.2, maxY: 0.8 } }
  ];

  private subs = new Subscription();

  constructor(private sensorState: SensorStateService) {}

  ngOnInit(): void {
    this.subs.add(
      this.sensorState.sensors$.subscribe(sensors => {
        this.updateSensorOverlays(sensors);
      })
    );

    this.subs.add(
      this.sensorState.placementType$.subscribe(type => {
        this.placementType = type;
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  onContainerClick(event: MouseEvent): void {
    if (this.placementType) {
      const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
      const nx = (event.clientX - rect.left) / rect.width;
      const ny = (event.clientY - rect.top) / rect.height;
      const roomName = this.getRoomAtPosition(nx, ny);

      this.sensorState.placeSensor(
        this.placementType,
        { x: nx, y: ny, z: 0 },
        roomName
      );

      this.sensorState.setPlacementType(null);
    }
  }

  onMouseMove(event: MouseEvent): void {
    if (this.placementType) {
      const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
      this.mouseX = event.clientX - rect.left;
      this.mouseY = event.clientY - rect.top;
    }
  }

  onVideoLoaded(): void {
    this.videoLoaded = true;
  }

  private updateSensorOverlays(sensors: SensorInstance[]): void {
    const videoSensors = sensors.filter(s => s.position.z === 0);
    
    this.sensorOverlays = videoSensors.map(sensor => ({
      id: sensor.id,
      type: sensor.type,
      name: sensor.name,
      roomName: sensor.roomName,
      nx: sensor.position.x,
      ny: sensor.position.y,
      value: sensor.value,
      unit: sensor.unit,
      active: sensor.active,
      isAlarm: this.isAlarmState(sensor)
    }));
  }

  private getRoomAtPosition(nx: number, ny: number): string {
    for (const room of this.roomMap) {
      if (nx >= room.bounds.minX && nx <= room.bounds.maxX &&
          ny >= room.bounds.minY && ny <= room.bounds.maxY) {
        return room.name;
      }
    }
    return 'GENEL ALAN';
  }

  private isAlarmState(sensor: SensorInstance): boolean {
    switch (sensor.type) {
      case 'MOTION': return sensor.value > 50;
      case 'LEAK': return sensor.value > 50;
      case 'SMOKE': return sensor.value > 70;
      default: return false;
    }
  }

  getSensorIcon(type: SensorType): string {
    switch (type) {
      case 'TEMP': return '🌡️';
      case 'LIGHT': return '💡';
      case 'MOTION': return '🚶';
      case 'LEAK': return '💧';
      case 'SMOKE': return '☁️';
      case 'CURTAIN': return '🪟';
      default: return '📡';
    }
  }

  formatSensorValue(sensor: VideoSensorOverlay): string {
    switch (sensor.type) {
      case 'MOTION': return sensor.value > 50 ? 'Hareket Var' : 'Hareket Yok';
      case 'LEAK': return sensor.value > 50 ? 'Su Kaçağı' : 'Normal';
      case 'SMOKE': return sensor.value > 70 ? 'ALARM!' : 'Normal';
      case 'CURTAIN': return sensor.value > 50 ? 'Açık' : 'Kapalı';
      default: return `${sensor.value.toFixed(1)} ${sensor.unit}`;
    }
  }
}
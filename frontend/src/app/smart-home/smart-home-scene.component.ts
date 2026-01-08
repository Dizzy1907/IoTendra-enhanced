import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnDestroy,
  OnInit,
  OnChanges,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import {
  SensorStateService,
  SensorInstance,
  SensorType,
} from '../services/sensor-state.service';
import { Subscription } from 'rxjs';

type ViewMode = 'exterior' | 'interiorTop' | 'interiorWalk';

interface Room {
  name: string;
  bounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  };
  center: { x: number; z: number };
}

type WalkButtonDirection =
  | 'forward'
  | 'back'
  | 'left'
  | 'right'
  | 'turnLeft'
  | 'turnRight';

@Component({
  selector: 'app-smart-home-scene',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="scene-root">
      <!-- Oda etiketi (walk modunda) -->
      <div
        class="room-label"
        *ngIf="viewMode === 'interiorWalk' && currentRoomLabel"
      >
        {{ currentRoomLabel }}
      </div>

      <!-- Controls info -->
      <div class="controls-hint">
        <span *ngIf="viewMode === 'exterior'">
          3D House View · Mouse: Orbit · Scroll: Zoom
        </span>
        <span *ngIf="viewMode === 'interiorTop'">
          Modern Apartment · Bird's Eye · Mouse: Pan/Zoom · V: Switch to Exterior
        </span>
        <span *ngIf="viewMode === 'interiorWalk'">
          Interior View · WASD: Move · Double Click: Step Forward · Mouse (hold): Look · V: Bird's Eye
        </span>
      </div>


      <!-- Walk modu için ekranda yön tuşları -->
      <div class="walk-overlay" *ngIf="viewMode === 'interiorWalk'">
        <div class="walk-pad">
          <button
            class="walk-btn up"
            (mousedown)="walkButtonDown('forward')"
            (mouseup)="walkButtonUp('forward')"
            (mouseleave)="walkButtonUp('forward')"
            (touchstart)="walkButtonDown('forward')"
            (touchend)="walkButtonUp('forward')"
          >
            ↑
          </button>
          <div class="walk-middle-row">
            <button
              class="walk-btn left"
              (mousedown)="walkButtonDown('left')"
              (mouseup)="walkButtonUp('left')"
              (mouseleave)="walkButtonUp('left')"
              (touchstart)="walkButtonDown('left')"
              (touchend)="walkButtonUp('left')"
            >
              ←
            </button>
            <button
              class="walk-btn down"
              (mousedown)="walkButtonDown('back')"
              (mouseup)="walkButtonUp('back')"
              (mouseleave)="walkButtonUp('back')"
              (touchstart)="walkButtonDown('back')"
              (touchend)="walkButtonUp('back')"
            >
              ↓
            </button>
            <button
              class="walk-btn right"
              (mousedown)="walkButtonDown('right')"
              (mouseup)="walkButtonUp('right')"
              (mouseleave)="walkButtonUp('right')"
              (touchstart)="walkButtonDown('right')"
              (touchend)="walkButtonUp('right')"
            >
              →
            </button>
          </div>
        </div>

        <div class="turn-pad">
          <button
            class="walk-btn turn-left"
            (mousedown)="walkButtonDown('turnLeft')"
            (mouseup)="walkButtonUp('turnLeft')"
            (mouseleave)="walkButtonUp('turnLeft')"
            (touchstart)="walkButtonDown('turnLeft')"
            (touchend)="walkButtonUp('turnLeft')"
          >
            ↺
          </button>
          <button
            class="walk-btn turn-right"
            (mousedown)="walkButtonDown('turnRight')"
            (mouseup)="walkButtonUp('turnRight')"
            (mouseleave)="walkButtonUp('turnRight')"
            (touchstart)="walkButtonDown('turnRight')"
            (touchend)="walkButtonUp('turnRight')"
          >
            ↻
          </button>
        </div>
      </div>


      <!-- Sensör tooltip -->
      <div
        *ngIf="hoveredSensor"
        class="sensor-tooltip"
        [ngStyle]="{
          left: hoveredScreenPos.x + 'px',
          top: hoveredScreenPos.y + 'px'
        }"
      >
        <div class="st-header">
          <span
            class="st-dot"
            [style.background-color]="hoveredSensor.active ? '#48bb78' : '#e53e3e'"
          ></span>
          <span class="st-title">{{ hoveredSensor.name }}</span>
        </div>
        <div class="st-body">
          <div class="st-val">
            <span class="val-num">{{ hoveredSensor.value | number : '1.0-1' }}</span>
            <span class="val-unit">{{ hoveredSensor.unit }}</span>
          </div>
          <div class="st-loc">
            <span>📍 {{ hoveredSensor.roomName }}</span>
          </div>
        </div>
      </div>
    </div>
    
    <!-- Render Hedefi -->
    <canvas #rendererCanvas class="webgl-canvas"></canvas>
  `,
  styles: [
    `
      :host {
        display: block;
        width: 100%;
        height: 100%;
        position: relative;
        overflow: hidden;
      }
      .scene-root {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        z-index: 10;
      }
      .webgl-canvas {
        display: block;
        width: 100%;
        height: 100%;
        outline: none;
      }

      /* ROOM LABEL & HINT */
      .room-label {
        position: absolute;
        top: 20px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(0, 0, 0, 0.6);
        color: #fff;
        padding: 8px 24px;
        border-radius: 20px;
        font-family: 'Outfit', sans-serif;
        font-weight: 600;
        font-size: 1.1rem;
        backdrop-filter: blur(4px);
        animation: fadeIn 0.5s ease;
      }
      .controls-hint {
        position: absolute;
        bottom: 20px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(255, 255, 255, 0.9);
        color: #333;
        padding: 6px 16px;
        border-radius: 99px;
        font-size: 0.8rem;
        font-weight: 500;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
        pointer-events: auto;
      }

      /* TOOLTIP */      .sensor-tooltip {
        position: absolute;
        transform: translate(-50%, -120%);
        background: rgba(255, 255, 255, 0.95);
        backdrop-filter: blur(10px);
        border: 1px solid rgba(0, 0, 0, 0.1);
        border-radius: 12px;
        padding: 12px;
        min-width: 140px;
        box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.2);
        pointer-events: none;
        z-index: 20;
        animation: popIn 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275);
      }
      .st-header {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 8px;
        border-bottom: 1px solid rgba(0, 0, 0, 0.05);
        padding-bottom: 8px;
      }
      .st-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
      }
      .st-title {
        font-weight: 700;
        color: #2d3748;
        font-size: 0.9rem;
      }
      .st-val {
        display: flex;
        align-items: baseline;
        gap: 4px;
      }
      .val-num {
        font-size: 1.4rem;
        font-weight: 800;
        color: #2b6cb0;
        line-height: 1;
      }
      .val-unit {
        font-size: 0.8rem;
        color: #718096;
        font-weight: 600;
      }
      .st-loc {
        margin-top: 4px;
        font-size: 0.75rem;
        color: #a0aec0;
      }

      @keyframes popIn {
        from {
          opacity: 0;
          transform: translate(-50%, -100%) scale(0.9);
        }
        to {
          opacity: 1;
          transform: translate(-50%, -120%) scale(1);
        }
      }
      @keyframes fadeIn {
        from {
          opacity: 0;
          transform: translateY(-10px) translateX(-50%);
        }
        to {
          opacity: 1;
          transform: translateY(0) translateX(-50%);
        }      }
    `,
  ],
})
export class SmartHomeSceneComponent
  implements OnInit, AfterViewInit, OnDestroy, OnChanges {
  @ViewChild('rendererCanvas', { static: true })
  rendererCanvas!: ElementRef<HTMLCanvasElement>;

  @Input() initialViewMode: ViewMode = 'exterior';
  @Input() exteriorModelUrl = '';
  @Input() interiorModelUrl = '';

  viewMode: ViewMode = 'exterior';
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private animationId!: number;

  // Scene Objects
  private exteriorGroup = new THREE.Group();
  private interiorGroup = new THREE.Group();
  private exteriorModel: THREE.Object3D | null = null;
  private modernApartmentModel: THREE.Object3D | null = null;
  private sensorObjects = new Map<number, THREE.Object3D>();

  // State
  private sensorsSnapshot: SensorInstance[] = [];
  private subs = new Subscription();

  // Navigation
  private orbitTarget = new THREE.Vector3(0, 0, 0);

  // Walk controls
  private keys = { w: false, a: false, s: false, d: false };
  private walkButtonState = {
    forward: false,
    back: false,
    left: false,
    right: false,
    turnLeft: false,
    turnRight: false
  };
  private walkYaw = 0;
  private walkPitch = 0;
  currentRoomLabel: string | null = null;

  // Double click navigation
  private targetPosition: THREE.Vector3 | null = null;

  // Mouse helper
  private mouse = new THREE.Vector2();

  // --- INTERACTION PROPERTIES (Ported) ---
  private meshes: THREE.Mesh[] = [];
  private openStates = new Map<string, boolean>();
  private initialRotations = new Map<string, THREE.Euler>();
  private initialPositions = new Map<string, THREE.Vector3>();
  private initialScales = new Map<string, THREE.Vector3>();
  private lights: THREE.Light[] = [];
  private curtainToLightMap = new Map<string, THREE.Light[]>();

  rooms: Room[] = [
    {
      name: 'KITCHEN',
      bounds: { minX: -5, maxX: 3, minZ: -3, maxZ: 3 }, center: { x: -1, z: 0 },
    },
    {
      name: 'DINING AREA',
      bounds: { minX: 3, maxX: 8, minZ: -3, maxZ: 3 },
      center: { x: 5, z: 0 },
    },
    {
      name: 'PARENT BEDROOM',
      bounds: { minX: -6, maxX: 4, minZ: 4, maxZ: 12 },
      center: { x: -1, z: 8 },
    },
    {
      name: 'BATHROOM',
      bounds: { minX: 4, maxX: 8, minZ: 3, maxZ: 8 },
      center: { x: 6, z: 5.5 },
    },
    {
      name: 'CORRIDOR',
      bounds: { minX: -2, maxX: 2, minZ: 2, maxZ: 6 },
      center: { x: 0, z: 4 },
    },
    {
      name: 'BALCONY',
      bounds: { minX: -8, maxX: -6, minZ: -3, maxZ: 5 },
      center: { x: -7, z: 1 },
    },
  ];

  hoveredSensor: SensorInstance | null = null;
  hoveredScreenPos = { x: 0, y: 0 };

  // Sensor icon textures
  private sensorTextures: Record<string, THREE.Texture> = {};
  private readonly sensorColorRegistry: Record<string, number> = {
    TEMP: 0xff6b35,
    LIGHT: 0xfff176,
    MOTION: 0x4caf50,
    WATER_LEAK: 0x29b6f6,
    LEAK: 0x29b6f6,
    SMOKE: 0xf44336,
    CO2: 0xf44336,
    SMOKE_CO2: 0xf44336,
    CURTAIN: 0x9c27b0,
    DEFAULT: 0x00e5ff,
  };

  private readonly sensorObjectRegistry: Record<
    string,
    (color: number, texture?: THREE.Texture) => THREE.Object3D
  > = {
      TEMP: (color, texture) => {
        const group = new THREE.Group();
        const geometry = new THREE.BoxGeometry(0.4, 0.4, 0.1);
        const material = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: texture || null, // Texture if available
          transparent: true,
          roughness: 0.4,
          metalness: 0.2
        });
        if (!texture) {
          material.color.setHex(color);
          material.emissive.setHex(color);
          material.emissiveIntensity = 0.2;
        }
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.y = 0.2; // Lift slightly
        group.add(mesh);
        return group;
      },
      LIGHT: (color, texture) => {
        const group = new THREE.Group();
        const geometry = new THREE.BoxGeometry(0.4, 0.4, 0.1);
        const material = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: texture || null,
          transparent: true,
        });
        if (!texture) material.color.setHex(color);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.y = 0.2;
        group.add(mesh);
        return group;
      },
      MOTION: (color, texture) => {
        const group = new THREE.Group();
        const geometry = new THREE.BoxGeometry(0.4, 0.4, 0.1);
        const material = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: texture || null,
          transparent: true
        });
        if (!texture) material.color.setHex(color);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.y = 0.2;
        group.add(mesh);
        return group;
      },
      WATER_LEAK: (color, texture) => {
        const group = new THREE.Group();
        const geometry = new THREE.BoxGeometry(0.4, 0.4, 0.1);
        const material = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: texture || null,
          transparent: true
        });
        if (!texture) material.color.setHex(color);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.y = 0.2;
        group.add(mesh);
        return group;
      },
      SMOKE_CO2: (color, texture) => {
        const group = new THREE.Group();
        const geometry = new THREE.BoxGeometry(0.4, 0.4, 0.1);
        const material = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: texture || null,
          transparent: true
        });
        if (!texture) material.color.setHex(color);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.y = 0.2;
        group.add(mesh);
        return group;
      },
      CURTAIN: (color, texture) => {
        const group = new THREE.Group();
        const geometry = new THREE.BoxGeometry(0.4, 0.4, 0.1);
        const material = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: texture || null,
          transparent: true
        });
        if (!texture) material.color.setHex(color);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.y = 0.2;
        group.add(mesh);
        return group;
      },
      DEFAULT: (color, texture) => {
        const geometry = new THREE.BoxGeometry(0.4, 0.4, 0.1);
        const material = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: texture || null,
          transparent: true
        });
        if (!texture) material.color.setHex(color);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.y = 0.2;
        return mesh;
      },
    };
  constructor(private sensorState: SensorStateService) {
    // Alias common sensor types
    this.sensorObjectRegistry['LEAK'] = this.sensorObjectRegistry['WATER_LEAK'];
    this.sensorObjectRegistry['SMOKE'] = this.sensorObjectRegistry['SMOKE_CO2'];
    this.sensorObjectRegistry['CO2'] = this.sensorObjectRegistry['SMOKE_CO2'];
  }

  // ✅ Input URL değişirse modelleri yeniden yükle
  ngOnChanges(changes: SimpleChanges): void {
    if (!this.scene) return; // three daha init olmadıysa bekle

    if (changes['exteriorModelUrl'] || changes['interiorModelUrl']) {
      this.loadModels();
    }
  }

  // ------------- LIFECYCLE -------------

  ngOnInit(): void {
    this.subs.add(
      this.sensorState.highlightedSensorId$.subscribe((id) => {
        this.sensorObjects.forEach((obj, sensorId) => {
          const highlight = sensorId === id;
          obj.traverse((child: any) => {
            if (child instanceof THREE.Mesh) {
              const mat = child.material as THREE.MeshStandardMaterial;
              mat.emissiveIntensity = highlight ? 0.8 : 0.3;
            }
          });
        });
      })
    );

    this.subs.add(
      this.sensorState.sensors$.subscribe((sensors) => {
        this.sensorsSnapshot = sensors;
        sensors.forEach((s) => {
          if (!this.sensorObjects.has(s.id) && this.scene) {
            this.addSensorObject(s);
          }
        });
      })
    );
  }

  ngAfterViewInit(): void {
    this.loadSensorTextures();
    this.initThree();
    this.loadModels();
    this.animate();

    // Set initial view based on input
    setTimeout(() => {
      if (this.initialViewMode === 'interiorTop') {
        this.switchToInteriorTop();
      } else if (this.initialViewMode === 'interiorWalk') {
        this.goInsideFromTop();
      } else {
        this.switchToExterior();
      }
    }, 500);
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.animationId);
    this.subs.unsubscribe();
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this.onResize);
      window.removeEventListener('keydown', this.onKeyDown);
      window.removeEventListener('keyup', this.onKeyUp);
      window.removeEventListener('click', this.onClick);
      window.removeEventListener('dblclick', this.onDoubleClick);
    }
  }

  // ------------- 3D MODEL LOADING -------------

  private loadSensorTextures(): void {
    const textureLoader = new THREE.TextureLoader();
    const sensorIconMap = {
      TEMP: 'Thermometer.png',
      LIGHT: 'Light.png',
      MOTION: 'Motion Sensor.png',
      LEAK: 'Water Leak Sensor.png',
      WATER_LEAK: 'Water Leak Sensor.png',
      SMOKE: 'Global Warming.png',
      CO2: 'Global Warming.png',
      SMOKE_CO2: 'Global Warming.png',
      CURTAIN: 'blinds.png'
    };

    Object.keys(sensorIconMap).forEach((key) => {
      const filename = sensorIconMap[key as keyof typeof sensorIconMap];
      textureLoader.load(
        `assets/models/${filename}`,
        (texture) => {
          this.sensorTextures[key] = texture;
        },
        undefined,
        (err) => console.warn(`Failed to load sensor texture: ${filename}`, err)
      );
    });
  }

  private loadModels(): void {
    const loader = new GLTFLoader();

    // Configure DRACOLoader for compressed models
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
    loader.setDRACOLoader(dracoLoader);

    // Load exterior model only if URL is provided
    if (this.exteriorModelUrl && this.exteriorModelUrl.trim()) {
      console.log(`🏠 Starting to load exterior model: ${this.exteriorModelUrl}`);

      loader.load(
        this.exteriorModelUrl,
        (gltf) => {
          console.log('✅ Exterior model loaded successfully!');
          if (this.exteriorModel) {
            this.exteriorGroup.remove(this.exteriorModel);
          }
          this.exteriorModel = gltf.scene;
          this.exteriorModel.scale.set(1, 1, 1);
          this.exteriorModel.position.set(0, 0, 0);
          this.exteriorGroup.add(this.exteriorModel);
        },
        (progressEvent) => {
          if (progressEvent.lengthComputable) {
            const percentComplete = (progressEvent.loaded / progressEvent.total) * 100;
            const loadedMB = (progressEvent.loaded / 1024 / 1024).toFixed(2);
            const totalMB = (progressEvent.total / 1024 / 1024).toFixed(2);
            console.log(`📥 Loading exterior model: ${percentComplete.toFixed(1)}% (${loadedMB}MB / ${totalMB}MB)`);
          } else {
            const loadedMB = (progressEvent.loaded / 1024 / 1024).toFixed(2);
            console.log(`📥 Loading exterior model: ${loadedMB}MB downloaded...`);
          }
        },
        (err) => {
          console.error('❌ Error loading exterior model:', err);
          this.createFallbackExterior();
        }
      );
    } else {
      this.createFallbackExterior();
    }

    // Load interior model only if URL is provided
    if (this.interiorModelUrl && this.interiorModelUrl.trim()) {
      console.log(`🏢 Starting to load interior model: ${this.interiorModelUrl}`);

      loader.load(
        this.interiorModelUrl,
        (gltf) => {
          console.log('✅ Interior model loaded successfully!');
          if (this.modernApartmentModel) {
            this.interiorGroup.remove(this.modernApartmentModel);
          }
          this.modernApartmentModel = gltf.scene;
          this.modernApartmentModel.scale.set(1, 1, 1);
          this.modernApartmentModel.position.set(0, 0, 0);

          this.processInteriorModel();
          this.interiorGroup.add(this.modernApartmentModel);
        },
        (progressEvent) => {
          if (progressEvent.lengthComputable) {
            const percentComplete = (progressEvent.loaded / progressEvent.total) * 100;
            const loadedMB = (progressEvent.loaded / 1024 / 1024).toFixed(2);
            const totalMB = (progressEvent.total / 1024 / 1024).toFixed(2);
            console.log(`📥 Loading interior model: ${percentComplete.toFixed(1)}% (${loadedMB}MB / ${totalMB}MB)`);
          } else {
            const loadedMB = (progressEvent.loaded / 1024 / 1024).toFixed(2);
            console.log(`📥 Loading interior model: ${loadedMB}MB downloaded...`);
          }
        },
        (err) => {
          console.error('❌ Error loading interior model:', err);
          this.createFallbackInterior();
        }
      );
    } else {
      this.createFallbackInterior();
    }
  }

  private createFallbackExterior(): void {
    // Simple house shape
    const houseGroup = new THREE.Group();

    // House base
    const houseGeometry = new THREE.BoxGeometry(8, 6, 8);
    const houseMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const house = new THREE.Mesh(houseGeometry, houseMaterial);
    house.position.y = 3;
    houseGroup.add(house);

    // Roof
    const roofGeometry = new THREE.ConeGeometry(6, 3, 4);
    const roofMaterial = new THREE.MeshStandardMaterial({ color: 0x8b4513 });
    const roof = new THREE.Mesh(roofGeometry, roofMaterial);
    roof.position.y = 7.5;
    roof.rotation.y = Math.PI / 4;
    houseGroup.add(roof);

    // Door
    const doorGeometry = new THREE.BoxGeometry(1.5, 3, 0.2);
    const doorMaterial = new THREE.MeshStandardMaterial({ color: 0x654321 });
    const door = new THREE.Mesh(doorGeometry, doorMaterial);
    door.position.set(0, 1.5, 4.1);
    houseGroup.add(door);

    this.exteriorModel = houseGroup;
    this.exteriorGroup.add(this.exteriorModel);
  }

  private createFallbackInterior(): void {
    // Simple room layout
    const interiorGroup = new THREE.Group();

    // Floor
    const floorGeometry = new THREE.PlaneGeometry(16, 16);
    const floorMaterial = new THREE.MeshStandardMaterial({ color: 0xf5f5dc });
    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    interiorGroup.add(floor);

    // Walls
    const wallHeight = 3;
    const wallThickness = 0.2;
    const wallMaterial = new THREE.MeshStandardMaterial({ color: 0xe6e6fa });

    // North wall
    const northWall = new THREE.Mesh(
      new THREE.BoxGeometry(16, wallHeight, wallThickness),
      wallMaterial
    );
    northWall.position.set(0, wallHeight / 2, -8);
    interiorGroup.add(northWall);

    // South wall
    const southWall = new THREE.Mesh(
      new THREE.BoxGeometry(16, wallHeight, wallThickness),
      wallMaterial
    );
    southWall.position.set(0, wallHeight / 2, 8);
    interiorGroup.add(southWall);

    // East wall
    const eastWall = new THREE.Mesh(
      new THREE.BoxGeometry(wallThickness, wallHeight, 16),
      wallMaterial
    );
    eastWall.position.set(8, wallHeight / 2, 0);
    interiorGroup.add(eastWall);

    // West wall
    const westWall = new THREE.Mesh(
      new THREE.BoxGeometry(wallThickness, wallHeight, 16),
      wallMaterial
    );
    westWall.position.set(-8, wallHeight / 2, 0);
    interiorGroup.add(westWall);

    this.modernApartmentModel = interiorGroup;
    this.interiorGroup.add(this.modernApartmentModel);

    // Initialize empty arrays for fallback
    this.meshes = [];
    this.lights = [];
  }

  private processInteriorModel(): void {
    if (!this.modernApartmentModel) return;

    // --- PROCESSING INTERACTABLES (Ported) ---
    this.meshes = [];
    this.lights = [];

    this.modernApartmentModel.traverse((child: any) => {
      // Lights
      if (child.isLight) {
        this.lights.push(child);
        child.userData['isLight'] = true;
      }

      // Light Containers
      if (child.isObject3D && !child.isMesh && child.name.toLowerCase().endsWith('_light')) {
        let hasLightChild = false;
        child.traverse((c: any) => { if (c.isLight) hasLightChild = true; });
        if (hasLightChild) {
          child.userData['type'] = 'light';
          child.userData['isInteractable'] = true;
          if (child.name.toLowerCase().includes('window')) child.userData['lightType'] = 'natural';
          else child.userData['lightType'] = 'bulb';
          this.meshes.push(child as any);
        }
      }

      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        const nameLower = mesh.name.toLowerCase();

        // Hide helper objects
        if (nameLower.includes('ctrl') || nameLower.includes('cutter') || nameLower.includes('hole')) {
          mesh.visible = false;
          return;
        }

        this.meshes.push(mesh);
        this.initialRotations.set(mesh.name, mesh.rotation.clone());
        this.initialPositions.set(mesh.name, mesh.position.clone());
        this.initialScales.set(mesh.name, mesh.scale.clone());

        let isInteractable = false;
        if ((nameLower === 'door' || /^door\d+$/.test(nameLower)) && !nameLower.includes('frame')) {
          mesh.userData['type'] = 'door';
          isInteractable = true;
        } else if (/^window[lr]\d*$/.test(nameLower)) {
          mesh.userData['type'] = 'window';
          isInteractable = true;
        } else if (nameLower.endsWith('_panel')) {
          mesh.userData['type'] = 'curtain';
          isInteractable = true;
        } else {
          mesh.userData['type'] = 'static';
        }

        // Materials (Glass)
        if (mesh.material) {
          const mat = mesh.material as THREE.MeshStandardMaterial;
          mat.side = THREE.DoubleSide;
          const isGlass = nameLower.includes('window') || nameLower.includes('cam') || mat.name.toLowerCase().includes('glass');
          if (isGlass) {
            mesh.material = new THREE.MeshStandardMaterial({
              color: 0xaaddff, metalness: 0.1, roughness: 0.05,
              transparent: true, opacity: 0.15, side: THREE.DoubleSide, depthWrite: false
            });
          } else {
            mat.transparent = false;
            mat.opacity = 1.0;
          }
        }
        mesh.userData['isInteractable'] = isInteractable;
      }
    });

    // Link curtains
    this.meshes.forEach(m => {
      if (m.userData['type'] === 'curtain') this.linkCurtainToLights(m);
    });

    // Center model
    const box = new THREE.Box3().setFromObject(this.modernApartmentModel);
    const center = box.getCenter(new THREE.Vector3());
    this.modernApartmentModel.position.sub(center);
  }

  private buildExterior(): void {
    // Simple ground plane
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.MeshBasicMaterial({
        color: 0x90ee90,
        transparent: true,
        opacity: 0.3,
        side: THREE.DoubleSide,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -2, 0);
    this.exteriorGroup.add(floor);

    const grid = new THREE.GridHelper(60, 40, 0x32cd32, 0x228b22);
    grid.position.set(0, -1.99, 0);
    this.exteriorGroup.add(grid);

    this.orbitTarget.set(0, 3, 0);
  }

  // ------------- İÇ PLAN + MOBİLYA -------------

  private buildInterior(): void {
    const groundPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshBasicMaterial({
        color: 0xf0f8ff,
        transparent: true,
        opacity: 0.3,
        side: THREE.DoubleSide,
      })
    );
    groundPlane.rotation.x = -Math.PI / 2;
    groundPlane.position.set(0, -0.5, 0);
    this.interiorGroup.add(groundPlane);

    const grid = new THREE.GridHelper(40, 40, 0x87ceeb, 0x4682b4);
    grid.position.set(0, -0.49, 0);
    this.interiorGroup.add(grid);
  }

  // ------------- ANİMASYON -------------

  private animate = () => {
    this.animationId = requestAnimationFrame(this.animate);

    if (this.viewMode === 'exterior') {
      const t = 0.00045 * performance.now();
      const radius = 30;
      this.camera.position.x = Math.cos(t) * radius;
      this.camera.position.z = Math.sin(t) * radius;
      this.camera.position.y = 18 + Math.sin(t * 0.7) * 1.5;
      this.camera.lookAt(this.orbitTarget);
    } else if (this.viewMode === 'interiorTop') {
      this.camera.lookAt(0, 0, 0);
    } else if (this.viewMode === 'interiorWalk') {
      this.updateWalkMovement();
      this.currentRoomLabel = this.getCurrentRoom();

      // Interpolate to target position (Simple smooth move)
      if (this.targetPosition) {
        const speed = 0.08;
        this.camera.position.lerp(this.targetPosition, speed);

        if (this.camera.position.distanceTo(this.targetPosition) < 0.1) {
          this.targetPosition = null;
        }
      }
    }

    this.renderer.render(this.scene, this.camera);
  };

  private updateWalkMovement(): void {
    const { w: forward, a: left, s: back, d: right } = this.keys;
    const { forward: btnForward, back: btnBack, left: btnLeft, right: btnRight, turnLeft, turnRight } = this.walkButtonState;

    let moveX = 0;
    let moveZ = 0;

    if (forward || btnForward) moveZ -= 1;
    if (back || btnBack) moveZ += 1;
    if (left || btnLeft) moveX -= 1;
    if (right || btnRight) moveX += 1;

    if (turnLeft) this.walkYaw += 0.03;
    if (turnRight) this.walkYaw -= 0.03;

    if (moveX !== 0 || moveZ !== 0) {
      const len = Math.hypot(moveX, moveZ) || 1;
      moveX /= len;
      moveZ /= len;

      const sin = Math.sin(this.walkYaw);
      const cos = Math.cos(this.walkYaw);

      const dirX = moveX * cos + moveZ * sin;
      const dirZ = -moveX * sin + moveZ * cos;

      // Cancel target movement if user moves manually
      this.targetPosition = null;

      const speed = 0.15;
      const newPos = this.camera.position.clone();
      newPos.x += dirX * speed;
      newPos.z += dirZ * speed;

      if (this.isValidWalkPosition(newPos)) {
        this.camera.position.copy(newPos);
      }
    }

    this.applyWalkCameraRotation();
  }

  private applyWalkCameraRotation(): void {
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.walkYaw;
    this.camera.rotation.x = this.walkPitch;
    this.camera.rotation.z = 0;
  }

  private isValidWalkPosition(pos: THREE.Vector3): boolean {
    return (
      pos.x > -10 && pos.x < 10 && pos.z > -6 && pos.z < 15 && pos.y > -0.4
    );
  }

  private getCurrentRoom(): string | null {
    const pos = this.camera.position;
    for (const room of this.rooms) {
      if (
        pos.x >= room.bounds.minX &&
        pos.x <= room.bounds.maxX &&
        pos.z >= room.bounds.minZ &&
        pos.z <= room.bounds.maxZ
      ) {
        return room.name;
      }
    }
    return null;
  }

  // ------------- EVENTLER -------------

  private onResize = () => {
    const canvas = this.rendererCanvas.nativeElement;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private onKeyDown = (event: KeyboardEvent) => {
    switch (event.code) {
      case 'KeyW':
        this.keys.w = true;
        break;
      case 'KeyA':
        this.keys.a = true;
        break;
      case 'KeyS':
        this.keys.s = true;
        break;
      case 'KeyD':
        this.keys.d = true;
        break;
      case 'KeyV':
        if (this.viewMode === 'interiorWalk') {
          this.switchToInteriorTop();
        } else if (this.viewMode === 'interiorTop') {
          this.switchToExterior();
        } else if (this.viewMode === 'exterior') {
          this.switchToInteriorTop();
        }
        break;
    }
  };

  private onKeyUp = (event: KeyboardEvent) => {
    switch (event.code) {
      case 'KeyW':
        this.keys.w = false;
        break;
      case 'KeyA':
        this.keys.a = false;
        break;
      case 'KeyS':
        this.keys.s = false;
        break;
      case 'KeyD':
        this.keys.d = false;
        break;
      case 'ArrowLeft':
        this.walkButtonState.turnLeft = false;
        break;
      case 'ArrowRight':
        this.walkButtonState.turnRight = false;
        break;
    }
  };

  private onMouseMove = (event: MouseEvent) => {
    const canvas = this.rendererCanvas.nativeElement;

    // İçeride yürürken: mouse basılı iken bakışı döndür
    if (this.viewMode === 'interiorWalk' && event.buttons === 1) {
      const sensitivity = 0.003;
      this.walkYaw -= event.movementX * sensitivity;
      this.walkPitch -= event.movementY * sensitivity;
      const maxPitch = Math.PI / 3;
      this.walkPitch = Math.max(-maxPitch, Math.min(maxPitch, this.walkPitch));
      this.applyWalkCameraRotation();
    }

    // Hover için raycast
    if (this.viewMode === 'interiorWalk' || this.viewMode === 'interiorTop') {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      this.checkSensorHover();
    }
  };

  private onWheel = (event: WheelEvent) => {
    if (this.viewMode === 'exterior') {
      const distance = this.camera.position.distanceTo(this.orbitTarget);
      const newDistance = Math.max(
        12,
        Math.min(40, distance + event.deltaY * 0.02)
      );
      const direction = this.camera.position
        .clone()
        .sub(this.orbitTarget)
        .normalize();
      this.camera.position
        .copy(this.orbitTarget)
        .add(direction.multiplyScalar(newDistance));
    } else if (this.viewMode === 'interiorTop') {
      let y = this.camera.position.y + event.deltaY * 0.02;
      y = Math.max(8, Math.min(30, y));
      this.camera.position.set(0, y, 0.001);
      this.camera.lookAt(0, 0, 0);
    }
  };

  private onClick = (event: MouseEvent) => {
    const canvas = this.rendererCanvas.nativeElement;
    if (event.target !== canvas) return;

    const rect = canvas.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    // Only handle sensor placement in interior views
    if (this.viewMode === 'interiorTop' || this.viewMode === 'interiorWalk') {
      const placementType = this.sensorState.getPlacementTypeSnapshot();
      if (placementType) {
        this.placeSensorAtClick(event);
        this.sensorState.setPlacementType(null);
      } else {
        // Check 3D interactions
        this.checkModelInteraction(event);
      }
    }
  };

  private onDoubleClick = (event: MouseEvent) => {
    if (this.viewMode !== 'interiorWalk') return;

    const canvas = this.rendererCanvas.nativeElement;
    const rect = canvas.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    // Raycast to floor
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(this.mouse, this.camera);

    const intersects = raycaster.intersectObjects(this.interiorGroup.children, true);

    // Find first floor-like object (roughly normal pointing up)
    for (const hit of intersects) {
      // Assuming standard floor planes are horizontal
      // If no normals, just taking first mesh is usually OK for floor click
      if (hit.object instanceof THREE.Mesh) {
        const pt = hit.point.clone();
        // Keep current eye level or set to standard eye level?
        // Usually walk mode is fixed eye level (e.g. y=1.5).
        // Current camera.y is likely 1.5.
        pt.y = this.camera.position.y;
        this.targetPosition = pt;
        break;
      }
    }
  };

  public switchToExterior(): void {
    this.viewMode = 'exterior';
    this.exteriorGroup.visible = true;
    this.interiorGroup.visible = false;
    this.camera.position.set(24, 20, 24);
    this.camera.lookAt(this.orbitTarget);
  }

  public switchToInteriorTop(): void {
    this.viewMode = 'interiorTop';
    this.exteriorGroup.visible = false;
    this.interiorGroup.visible = true;

    if (this.modernApartmentModel) {
      this.modernApartmentModel.visible = true;
      if (!this.interiorGroup.children.includes(this.modernApartmentModel)) {
        this.interiorGroup.add(this.modernApartmentModel);
      }
    }

    this.camera.position.set(0, 20, 0);
    this.camera.lookAt(0, 0, 0);
  }

  public goInsideFromTop(): void {
    this.viewMode = 'interiorWalk';
    this.exteriorGroup.visible = false;
    this.interiorGroup.visible = true;

    if (this.modernApartmentModel) {
      this.modernApartmentModel.visible = true;
      if (!this.interiorGroup.children.includes(this.modernApartmentModel)) {
        this.interiorGroup.add(this.modernApartmentModel);
      }
    }

    this.camera.position.set(5, 1.5, 5);
    this.walkYaw = Math.PI;
    this.walkPitch = 0;
    this.applyWalkCameraRotation();
  }

  // Walk button handlers
  walkButtonDown(dir: WalkButtonDirection): void {
    this.walkButtonState[dir] = true;
  }

  walkButtonUp(dir: WalkButtonDirection): void {
    this.walkButtonState[dir] = false;
  }

  // Initialize Three.js
  private initThree(): void {
    const canvas = this.rendererCanvas.nativeElement;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    this.renderer.shadowMap.enabled = true;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87ceeb);

    this.camera = new THREE.PerspectiveCamera(
      60,
      canvas.clientWidth / canvas.clientHeight,
      0.1,
      1000
    );
    this.camera.position.set(24, 20, 24);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    this.scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(10, 20, 10);
    dirLight.castShadow = true;
    this.scene.add(dirLight);

    this.scene.add(this.exteriorGroup);
    this.scene.add(this.interiorGroup);

    this.buildExterior();
    this.buildInterior();

    this.exteriorGroup.visible = true;
    this.interiorGroup.visible = false;

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', this.onResize);
      window.addEventListener('keydown', this.onKeyDown);
      window.addEventListener('keyup', this.onKeyUp);
      window.addEventListener('mousemove', this.onMouseMove);
      window.addEventListener('wheel', this.onWheel);
      window.addEventListener('click', this.onClick);
      window.addEventListener('dblclick', this.onDoubleClick);
    }
  }

  // ------------- SENSÖR YERLEŞİM (3D) -------------

  private placeSensorAtClick(event: MouseEvent): void {
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(this.mouse, this.camera);

    const intersects = raycaster.intersectObjects(this.interiorGroup.children,
      true
    );

    if (intersects.length > 0) {
      const hit = intersects[0];
      const point = hit.point;

      // Hangi odada?
      const room = this.getCurrentRoom();
      if (!room) {
        alert('Oda algılanamadı, lütfen geçerli bir zemine tıklayın.');
        return;
      }

      const sensor = this.sensorState.placeSensor(
        this.sensorState.getPlacementTypeSnapshot()!,
        { x: point.x, y: 0.2, z: point.z },
        room
      );

      if (!sensor) {
        // Duplicate detected
        alert('Bu odada bu sensörden zaten var!');
        return;
      }

      this.addSensorObject(sensor);
    }
  }

  private addSensorObject(s: SensorInstance): void {
    const factory =
      this.sensorObjectRegistry[s.type] || this.sensorObjectRegistry['DEFAULT'];
    const color = this.sensorColorRegistry[s.type] || 0xffffff;
    const texture = this.sensorTextures[s.type];

    const obj = factory(color, texture);
    obj.position.set(s.position.x, s.position.y || 0.2, s.position.z);

    // userData'ya ID ekle
    obj.userData = { isSensor: true, id: s.id };
    // traverse
    obj.traverse((child) => {
      child.userData = { isSensor: true, id: s.id };
    });

    this.interiorGroup.add(obj);
    this.sensorObjects.set(s.id, obj);
  }

  // ------------- 3D INTERACTION LOGIC (Ported) -------------

  private linkCurtainToLights(curtain: THREE.Mesh) {
    const curtainPos = new THREE.Vector3();
    curtain.getWorldPosition(curtainPos);

    const nearbyLights: THREE.Light[] = [];
    this.lights.forEach((light) => {
      const lightPos = new THREE.Vector3();
      light.getWorldPosition(lightPos);
      const distance = curtainPos.distanceTo(lightPos);
      if (distance < 3) {
        nearbyLights.push(light);
      }
    });

    if (nearbyLights.length > 0) {
      this.curtainToLightMap.set(curtain.name, nearbyLights);
    }
  }

  public toggleMesh(mesh: THREE.Mesh) {
    const name = mesh.name;
    const isOpen = this.openStates.get(name) || false;
    const newState = !isOpen;
    this.openStates.set(name, newState);
    const type = mesh.userData['type'];

    if (type === 'curtain') {
      const initialScale = this.initialScales.get(name) || mesh.scale.clone();

      // Fix: If scale map was missing, store it now
      if (!this.initialScales.has(name)) this.initialScales.set(name, initialScale);

      mesh.scale.z = newState ? initialScale.z * 1.0 : initialScale.z * 0.25;

      // Toggle linked lights
      const linkedLights = this.curtainToLightMap.get(name);
      if (linkedLights) {
        linkedLights.forEach((light) => {
          const lightContainer = this.meshes.find(
            (m) => m.name === light.parent?.name
          );
          if (lightContainer) {
            const lightManualState = this.openStates.get(lightContainer.name);
            if (lightManualState === undefined) {
              light.visible = !newState;
            }
          }
        });
      }
    } else if (type === 'window') {
      const initialPos = this.initialPositions.get(name);
      if (initialPos) {
        const slideDistance = 1.0;
        mesh.position.x = newState
          ? initialPos.x - slideDistance
          : initialPos.x;
      }
    } else if (type === 'light') {
      mesh.visible = newState;
      mesh.traverse((child: any) => {
        if (child.isMesh || child.isLight) {
          child.visible = newState;
        }
      });
    } else {
      // Doors
      const initialRot = this.initialRotations.get(name);
      if (initialRot) {
        mesh.rotation.y = newState ? initialRot.y + Math.PI / 2 : initialRot.y;
      }
    }
  }

  private checkModelInteraction(event: MouseEvent): boolean {
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(this.mouse, this.camera);
    // Raycast against all interactable meshes
    const intersects = raycaster.intersectObjects(this.meshes);

    if (intersects.length > 0) {
      const selected = intersects[0].object as THREE.Mesh;
      if (selected.userData['isInteractable']) {
        this.toggleMesh(selected);
        return true; // Interaction handled
      }
    }
    return false;
  }

  private checkSensorHover(): void {
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(this.mouse, this.camera);

    const intersects = raycaster.intersectObjects(
      this.interiorGroup.children,
      true
    );

    let foundId: number | null = null;

    for (const hit of intersects) {
      // Sensör mü?
      const id = hit.object.userData['id'];
      if (id) {
        foundId = id;
        // Ekran koordinatı
        const vec = hit.point.clone().project(this.camera);
        const canvas = this.rendererCanvas.nativeElement;
        const x = (vec.x * 0.5 + 0.5) * canvas.clientWidth;
        const y = (-(vec.y * 0.5) + 0.5) * canvas.clientHeight;
        this.hoveredScreenPos = { x, y };
        break;
      }
    }

    if (foundId) {
      this.hoveredSensor =
        this.sensorsSnapshot.find((s) => s.id === foundId) || null;
      document.body.style.cursor = 'pointer';
    } else {
      this.hoveredSensor = null;
      document.body.style.cursor = 'default';
    }
  }
}

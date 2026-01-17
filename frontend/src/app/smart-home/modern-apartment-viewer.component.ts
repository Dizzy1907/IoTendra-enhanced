import { Component, ElementRef, OnInit, AfterViewInit, ViewChild, OnDestroy, Output, EventEmitter, Input, OnChanges, SimpleChanges } from '@angular/core';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CommonModule } from '@angular/common';

@Component({
    selector: 'app-modern-apartment-viewer',
    standalone: true,
    imports: [CommonModule],
    template: `
    <div class="viewer-layout">
        <div #rendererContainer class="renderer-container"></div>
        
        <aside class="interaction-console" *ngIf="meshes.length > 0">
            <div class="console-header">
                <h3>Smart Controls</h3>
                <p>Interactive Objects</p>
            </div>
            
            <div class="console-groups">
                <!-- Group by Room -->
                <div class="room-group" *ngFor="let room of getRooms()">
                    <h4 class="room-title"><i class="fas fa-door-open"></i> {{ room }}</h4>
                    
                    <div class="control-items">
                        <div class="control-item" *ngFor="let mesh of getObjectsByRoom(room)">
                            <div class="item-info">
                                <span class="item-name">{{ getObjectDisplayName(mesh.name) }}</span>
                                <span class="item-type">{{ mesh.userData['type'] }}</span>
                            </div>
                            <button [class.active]="isMeshOpen(mesh.name)" (click)="toggleMesh(mesh)">
                                {{ getButtonLabel(mesh) }}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <div class="console-footer">
                <small>Click objects in 3D or use controls</small>
            </div>
        </aside>
    </div>
    `,
    styles: [`
    :host {
      display: block;
      width: 100%;
      height: 100%;
      /* Use CSS variables from parent, with fallbacks */
      --viewer-bg: var(--scene-bg, #1e293b);
      --console-bg: var(--bg-card, rgba(30, 41, 59, 0.95));
      --console-text: var(--txt, #f1f5f9);
      --console-muted: var(--mut, #94a3b8);
      --console-border: var(--bord, rgba(148, 163, 184, 0.1));
      --console-primary: var(--pri, #38bdf8);
    }
    .viewer-layout {
      display: flex;
      width: 100%;
      height: 100%;
      background: var(--viewer-bg);
      overflow: hidden;
    }
    .renderer-container {
      flex: 1;
      height: 100%;
      min-height: 0;
      overflow: hidden;
      outline: none;
      border-radius: 0 0 0 16px; /* Match parent's bottom-left corner */
    }
    .renderer-container canvas {
      display: block;
      border-radius: inherit;
    }
    .interaction-console {
      width: 300px;
      background: var(--console-bg);
      backdrop-filter: blur(12px);
      border-left: 1px solid var(--console-border);
      color: var(--console-text);
      display: flex;
      flex-direction: column;
      padding: 20px;
      font-family: 'Inter', system-ui, -apple-system, sans-serif;
      z-index: 10;
      box-shadow: -10px 0 25px rgba(0, 0, 0, 0.15);
      border-radius: 0 0 16px 0; /* Match parent's bottom-right corner */
    }
    .console-header h3 {
      margin: 0;
      font-size: 1.25rem;
      background: linear-gradient(135deg, #60a5fa, #a855f7);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
      font-weight: 700;
    }
    .console-header p {
      margin: 4px 0 20px;
      font-size: 0.85rem;
      color: var(--console-muted);
    }
    .console-groups {
      flex: 1;
      overflow-y: auto;
      overflow-x: hidden;
      padding-right: 5px;
      max-height: 550px;
      scrollbar-width: thin;
      scrollbar-color: transparent transparent;
      transition: scrollbar-color 0.3s ease;
    }
    .console-groups:hover {
      scrollbar-color: rgba(255, 255, 255, 0.2) transparent;
    }
    .console-groups::-webkit-scrollbar {
      width: 6px;
    }
    .console-groups::-webkit-scrollbar-track {
      background: transparent;
    }
    .console-groups::-webkit-scrollbar-thumb {
      background: transparent;
      border-radius: 10px;
      transition: background 0.3s ease;
    }
    .console-groups:hover::-webkit-scrollbar-thumb {
      background: rgba(255, 255, 255, 0.2);
    }
    .console-groups::-webkit-scrollbar-thumb:hover {
      background: rgba(255, 255, 255, 0.4);
    }
    .room-group {
      margin-bottom: 24px;
    }
    .room-title {
      margin-bottom: 12px;
      font-size: 1rem;
      font-weight: 600;
      color: var(--console-primary);
      display: flex;
      align-items: center;
      gap: 8px;
      padding-bottom: 8px;
      border-bottom: 1px solid rgba(59, 130, 246, 0.2);
    }
    .control-items {
      background: rgba(128, 128, 128, 0.05);
      border-radius: 12px;
      padding: 4px;
    }
    .control-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 12px;
      border-bottom: 1px solid var(--console-border);
      transition: background 0.2s ease;
    }
    .control-item:hover {
      background: rgba(59, 130, 246, 0.08);
    }
    .control-item:last-child {
      border-bottom: none;
    }
    .item-info {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .item-name {
      font-size: 0.85rem;
      color: var(--console-text);
      font-weight: 500;
    }
    .item-type {
      font-size: 0.7rem;
      color: var(--console-muted);
      text-transform: capitalize;
    }
    .control-item button {
      background: rgba(59, 130, 246, 0.15);
      border: 1px solid rgba(59, 130, 246, 0.3);
      color: var(--console-primary);
      padding: 4px 12px;
      border-radius: 6px;
      font-size: 0.75rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
      min-width: 60px;
    }
    .control-item button:hover {
      background: rgba(59, 130, 246, 0.25);
      border-color: rgba(59, 130, 246, 0.5);
    }
    .control-item button.active {
      background: #3b82f6;
      border-color: #3b82f6;
      color: white;
      box-shadow: 0 0 10px rgba(59, 130, 246, 0.5);
    }
    .console-footer {
      margin-top: 20px;
      text-align: center;
      color: var(--console-muted);
    }
    `]
})
export class ModernApartmentViewerComponent implements AfterViewInit, OnDestroy, OnChanges {
    @ViewChild('rendererContainer') rendererContainer!: ElementRef;
    @Input() devices: any[] = [];
    @Input() modelUrl: string = ''; // Add model URL input
    @Output() objectsLoaded = new EventEmitter<Array<{ name: string, type: string }>>();
    @Output() meshSelected = new EventEmitter<string>();
    @Output() deviceToggled = new EventEmitter<{ deviceId?: string, name: string, state: boolean }>();

    public scene!: THREE.Scene;
    private camera!: THREE.PerspectiveCamera;
    private renderer!: THREE.WebGLRenderer;
    private controls!: OrbitControls;
    private raycaster = new THREE.Raycaster();
    private mouse = new THREE.Vector2();
    public meshes: THREE.Mesh[] = [];
    private openStates = new Map<string, boolean>();
    private meshToDeviceId = new Map<THREE.Mesh, string>(); // Track which mesh controls which device

    // Config
    private initialRotations = new Map<string, THREE.Euler>();
    private initialPositions = new Map<string, THREE.Vector3>();
    private initialScales = new Map<string, THREE.Vector3>();
    private lights: THREE.Light[] = [];
    private curtainToLightMap = new Map<string, THREE.Light[]>();

    // Keyboard movement
    private moveSpeed = 0.1;
    private keysPressed: { [key: string]: boolean } = {};
    private animationId: number | null = null;
    private resizeObserver: ResizeObserver | null = null;

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['devices'] && this.scene) { // Only sync if scene loaded
            this.syncWithDevices();
        }
        if (changes['modelUrl'] && this.scene && changes['modelUrl'].currentValue) {
            // Reload model if URL changes
            this.loadModel();
        }
    }

    ngAfterViewInit(): void {
        this.initThree();
        this.loadModel();
        this.animate();

        // Listen to keys
        window.addEventListener('keydown', this.onKeyDown);
        window.addEventListener('keyup', this.onKeyUp);
    }

    ngOnDestroy(): void {
        if (this.animationId !== null) {
            cancelAnimationFrame(this.animationId);
        }
        window.removeEventListener('keydown', this.onKeyDown);
        window.removeEventListener('keyup', this.onKeyUp);

        if (this.renderer) {
            this.renderer.dispose();
        }
        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
        }
    }

    private onKeyDown = (event: KeyboardEvent) => {
        this.keysPressed[event.key.toLowerCase()] = true;
    }

    private onKeyUp = (event: KeyboardEvent) => {
        this.keysPressed[event.key.toLowerCase()] = false;
    }

    private syncWithDevices() {
        if (!this.devices || this.devices.length === 0 || this.meshes.length === 0) return;

        // Track which devices have been assigned to avoid duplicates
        const assignedDeviceIds = new Set<string>();

        this.meshes.forEach(mesh => {
            const displayName = this.getObjectDisplayName(mesh.name).toLowerCase().trim();
            const meshName = mesh.name.toLowerCase();

            // Find matching device that hasn't been assigned yet
            const device = this.devices.find(d => {
                if (assignedDeviceIds.has(d.id)) return false; // Skip already assigned devices

                const dName = d.name.toLowerCase().trim();
                const dSerial = (d.serialNumber || '').toLowerCase();

                // Match by exact name (displayName now contains full device name from seeder)
                if (dName === displayName) return true;

                // Fallback: serial number match
                if (dSerial && meshName.includes(dSerial)) return true;

                return false;
            });

            if (device) {
                // Store the mapping from mesh to device ID
                this.meshToDeviceId.set(mesh, device.id);
                assignedDeviceIds.add(device.id);

                const isOpen = this.openStates.get(mesh.name) || false;
                if (device.isActive !== isOpen) {
                    console.log(`Syncing mesh ${mesh.name} state to ${device.isActive} (matched with ${device.name})`);
                    this.setMeshState(mesh, device.isActive);
                }
            }
        });
    }

    private setMeshState(mesh: THREE.Mesh, newState: boolean) {
        this.openStates.set(mesh.name, newState);
        this.applyStateVisuals(mesh, newState);
    }

    private initThree() {
        const container = this.rendererContainer.nativeElement;
        const width = container.clientWidth;
        const height = container.clientHeight;

        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x1e293b); // Slate-800 to match theme

        this.camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000);
        this.camera.position.set(0, 2, -8); // Position camera back and slightly up

        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(width, height);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        container.appendChild(this.renderer.domElement);

        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.target.set(0, 1.6, 0); // Look at center
        this.controls.update();

        // Lights
        const ambientLight = new THREE.AmbientLight(0xffffff, 1.0);
        this.scene.add(ambientLight);

        const directionalLight = new THREE.DirectionalLight(0xffffff, 1.5);
        directionalLight.position.set(10, 20, 10);
        this.scene.add(directionalLight);

        // Resize handling using ResizeObserver for robustness
        this.resizeObserver = new ResizeObserver(() => {
            const w = container.clientWidth;
            const h = container.clientHeight;
            if (w && h) {
                this.camera.aspect = w / h;
                this.camera.updateProjectionMatrix();
                this.renderer.setSize(w, h);
            }
        });
        this.resizeObserver.observe(container);

        // Click handler
        this.renderer.domElement.addEventListener('click', (event) => this.onMouseClick(event));
    }

    private loadModel() {
        if (!this.modelUrl || !this.modelUrl.trim()) {
            console.log('Creating fallback 3D apartment scene');
            this.createFallbackApartment();
            return;
        }

        // Load actual model
        console.log(`🏢 Starting to load apartment model: ${this.modelUrl}`);
        const loader = new GLTFLoader();

        loader.load(
            this.modelUrl,
            (gltf) => {
                console.log('✅ Apartment model loaded successfully!');
                const model = gltf.scene;

                // Process model (same logic as the old IoTendra implementation)
                model.traverse((child: any) => {
                    if (child.isLight) {
                        this.lights.push(child);
                        child.userData['isLight'] = true;
                    }

                    if (child.isObject3D && !child.isMesh && child.name.toLowerCase().endsWith('_light')) {
                        let hasLightChild = false;
                        child.traverse((c: any) => { if (c.isLight) hasLightChild = true; });

                        if (hasLightChild) {
                            child.userData['type'] = 'light';
                            child.userData['isInteractable'] = true;
                            this.meshes.push(child as any);
                            if (child.name.toLowerCase().includes('window')) child.userData['lightType'] = 'natural';
                            else child.userData['lightType'] = 'bulb';
                        }
                    }

                    if ((child as THREE.Mesh).isMesh) {
                        const mesh = child as THREE.Mesh;
                        const nameLower = mesh.name.toLowerCase();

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

                // Link curtains to lights
                this.meshes.forEach(m => {
                    if (m.userData['type'] === 'curtain') this.linkCurtainToLights(m);
                });

                // Center model
                const box = new THREE.Box3().setFromObject(model);
                const center = box.getCenter(new THREE.Vector3());
                model.position.sub(center);

                this.scene.add(model);

                // Initial states: Lights ON, Doors/Curtains CLOSED
                this.meshes.forEach(m => {
                    const type = m.userData['type'];
                    if (type === 'light') {
                        this.setMeshState(m, true);
                    } else if (type === 'door' || type === 'curtain' || type === 'window') {
                        this.setMeshState(m, false);
                    }
                });

                const interactables = this.meshes.filter(m => m.userData['isInteractable']).map(m => ({ name: m.name, type: m.userData['type'] }));
                this.objectsLoaded.emit(interactables);

                this.syncWithDevices();
            },
            (progressEvent) => {
                if (progressEvent.lengthComputable) {
                    const percentComplete = (progressEvent.loaded / progressEvent.total) * 100;
                    const loadedMB = (progressEvent.loaded / 1024 / 1024).toFixed(2);
                    const totalMB = (progressEvent.total / 1024 / 1024).toFixed(2);
                    console.log(`📥 Loading apartment model: ${percentComplete.toFixed(1)}% (${loadedMB}MB / ${totalMB}MB)`);
                } else {
                    const loadedMB = (progressEvent.loaded / 1024 / 1024).toFixed(2);
                    console.log(`📥 Loading apartment model: ${loadedMB}MB downloaded...`);
                }
            },
            (err) => {
                console.error('❌ Error loading apartment model:', err);
                this.createFallbackApartment();
            }
        );
    }

    private createFallbackApartment() {
        // Create a simple apartment layout
        const apartmentGroup = new THREE.Group();

        // Floor
        const floorGeometry = new THREE.PlaneGeometry(20, 20);
        const floorMaterial = new THREE.MeshStandardMaterial({ color: 0xf5f5dc });
        const floor = new THREE.Mesh(floorGeometry, floorMaterial);
        floor.rotation.x = -Math.PI / 2;
        apartmentGroup.add(floor);

        // Walls
        const wallHeight = 3;
        const wallMaterial = new THREE.MeshStandardMaterial({ color: 0xe6e6fa });

        // Create some simple interactable objects
        const doorGeometry = new THREE.BoxGeometry(1.5, 2.5, 0.1);
        const doorMaterial = new THREE.MeshStandardMaterial({ color: 0x8b4513 });
        const door = new THREE.Mesh(doorGeometry, doorMaterial);
        door.position.set(5, 1.25, 0);
        door.name = 'door';
        door.userData = { type: 'door', isInteractable: true };
        apartmentGroup.add(door);

        // Window
        const windowGeometry = new THREE.BoxGeometry(2, 1.5, 0.1);
        const windowMaterial = new THREE.MeshStandardMaterial({
            color: 0xaaddff,
            transparent: true,
            opacity: 0.3
        });
        const window1 = new THREE.Mesh(windowGeometry, windowMaterial);
        window1.position.set(-5, 1.5, 0);
        window1.name = 'windowl1';
        window1.userData = { type: 'window', isInteractable: true };
        apartmentGroup.add(window1);

        // Light fixture
        const lightGeometry = new THREE.SphereGeometry(0.3);
        const lightMaterial = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            emissive: 0xffff00,
            emissiveIntensity: 0.5
        });
        const lightFixture = new THREE.Mesh(lightGeometry, lightMaterial);
        lightFixture.position.set(0, 2.5, 0);
        lightFixture.name = 'ceiling_light';
        lightFixture.userData = { type: 'light', isInteractable: true };
        apartmentGroup.add(lightFixture);

        // Store meshes for interaction
        this.meshes = [door, window1, lightFixture];

        // Store initial states
        this.meshes.forEach(mesh => {
            this.initialRotations.set(mesh.name, mesh.rotation.clone());
            this.initialPositions.set(mesh.name, mesh.position.clone());
            this.initialScales.set(mesh.name, mesh.scale.clone());
        });

        this.scene.add(apartmentGroup);

        // Emit interactable objects
        const interactables = this.meshes
            .filter(m => m.userData['isInteractable'])
            .map(m => ({ name: m.name, type: m.userData['type'] }));
        this.objectsLoaded.emit(interactables);

        // Sync with devices if available
        this.syncWithDevices();
    }

    private onMouseClick(event: MouseEvent) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

        this.raycaster.setFromCamera(this.mouse, this.camera);
        const intersects = this.raycaster.intersectObjects(this.meshes);

        if (intersects.length > 0) {
            const selected = intersects[0].object as THREE.Mesh;
            if (selected.userData['isInteractable']) {
                this.toggleMesh(selected);
                this.meshSelected.emit(selected.name);
            }
        }
    }

    public getObjectsByType(type: string): THREE.Mesh[] {
        return this.meshes.filter(m => m.userData['type'] === type);
    }

    // Manual mapping for console organization
    // Labels must match device names from DatabaseSeeder for sync to work
    private readonly consoleMapping: { [key: string]: { room: string, label: string } } = {
        // Kitchen (matches seeder names like "Kitchen Window 1 - Left")
        'WindowL': { room: 'Kitchen', label: 'Kitchen Window 1 - Left' },
        'WindowR': { room: 'Kitchen', label: 'Kitchen Window 1 - Right' },
        'WindowL001': { room: 'Kitchen', label: 'Kitchen Window 2 - Left' },
        'WindowR001': { room: 'Kitchen', label: 'Kitchen Window 2 - Right' },
        'WindowL002': { room: 'Kitchen', label: 'Kitchen Window 3 - Left' },
        'WindowR002': { room: 'Kitchen', label: 'Kitchen Window 3 - Right' },
        'window': { room: 'Kitchen', label: 'Kitchen Window 1' },
        'window001': { room: 'Kitchen', label: 'Kitchen Window 2' },
        'window002': { room: 'Kitchen', label: 'Kitchen Window 3' },
        'Door003': { room: 'Kitchen', label: 'Kitchen Door' },
        'Kitchen1_Panel': { room: 'Kitchen', label: 'Kitchen Curtain 1' },
        'Kitchen2_Panel': { room: 'Kitchen', label: 'Kitchen Curtain 2' },
        'Kitchen3_Panel': { room: 'Kitchen', label: 'Kitchen Curtain 3' },
        'Kitchen1_Light': { room: 'Kitchen', label: 'Kitchen Ceiling Light 1' },
        'Kitchen2_Light': { room: 'Kitchen', label: 'Kitchen Ceiling Light 2' },
        'Kitchen3_Light': { room: 'Kitchen', label: 'Kitchen Night Light' },

        // Parent Bedroom (matches seeder names like "Parent Bedroom Window - Left")
        // Note: Seeder only has 1 Ceiling Light and 1 Night Light
        // Both 3D mesh lights map to same device - sync will pick first match
        'Door004': { room: 'Parent Bedroom', label: 'Parent Bedroom Door' },
        'SmallBedroom1_Light': { room: 'Parent Bedroom', label: 'Parent Bedroom Ceiling Light' },
        'SmallBedroom2_Light': { room: 'Parent Bedroom', label: 'Parent Bedroom Ceiling Light' },
        'SmallBedroom3_Light': { room: 'Parent Bedroom', label: 'Parent Bedroom Night Light' },
        'SmallBedroom_Panel': { room: 'Parent Bedroom', label: 'Parent Bedroom Curtain' },
        'WindowL003': { room: 'Parent Bedroom', label: 'Parent Bedroom Window - Left' },
        'WindowR003': { room: 'Parent Bedroom', label: 'Parent Bedroom Window - Right' },
        'Window003': { room: 'Parent Bedroom', label: 'Parent Bedroom Window' },

        // Corridor (matches seeder names)
        'Corridor1_Light': { room: 'Corridor', label: 'Corridor Ceiling Light 1' },
        'Corridor2_Light': { room: 'Corridor', label: 'Corridor Ceiling Light 2' },

        // Kids Room (matches seeder "Kids Room" NOT "Child Bedroom")
        // Note: Seeder only has 1 Ceiling Light and 1 Night Light for Kids Room
        // Both 3D mesh lights map to same device - sync will pick first match
        'Door009': { room: 'Kids Room', label: 'Kids Room Door' },
        'BigBedroom1_Light': { room: 'Kids Room', label: 'Kids Room Ceiling Light' },
        'BigBedroom2_Light': { room: 'Kids Room', label: 'Kids Room Ceiling Light' },
        'BigBedroom3_Light': { room: 'Kids Room', label: 'Kids Room Night Light' },
        'BigBedroom1_Panel': { room: 'Kids Room', label: 'Kids Room Curtain 1' },
        'BigBedroom2_Panel': { room: 'Kids Room', label: 'Kids Room Curtain 2' },
        'WindowL004': { room: 'Kids Room', label: 'Kids Room Window 1 - Left' },
        'WindowR004': { room: 'Kids Room', label: 'Kids Room Window 1 - Right' },
        'WindowL005': { room: 'Kids Room', label: 'Kids Room Window 2 - Left' },
        'WindowR005': { room: 'Kids Room', label: 'Kids Room Window 2 - Right' },
        'Window004': { room: 'Kids Room', label: 'Kids Room Window 1' },
        'Window005': { room: 'Kids Room', label: 'Kids Room Window 2' },

        // Garage (matches seeder names)
        // Note: Seeder only has 1 Ceiling Light for Garage
        // Both 3D mesh lights map to same device - sync will pick first match
        'Door001': { room: 'Garage', label: 'Garage Main Entry' },
        'Door007': { room: 'Garage', label: 'Garage Exit Door' },
        'Garage1_Light': { room: 'Garage', label: 'Garage Ceiling Light' },
        'Garage2_Light': { room: 'Garage', label: 'Garage Ceiling Light' },

        // Hall (matches seeder names)
        'Door': { room: 'Hall', label: 'Hall Front Door' },
        'Door002': { room: 'Hall', label: 'Hall Closet Door' },
        'Hall_Light': { room: 'Hall', label: 'Hall Chandelier' }
    };

    public getRooms(): string[] {
        const rooms = new Set<string>();
        this.meshes.forEach(mesh => {
            if (this.shouldDisplayObject(mesh)) {
                const room = this.extractRoomName(mesh.name);
                rooms.add(room);
            }
        });

        // Custom sort order for rooms
        const preferredOrder = ['Kitchen', 'Parent Bedroom', 'Corridor', 'Kids Room', 'Garage', 'Hall'];
        return Array.from(rooms).sort((a, b) => {
            const idxA = preferredOrder.indexOf(a);
            const idxB = preferredOrder.indexOf(b);
            if (idxA !== -1 && idxB !== -1) return idxA - idxB;
            if (idxA !== -1) return -1;
            if (idxB !== -1) return 1;
            return a.localeCompare(b);
        });
    }

    public getObjectsByRoom(room: string): THREE.Mesh[] {
        return this.meshes.filter(m =>
            this.shouldDisplayObject(m) && this.extractRoomName(m.name) === room
        );
    }

    private shouldDisplayObject(mesh: THREE.Mesh): boolean {
        // ONLY display objects that are explicitly mapped
        return this.consoleMapping.hasOwnProperty(mesh.name);
    }

    private extractRoomName(meshName: string): string {
        return this.consoleMapping[meshName]?.room || 'Other';
    }

    public getObjectDisplayName(meshName: string): string {
        return this.consoleMapping[meshName]?.label || meshName;
    }

    public getButtonLabel(mesh: THREE.Mesh): string {
        const type = mesh.userData['type'];
        const isOpen = this.isMeshOpen(mesh.name);

        if (type === 'light') {
            return isOpen ? 'ON' : 'OFF';
        } else if (type === 'window' || type === 'curtain') {
            return isOpen ? 'OPEN' : 'CLOSE';
        } else {
            return isOpen ? 'OPEN' : 'CLOSE';
        }
    }

    public isMeshOpen(name: string): boolean {
        return this.openStates.get(name) || false;
    }

    public toggleMesh(mesh: THREE.Mesh) {
        const name = mesh.name;
        const isOpen = this.openStates.get(name) || false;
        const newState = !isOpen; // Toggle

        // Handle mutual exclusion for WindowL/WindowR pairs
        const windowMatch = name.match(/^Window([LR])(\d*)$/);
        if (windowMatch && newState === true) {
            // If opening a window panel, close the opposite panel
            const currentSide = windowMatch[1];
            const windowNumber = windowMatch[2] || '';
            const oppositeSide = currentSide === 'L' ? 'R' : 'L';
            const oppositePanelName = `Window${oppositeSide}${windowNumber}`;

            // Find and close the opposite panel
            const oppositePanel = this.meshes.find(m => m.name === oppositePanelName);
            if (oppositePanel && this.openStates.get(oppositePanelName)) {
                // Close the opposite panel
                this.setMeshState(oppositePanel, false);

                // Use pre-mapped device ID for partner
                const partnerDeviceId = this.meshToDeviceId.get(oppositePanel) || '';

                this.deviceToggled.emit({ deviceId: partnerDeviceId, name: oppositePanelName, state: false });
            }
        }

        // Optimistic UI update
        this.setMeshState(mesh, newState);
        this.meshSelected.emit(mesh.name);

        // Use pre-mapped device ID from syncWithDevices
        const deviceId = this.meshToDeviceId.get(mesh) || '';

        // Emit event for Parent to call API
        this.deviceToggled.emit({ deviceId, name: mesh.name, state: newState });
    }

    private applyStateVisuals(mesh: THREE.Mesh, newState: boolean) {
        const name = mesh.name;
        const type = mesh.userData['type'];

        if (type === 'curtain') {
            // Curtains scale on Y-axis (open = pulled up, closed = full height)
            const initScale = this.initialScales.get(name) || mesh.scale.clone();

            if (newState) {
                // Open: reduce Y scale to pull curtain up (DECREASE scale)
                mesh.scale.y = initScale.y * 0.1;
            } else {
                // Closed: full Y scale
                mesh.scale.y = initScale.y;
            }

            // Auto-lights
            const lights = this.curtainToLightMap.get(name);
            if (lights) {
                lights.forEach(l => {
                    const parent = this.meshes.find(m => m.name === l.parent?.name);
                    if (parent && this.openStates.get(parent.name) === undefined) {
                        l.visible = !newState;
                    }
                });
            }
        } else if (type === 'window') {
            // Windows disappear when opened
            mesh.visible = !newState;
        } else if (type === 'light') {
            mesh.visible = newState;
            mesh.traverse((c: any) => { if (c.isMesh || c.isLight) c.visible = newState; });
        } else {
            // Door
            const initRot = this.initialRotations.get(name);
            if (initRot) {
                mesh.rotation.y = newState ? initRot.y + Math.PI / 2 : initRot.y;
            }
        }
    }

    private linkCurtainToLights(curtain: THREE.Mesh) {
        const cPos = new THREE.Vector3(); curtain.getWorldPosition(cPos);
        const near = this.lights.filter(l => {
            const lPos = new THREE.Vector3(); l.getWorldPosition(lPos);
            return cPos.distanceTo(lPos) < 3;
        });
        if (near.length) this.curtainToLightMap.set(curtain.name, near);
    }

    private animate() {
        this.animationId = requestAnimationFrame(() => this.animate());

        // WASD Logic
        const dir = new THREE.Vector3();
        this.camera.getWorldDirection(dir);
        dir.y = 0; dir.normalize();
        const right = new THREE.Vector3();
        right.crossVectors(this.camera.up, dir).normalize();

        if (this.keysPressed['w']) { this.camera.position.addScaledVector(dir, -this.moveSpeed); this.controls.target.addScaledVector(dir, -this.moveSpeed); }
        if (this.keysPressed['s']) { this.camera.position.addScaledVector(dir, this.moveSpeed); this.controls.target.addScaledVector(dir, this.moveSpeed); }
        if (this.keysPressed['a']) { this.camera.position.addScaledVector(right, this.moveSpeed); this.controls.target.addScaledVector(right, this.moveSpeed); }
        if (this.keysPressed['d']) { this.camera.position.addScaledVector(right, -this.moveSpeed); this.controls.target.addScaledVector(right, -this.moveSpeed); }

        this.controls.update();
        this.renderer.render(this.scene, this.camera);
    }
}

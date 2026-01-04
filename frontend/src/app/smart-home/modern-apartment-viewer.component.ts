import { Component, ElementRef, OnInit, AfterViewInit, ViewChild, OnDestroy, Output, EventEmitter, Input, OnChanges, SimpleChanges } from '@angular/core';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CommonModule } from '@angular/common';

@Component({
    selector: 'app-modern-apartment-viewer',
    standalone: true,
    imports: [CommonModule],
    template: `<div #rendererContainer class="renderer-container"></div>`,
    styles: [`
    :host {
      display: block;
      width: 100%;
      height: 100%;
      min-height: 100vh;
    }
    .renderer-container {
      width: 100%;
      height: 100%;
      min-height: 100vh;
      overflow: hidden;
      outline: none; /* remove focus outline */
    }
  `]
})
export class ModernApartmentViewerComponent implements AfterViewInit, OnDestroy, OnChanges {
    @ViewChild('rendererContainer') rendererContainer!: ElementRef;
    @Input() devices: any[] = [];
    @Output() objectsLoaded = new EventEmitter<Array<{ name: string, type: string }>>();
    @Output() meshSelected = new EventEmitter<string>();
    @Output() deviceToggled = new EventEmitter<{ name: string, state: boolean }>();

    private scene!: THREE.Scene;
    private camera!: THREE.PerspectiveCamera;
    private renderer!: THREE.WebGLRenderer;
    private controls!: OrbitControls;
    private raycaster = new THREE.Raycaster();
    private mouse = new THREE.Vector2();
    private meshes: THREE.Mesh[] = [];
    private openStates = new Map<string, boolean>();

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
        console.log('Syncing 3D scene with devices:', this.devices);
        if (!this.devices || this.devices.length === 0) return;

        // Iterate devices and update corresponding meshes
        this.devices.forEach(device => {
            // Find mesh name containing device name or serial
            // This assumes naming convention match. Simple substring search for now.
            // e.g. Device "Kitchen Light" -> Mesh "light_kitchen"

            const targetMesh = this.meshes.find(m =>
                m.name.toLowerCase().includes(device.name.toLowerCase()) ||
                m.name.toLowerCase().includes(device.serialNumber.toLowerCase())
            );

            if (targetMesh) {
                // If device.isActive != local state, toggle it
                const isOpen = this.openStates.get(targetMesh.name) || false;
                if (device.isActive !== isOpen) {
                    this.setMeshState(targetMesh, device.isActive);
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
        this.scene.background = new THREE.Color(0x1a1a1a);

        this.camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000);
        this.camera.position.set(0, 1.6, 0); // Eye level at origin

        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(width, height);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        container.appendChild(this.renderer.domElement);

        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.target.set(0, 1.6, 5); // Look forward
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
        console.log('Creating fallback 3D apartment scene');
        this.createFallbackApartment();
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

    public toggleMesh(mesh: THREE.Mesh) {
        const name = mesh.name;
        const isOpen = this.openStates.get(name) || false;
        const newState = !isOpen; // Toggle

        // Optimistic UI update
        this.setMeshState(mesh, newState);
        this.meshSelected.emit(mesh.name);

        // Emit event for Parent to call API
        this.deviceToggled.emit({ name: mesh.name, state: newState });
    }

    private applyStateVisuals(mesh: THREE.Mesh, newState: boolean) {
        const name = mesh.name;
        const type = mesh.userData['type'];

        if (type === 'curtain') {
            const initScale = this.initialScales.get(name) || mesh.scale.clone();
            mesh.scale.z = newState ? initScale.z * 1.0 : initScale.z * 0.25;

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
            const initPos = this.initialPositions.get(name);
            if (initPos) {
                mesh.position.x = newState ? initPos.x - 1.0 : initPos.x;
            }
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

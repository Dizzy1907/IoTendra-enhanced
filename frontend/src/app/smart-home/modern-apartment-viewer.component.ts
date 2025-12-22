import { Component, ElementRef, OnInit, AfterViewInit, ViewChild, OnDestroy, Output, EventEmitter } from '@angular/core';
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
export class ModernApartmentViewerComponent implements AfterViewInit, OnDestroy {
    @ViewChild('rendererContainer') rendererContainer!: ElementRef;
    @Output() objectsLoaded = new EventEmitter<Array<{ name: string, type: string }>>();
    @Output() meshSelected = new EventEmitter<string>();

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
        console.log('Loading model: assets/models/zort.glb');
        const loader = new GLTFLoader();
        // Assuming the user WILL put the file here as requested
        loader.load('assets/models/zort.glb', (gltf: any) => {
            console.log('Model loaded:', gltf);
            const model = gltf.scene;
            // ... (rest of traversal logic is same, assuming zort.glb has same structure)

            model.traverse((child: any) => {
                if (child.isLight) {
                    this.lights.push(child);
                    child.userData['isLight'] = true;
                }

                // Parent objects ending with _Light (containers)
                if (child.isObject3D && !child.isMesh && child.name.toLowerCase().endsWith('_light')) {
                    let hasLightChild = false;
                    child.traverse((c: any) => { if (c.isLight) hasLightChild = true; });

                    if (hasLightChild) {
                        child.userData['type'] = 'light';
                        child.userData['isInteractable'] = true;
                        this.meshes.push(child as any); // Treat as interactable
                        if (child.name.toLowerCase().includes('window')) child.userData['lightType'] = 'natural';
                        else child.userData['lightType'] = 'bulb';
                    }
                }

                if ((child as THREE.Mesh).isMesh) {
                    const mesh = child as THREE.Mesh;
                    const nameLower = mesh.name.toLowerCase();

                    // Hiding technical objects
                    if (nameLower.includes('ctrl') || nameLower.includes('cutter') || nameLower.includes('hole')) {
                        mesh.visible = false;
                        return;
                    }

                    this.meshes.push(mesh);
                    this.initialRotations.set(mesh.name, mesh.rotation.clone());
                    this.initialPositions.set(mesh.name, mesh.position.clone());
                    this.initialScales.set(mesh.name, mesh.scale.clone());

                    let isInteractable = false;
                    // Logic from source viewer.ts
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

                    // Materials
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

            // Post-load linking
            this.meshes.forEach(m => {
                if (m.userData['type'] === 'curtain') this.linkCurtainToLights(m);
            });

            // Centering
            const box = new THREE.Box3().setFromObject(model);
            const center = box.getCenter(new THREE.Vector3());
            model.position.sub(center);

            this.scene.add(model);

            const interactables = this.meshes.filter(m => m.userData['isInteractable']).map(m => ({ name: m.name, type: m.userData['type'] }));
            this.objectsLoaded.emit(interactables);

        }, undefined, (err) => {
            console.error('Error loading zort.glb:', err);
        });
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
        const newState = !isOpen;
        this.openStates.set(name, newState);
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

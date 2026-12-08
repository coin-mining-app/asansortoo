import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createPartModel, disposeObject } from './partsModel.js';

let shadowTexture = null;
function contactShadowTexture() {
  if (shadowTexture) return shadowTexture;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 124);
  g.addColorStop(0, 'rgba(0,0,0,.78)');
  g.addColorStop(0.55, 'rgba(0,0,0,.3)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  shadowTexture = new THREE.CanvasTexture(canvas);
  return shadowTexture;
}

function setupScene(renderer) {
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 1.0;

  scene.add(new THREE.HemisphereLight(0xbcd4ff, 0x080b10, 1.15));

  const key = new THREE.DirectionalLight(0xffffff, 2.7);
  key.position.set(3.4, 5.4, 4.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 18;
  key.shadow.camera.left = -5;
  key.shadow.camera.right = 5;
  key.shadow.camera.top = 5;
  key.shadow.camera.bottom = -5;
  key.shadow.bias = -0.0006;
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x9ec4ff, 1.7);
  rim.position.set(-4.5, 2.6, -3.4);
  scene.add(rim);

  const warm = new THREE.PointLight(0xffca7a, 6, 10, 2);
  warm.position.set(1.5, 3, 2.5);
  scene.add(warm);

  pmrem.dispose();
  return scene;
}

export class PartViewer {
  constructor(container, config, opts = {}) {
    this.container = container;
    this.opts = { autoRotate: true, ...opts };

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = setupScene(this.renderer);

    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: contactShadowTexture(), transparent: true, depthWrite: false })
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.001;
    this.scene.add(this.shadow);

    this.camera = new THREE.PerspectiveCamera(36, 1, 0.05, 100);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.minPolarAngle = 0.2;
    this.controls.maxPolarAngle = Math.PI * 0.52;
    this.controls.autoRotate = this.opts.autoRotate;
    this.controls.autoRotateSpeed = 0.9;

    this.clock = new THREE.Clock();
    this.model = null;
    this.setConfig(config);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();

    this.tick = this.tick.bind(this);
    this.frame = requestAnimationFrame(this.tick);
  }

  setConfig(config) {
    this.config = { ...config, params: { ...(config?.params || {}) } };
    if (this.model) {
      this.scene.remove(this.model);
      disposeObject(this.model);
    }
    this.model = createPartModel(this.config);
    this.scene.add(this.model);

    const { w, d, h } = this.model.userData.bounds;
    const maxDim = Math.max(w, d, h, 0.25);
    this.baseDist = maxDim * 2.05 + 0.16;
    this.baseDir = new THREE.Vector3(1, 0.48, 1.25).normalize();
    this.controls.target.set(0, h * 0.5, 0);
    this.controls.minDistance = maxDim * 0.9;
    this.controls.maxDistance = maxDim * 6;
    this.applyFraming();
    this.controls.update();

    this.shadow.scale.set(maxDim * 2.6, maxDim * 2.6, 1);
  }

  applyFraming() {
    if (!this.baseDir) return;
    const factor = this.camera.aspect < 1.15 ? 1.35 : 1;
    this.camera.position
      .copy(this.controls.target)
      .addScaledVector(this.baseDir, this.baseDist * factor);
    this.camera.lookAt(this.controls.target);
    this.controls.update();
  }

  setAutoRotate(enabled) {
    this.controls.autoRotate = enabled;
  }

  resize() {
    const width = this.container.clientWidth || 600;
    const height = this.container.clientHeight || 400;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.fov = this.camera.aspect < 1.15 ? 44 : 36;
    this.camera.updateProjectionMatrix();
    this.applyFraming();
  }

  tick() {
    this.frame = requestAnimationFrame(this.tick);
    this.clock.getDelta();
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.resizeObserver?.disconnect();
    this.controls.dispose();
    if (this.model) disposeObject(this.model);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

/* ---------------- one-shot thumbnails ---------------- */

let thumbRenderer = null;
let thumbScene = null;
let thumbCamera = null;

function ensureThumb() {
  if (thumbRenderer) return;
  thumbRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  thumbRenderer.setSize(520, 520, false);
  thumbRenderer.setPixelRatio(1);
  thumbRenderer.toneMapping = THREE.ACESFilmicToneMapping;
  thumbRenderer.toneMappingExposure = 1.12;
  thumbRenderer.outputColorSpace = THREE.SRGBColorSpace;
  thumbScene = setupScene(thumbRenderer);
  thumbCamera = new THREE.PerspectiveCamera(32, 1, 0.05, 100);
}

export function renderThumbnail(config, signature = '') {
  ensureThumb();
  const key = signature || JSON.stringify(config);
  if (thumbCache.has(key)) return thumbCache.get(key);

  const model = createPartModel(config);
  thumbScene.add(model);

  const { w, d, h } = model.userData.bounds;
  const maxDim = Math.max(w, d, h, 0.25);
  const dist = maxDim * 2.05 + 0.16;
  const dir = new THREE.Vector3(1, 0.48, 1.25).normalize();
  thumbCamera.position.copy(new THREE.Vector3(0, h * 0.5, 0)).addScaledVector(dir, dist);
  thumbCamera.lookAt(0, h * 0.5, 0);

  thumbRenderer.render(thumbScene, thumbCamera);
  const dataUrl = thumbRenderer.domElement.toDataURL('image/png');

  thumbScene.remove(model);
  disposeObject(model);
  thumbCache.set(key, dataUrl);
  return dataUrl;
}

const thumbCache = new Map();

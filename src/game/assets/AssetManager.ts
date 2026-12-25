import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';

export interface LoadedCharacterAsset {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

/**
 * Centralized 3D Asset & Progressive Loading Manager.
 * Supports Draco-compressed GLB/glTF models and KTX2 GPU textures when assets are supplied,
 * while ensuring zero-error fallback and strict texture/geometry reuse.
 */
export class AssetManager {
  public readonly manager: THREE.LoadingManager;
  private gltfLoader: GLTFLoader;
  private dracoLoader: DRACOLoader;
  private ktx2Loader: KTX2Loader;
  private textureLoader: THREE.TextureLoader;

  private modelCache = new Map<string, Promise<GLTF>>();
  private textureCache = new Map<string, THREE.Texture>();
  private materialCache = new Map<string, THREE.Material>();
  private geometryCache = new Map<string, THREE.BufferGeometry>();

  private progressiveQueue: Array<() => void> = [];
  private disposed = false;

  constructor(renderer: THREE.WebGLRenderer) {
    THREE.Cache.enabled = true;
    this.manager = new THREE.LoadingManager();

    this.dracoLoader = new DRACOLoader(this.manager);
    this.dracoLoader.setDecoderPath(
      'https://www.gstatic.com/draco/versioned/decoders/1.5.6/',
    );

    this.ktx2Loader = new KTX2Loader(this.manager);
    this.ktx2Loader.setTranscoderPath(
      'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/basis/',
    );
    try {
      this.ktx2Loader.detectSupport(renderer);
    } catch {
      // KTX2 detection optional on constrained WebGL contexts
    }

    this.gltfLoader = new GLTFLoader(this.manager);
    this.gltfLoader.setDRACOLoader(this.dracoLoader);
    this.gltfLoader.setKTX2Loader(this.ktx2Loader);

    this.textureLoader = new THREE.TextureLoader(this.manager);
  }

  public getOrCreateMaterial<T extends THREE.Material>(key: string, factory: () => T): T {
    const existing = this.materialCache.get(key);
    if (existing) return existing as T;
    const mat = factory();
    this.materialCache.set(key, mat);
    return mat;
  }

  public getOrCreateGeometry<T extends THREE.BufferGeometry>(key: string, factory: () => T): T {
    const existing = this.geometryCache.get(key);
    if (existing) return existing as T;
    const geo = factory();
    this.geometryCache.set(key, geo);
    return geo;
  }

  public registerTexture(key: string, tex: THREE.Texture): THREE.Texture {
    this.textureCache.set(key, tex);
    return tex;
  }

  public async loadGLTF(url: string): Promise<GLTF> {
    if (!this.modelCache.has(url)) {
      const promise = new Promise<GLTF>((resolve, reject) => {
        this.gltfLoader.load(url, resolve, undefined, reject);
      });
      this.modelCache.set(url, promise);
    }
    return this.modelCache.get(url)!;
  }

  /**
   * Attempts to load an optional GLB character with animations.
   * Returns null cleanly if no external GLB file is configured or available.
   */
  public async tryLoadCharacterGLB(url?: string): Promise<LoadedCharacterAsset | null> {
    if (!url || this.disposed) return null;
    try {
      const gltf = await this.loadGLTF(url);
      gltf.scene.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });
      return {
        scene: gltf.scene,
        animations: gltf.animations ?? [],
      };
    } catch {
      return null;
    }
  }

  public async loadKTX2Texture(url: string, colorSpace: THREE.ColorSpace = THREE.SRGBColorSpace): Promise<THREE.Texture | null> {
    if (this.textureCache.has(url)) return this.textureCache.get(url)!;
    try {
      const tex = await new Promise<THREE.Texture>((resolve, reject) => {
        this.ktx2Loader.load(url, resolve, undefined, reject);
      });
      tex.colorSpace = colorSpace;
      this.textureCache.set(url, tex);
      return tex;
    } catch {
      return null;
    }
  }

  public async loadTexture(url: string, colorSpace: THREE.ColorSpace = THREE.SRGBColorSpace): Promise<THREE.Texture | null> {
    if (this.textureCache.has(url)) return this.textureCache.get(url)!;
    try {
      const tex = await new Promise<THREE.Texture>((resolve, reject) => {
        this.textureLoader.load(url, resolve, undefined, reject);
      });
      tex.colorSpace = colorSpace;
      this.textureCache.set(url, tex);
      return tex;
    } catch {
      return null;
    }
  }

  /**
   * Enqueues non-critical environment detail tasks so frame 0 stays snappy.
   */
  public enqueueProgressiveTask(task: () => void): void {
    this.progressiveQueue.push(task);
  }

  public flushProgressiveStep(maxPerFrame = 2): number {
    let executed = 0;
    while (executed < maxPerFrame && this.progressiveQueue.length > 0 && !this.disposed) {
      const task = this.progressiveQueue.shift();
      task?.();
      executed++;
    }
    return this.progressiveQueue.length;
  }

  public flushAllProgressiveNow(): void {
    while (this.progressiveQueue.length > 0 && !this.disposed) {
      const task = this.progressiveQueue.shift();
      task?.();
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.progressiveQueue.length = 0;
    this.dracoLoader.dispose();
    this.ktx2Loader.dispose();
    this.textureCache.forEach((t) => t.dispose());
    this.textureCache.clear();
    this.materialCache.forEach((m) => m.dispose());
    this.materialCache.clear();
    this.geometryCache.forEach((g) => g.dispose());
    this.geometryCache.clear();
    this.modelCache.clear();
  }
}

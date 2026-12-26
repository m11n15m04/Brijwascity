import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FUEL_AND_REST_POINTS } from '../../config/brajRegionsData';
import { BUILDINGS, WORLD_BOUNDS } from '../../config/worldData';
import { useGameStore } from '../../store/gameStore';
import { AssetManager } from '../assets/AssetManager';
import { AudioEngine } from '../audio/audioEngine';
import { npcVoiceManager } from '../audio/npcVoiceManager';
import { ThirdPersonCamera } from '../camera/thirdPersonCamera';
import { DayNightSystem } from '../environment/dayNightSystem';
import { findNearestInteraction } from '../interaction/interactionSystem';
import { getActiveMission, getActiveSideMission } from '../missions/missionManager';
import { NpcManager } from '../npc/npcManager';
import {
  buildingsToBoxObstacles,
  getDistrictAt,
  getRegionAt,
  groundHeightAt,
} from '../physics/collisionMath';
import { PlayerController } from '../player/playerController';
import { FleetController } from '../vehicles/fleetController';
import { MotorcycleController } from '../vehicles/motorcycleController';
import { TractorController } from '../vehicles/tractorController';
import {
  computeSafeExitPosition,
  getCameraBehindVehicleYaw,
  getVehicleSeatConfig,
} from '../vehicles/vehicleSeating';
import {
  BRAJ_WORLD_BOUNDS,
  getWaterSurfaceY,
  isInSacredZone,
  yamunaCenterX,
} from '../world/brajTerrain';
import { buildIndianTownWorld, type BuiltWorld } from '../world/indianTownBuilder';
import { createProceduralTextures, type ProceduralTextureSet } from '../world/proceduralTextures';

interface DustParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

const _dummy = new THREE.Object3D();

export function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class DesiFrontierEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camRig: ThirdPersonCamera;
  private dayNight: DayNightSystem;
  private assetManager: AssetManager;
  private textures: ProceduralTextureSet;
  private world: BuiltWorld;
  private player: PlayerController;
  private bike: MotorcycleController;
  private tractor: TractorController;
  private fleet: FleetController;
  private checkpointRing: THREE.Mesh;
  private npcs: NpcManager;
  private audio = new AudioEngine();
  private envRenderTarget: THREE.WebGLRenderTarget;

  private obstacles = buildingsToBoxObstacles(BUILDINGS);
  private seatWorldPos = new THREE.Vector3();
  private seatWorldQuat = new THREE.Quaternion();
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private lastTimestamp = performance.now();

  // Simulation time & telemetry throttle
  private worldTimeHours = 9.25;
  private dayNumber = 1;
  private elapsedSec = 0;
  private isRiding = false;
  private isDrivingTractor = false;
  private activeFleetVehicleId: string | null = null;
  private fleetAltitude = 0;
  private fleetEnergyPct = 100;
  private lastSpeedKmh = 0;
  private lastBikeGear: number | 'R' = 1;
  private lastBikeRpmPct = 0;
  private hornActive = false;
  private telemetryTimer = 0;
  private missionMoveAccum = 0;
  private locationCheckTimer = 0;
  private lastRewardMissionCount = 0;
  private lastRewardSideCount = 0;
  private lastCrashPos: { x: number; z: number } | null = null;
  private lastCrashTimer = 0;
  private lastPlayerSpeed = 0;
  private workSfxCooldown = 0;

  // Input state
  private keysHeld = new Set<string>();
  private jumpJustPressed = false;
  private interactJustPressed = false;
  private strikeJustPressed = false;
  private isPointerDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private mobileMove = { x: 0, y: 0 };
  private mobileSprint = false;
  private mobileThrottle = 0;
  private mobileAscend = false;
  private mobileDescend = false;
  private mobileHorn = false;
  private mobileHandbrake = false;

  // Pooled Dust/Exhaust Particle Ring Buffer
  private dustCount = 36;
  private dustPool: DustParticle[] = [];
  private dustCursor = 0;
  private dustMesh: THREE.InstancedMesh;
  private dustSpawnTimer = 0;

  // Store sync tracking
  private lastKnownPhase = useGameStore.getState().phase;
  private unsubscribeStore: () => void;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareWebGL();

    const w = Math.max(container.clientWidth, 320);
    const h = Math.max(container.clientHeight, 240);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.68;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    // Mandatory procedural studio environment map
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    pmremGenerator.dispose();

    this.camRig = new ThirdPersonCamera(w / h);
    this.dayNight = new DayNightSystem(this.scene, this.isSoftwareGl);
    this.assetManager = new AssetManager(this.renderer);

    const maxAniso = this.isSoftwareGl ? 1 : this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    this.world = buildIndianTownWorld(this.textures, this.dayNight, this.assetManager);
    this.scene.add(this.world.root);

    this.player = new PlayerController(this.textures.contactShadowMap);
    const customCharacterUrl = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_PLAYER_MODEL_URL;
    if (customCharacterUrl) {
      void this.player.loadCharacterModel(this.assetManager, customCharacterUrl);
    }
    this.scene.add(this.player.group);

    this.bike = new MotorcycleController(
      this.textures.contactShadowMap,
      this.textures.speedoDialMap,
    );
    this.scene.add(this.bike.group);

    this.tractor = new TractorController(this.textures.contactShadowMap);
    this.scene.add(this.tractor.group);

    this.fleet = new FleetController(
      this.textures.contactShadowMap,
      useGameStore.getState().settings.waterSeason,
    );
    this.scene.add(this.fleet.root);

    const cpGeo = new THREE.TorusGeometry(2.6, 0.16, 10, 28);
    const cpMat = new THREE.MeshStandardMaterial({
      color: 0xffc83d,
      emissive: 0xff8c1a,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    });
    this.checkpointRing = new THREE.Mesh(cpGeo, cpMat);
    this.checkpointRing.visible = false;
    this.scene.add(this.checkpointRing);

    this.npcs = new NpcManager(this.textures.contactShadowMap);
    this.scene.add(this.npcs.root);
    npcVoiceManager.attachAudioEngine(this.audio);

    // Pooled dust/exhaust InstancedMesh
    const dustGeo = new THREE.SphereGeometry(0.18, 6, 5);
    const dustMat = new THREE.MeshBasicMaterial({
      color: 0xd9c6a3,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, this.dustCount);
    this.dustMesh.frustumCulled = false;
    for (let i = 0; i < this.dustCount; i++) {
      this.dustPool.push({ x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1 });
      _dummy.position.set(0, -10, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.dustMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.dustMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.dustMesh);

    // Sync initial state from store
    this.pullFromStoreState();
    const initSet = useGameStore.getState().settings;
    this.audio.setSettings(initSet.muted, initSet.masterVolume, initSet.sfxVolume, initSet.musicVolume);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camRig.camera);
    }

    // Listen to store transitions (New Game / Load Game / Consumables / Wardrobe / Showroom / Bus Travel)
    this.unsubscribeStore = useGameStore.subscribe((state, prevState) => {
      this.audio.setSettings(
        state.settings.muted,
        state.settings.masterVolume,
        state.settings.sfxVolume,
        state.settings.musicVolume,
      );
      this.bike.applyCustomization(state.ownedUpgrades, state.activeVehicleId);
      this.fleet.applyCustomizations(state.vehicleColors, state.vehicleHealth, state.vehicleEnergy);
      if (
        state.equippedOutfit !== prevState.equippedOutfit ||
        state.equippedAccessory !== prevState.equippedAccessory
      ) {
        this.player.applyWardrobe(state.equippedOutfit, state.equippedAccessory);
      }

      if (state.health > prevState.health) {
        this.player.health = state.health;
      }
      if (state.stamina > prevState.stamina + 5) {
        this.player.stamina = state.stamina;
      }

      if (state.pendingSummonVehicleId) {
        const summonId = state.pendingSummonVehicleId;
        state.clearPendingEngineRequests();
        if (summonId === 'rajdoot_350' || summonId === 'chambal_cruiser') {
          const sx = this.player.position.x - Math.sin(this.player.yaw) * 3.0;
          const sz = this.player.position.z - Math.cos(this.player.yaw) * 3.0;
          this.bike.setState({ x: sx, y: groundHeightAt(sx, sz), z: sz }, this.player.yaw);
        } else if (summonId === 'swaraj_tractor') {
          const sx = this.player.position.x - Math.sin(this.player.yaw) * 3.5;
          const sz = this.player.position.z - Math.cos(this.player.yaw) * 3.5;
          this.tractor.setState({ x: sx, y: groundHeightAt(sx, sz), z: sz }, this.player.yaw);
        } else {
          this.fleet.summonVehicleNearPlayer(
            summonId,
            this.player.position.x,
            this.player.position.z,
            this.player.yaw,
            state.settings.waterSeason,
          );
        }
      }

      if (state.pendingTeleportTarget) {
        const target = state.pendingTeleportTarget;
        state.clearPendingEngineRequests();
        this.teleportPlayer(target.x, target.z, target.yaw ?? 0);
      }

      if (state.pendingNpcServiceAnim) {
        const svc = state.pendingNpcServiceAnim;
        state.clearNpcServiceAnim();
        this.npcs.triggerServiceOneShot(svc.npcId, svc.kind, 3.2);
        if (svc.kind === 'serve_chai') this.audio.playWorkSfx('cup_clink', 0.85);
        else if (svc.kind === 'weigh_pack') this.audio.playWorkSfx('scale_weigh', 0.85);
        else if (svc.kind === 'repair_bike') this.audio.playWorkSfx('wrench_clank', 0.85);
      }

      // Reward chime when story or side mission completes
      const completedCount = state.missions.filter((m) => m.status === 'completed').length;
      const sideCompleted = state.sideMissions.filter((m) => m.status === 'completed').length;
      if (completedCount > this.lastRewardMissionCount || sideCompleted > this.lastRewardSideCount) {
        this.lastRewardMissionCount = completedCount;
        this.lastRewardSideCount = sideCompleted;
        this.audio.playRewardChime();
      } else {
        this.lastRewardMissionCount = completedCount;
        this.lastRewardSideCount = sideCompleted;
      }

      // Clear lingering keyboard/mobile inputs whenever an overlay modal opens
      if (
        (state.activeDialogue && !prevState.activeDialogue) ||
        (state.shopOpen && !prevState.shopOpen) ||
        (state.showroomOpen && !prevState.showroomOpen) ||
        (state.fullMapOpen && !prevState.fullMapOpen) ||
        (state.journalOpen && !prevState.journalOpen) ||
        (state.activeActivity && !prevState.activeActivity)
      ) {
        this.clearInputs();
      }

      if (state.phase === 'playing' && this.lastKnownPhase === 'title') {
        this.pullFromStoreState();
        const pos = this.getActiveFocusPosition();
        const yaw = this.getActiveFocusYaw();
        this.camRig.snapBehind(pos, yaw, state.settings.cameraDistance);
      }
      this.lastKnownPhase = state.phase;
    });

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.lastTimestamp = performance.now();
    this.stepSimulation(0.016);
    this.renderer.render(this.scene, this.camRig.camera);
    this.scheduleNextTick();
  }

  private getActiveFocusPosition(): THREE.Vector3 {
    if (this.isRiding) return this.bike.position;
    if (this.isDrivingTractor) return this.tractor.position;
    const fleetActor = this.fleet.getActor(this.activeFleetVehicleId);
    if (fleetActor) return fleetActor.position;
    return this.player.position;
  }

  private getActiveFocusYaw(): number {
    if (this.isRiding) {
      return getCameraBehindVehicleYaw(
        this.bike.yaw,
        getVehicleSeatConfig(useGameStore.getState().activeVehicleId).forwardAxis,
      );
    }
    if (this.isDrivingTractor) {
      return getCameraBehindVehicleYaw(
        this.tractor.yaw,
        getVehicleSeatConfig('swaraj_tractor').forwardAxis,
      );
    }
    const fleetActor = this.fleet.getActor(this.activeFleetVehicleId);
    if (fleetActor) {
      return getCameraBehindVehicleYaw(
        fleetActor.yaw,
        getVehicleSeatConfig(fleetActor.spec.id).forwardAxis,
      );
    }
    return this.player.yaw;
  }

  public pullFromStoreState(): void {
    const s = useGameStore.getState();
    this.player.setState(s.playerPos, s.playerYaw, s.health, s.stamina);
    this.player.applyWardrobe(s.equippedOutfit, s.equippedAccessory);
    this.bike.setState(s.motorcyclePos, s.motorcycleYaw);
    this.bike.applyCustomization(s.ownedUpgrades, s.activeVehicleId);
    this.tractor.setState(s.tractorPos, s.tractorYaw);
    this.fleet.applyCustomizations(s.vehicleColors, s.vehicleHealth, s.vehicleEnergy);
    this.isRiding = s.isRiding;
    this.isDrivingTractor = s.isDrivingTractor;
    this.activeFleetVehicleId = s.activeFleetVehicleId ?? null;
    this.fleet.setActiveVehicle(this.activeFleetVehicleId);
    this.lastSpeedKmh = 0;
    this.fleetAltitude = 0;
    this.missionMoveAccum = 0;
    this.locationCheckTimer = 0;
    this.clearInputs();
    this.jumpJustPressed = false;
    this.interactJustPressed = false;
    this.strikeJustPressed = false;
    this.worldTimeHours = s.worldTimeHours;
    this.dayNumber = s.dayNumber;
    this.lastRewardMissionCount = s.missions.filter((m) => m.status === 'completed').length;
    this.lastRewardSideCount = s.sideMissions.filter((m) => m.status === 'completed').length;
    const pos = this.getActiveFocusPosition();
    const yaw = this.getActiveFocusYaw();
    this.camRig.snapBehind(pos, yaw, s.settings.cameraDistance);
  }

  public teleportPlayer(x: number, z: number, yaw = 0): void {
    this.isRiding = false;
    this.isDrivingTractor = false;
    this.activeFleetVehicleId = null;
    this.fleet.setActiveVehicle(null);
    this.player.setState(
      { x, y: groundHeightAt(x, z), z },
      yaw,
      this.player.health,
      this.player.stamina,
    );
    this.camRig.snapBehind(
      this.player.position,
      yaw,
      useGameStore.getState().settings.cameraDistance,
    );
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    void this.audio.unlockAudio();
    const state = useGameStore.getState();

    // Start from title with Enter/Space
    if (state.phase === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
      if (!state.settingsOpen && !state.creditsOpen) {
        e.preventDefault();
        state.startNewGame();
        return;
      }
    }

    // Pause / modal close with Escape or P
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (state.activeDialogue) {
        state.closeDialogue();
        return;
      }
      if (state.activeActivity) {
        state.closeActivity();
        return;
      }
      if (state.journalOpen) {
        state.setJournalOpen(false);
        return;
      }
      if (state.showroomOpen) {
        state.setShowroomOpen(false);
        return;
      }
      if (state.shopOpen) {
        state.setShopOpen(false);
        return;
      }
      if (state.fullMapOpen) {
        state.setFullMapOpen(false);
        return;
      }
      if (state.phase === 'playing') {
        state.setPhase('paused');
        this.clearInputs();
        return;
      } else if (state.phase === 'paused') {
        state.setPhase('playing');
        return;
      }
    }

    if (e.code === 'KeyM' && state.phase !== 'title') {
      state.updateSettings({ muted: !state.settings.muted });
      return;
    }

    if (state.phase !== 'playing') return;

    if (e.code === 'KeyJ' && !state.activeDialogue && !state.activeActivity) {
      e.preventDefault();
      state.setJournalOpen(!state.journalOpen);
      return;
    }

    if (e.code === 'KeyG' && !state.activeDialogue && !state.activeActivity) {
      e.preventDefault();
      state.setShowroomOpen(!state.showroomOpen);
      return;
    }

    if (state.activeDialogue && /^Digit[1-6]$/.test(e.code)) {
      const idx = Number(e.code.replace('Digit', '')) - 1;
      const choice = state.activeDialogue.choices[idx];
      if (choice) {
        e.preventDefault();
        state.selectDialogueChoice(choice.id);
      }
      return;
    }

    if (
      e.code === 'KeyC' &&
      !state.activeDialogue &&
      !state.journalOpen &&
      !state.shopOpen &&
      !state.showroomOpen &&
      !state.fullMapOpen
    ) {
      e.preventDefault();
      state.openActivity(state.activeActivity === 'photo_hunt' ? null : 'photo_hunt');
      return;
    }

    if (!this.keysHeld.has(e.code)) {
      if (e.code === 'Space') this.jumpJustPressed = true;
      if (e.code === 'KeyE') this.interactJustPressed = true;
      if (e.code === 'KeyF') this.strikeJustPressed = true;
    }
    this.keysHeld.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private onBlur = (): void => {
    this.clearInputs();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearInputs();
    }
  };

  private clearInputs(): void {
    this.keysHeld.clear();
    this.isPointerDragging = false;
    this.mobileMove.x = 0;
    this.mobileMove.y = 0;
    this.mobileSprint = false;
    this.mobileThrottle = 0;
    this.mobileAscend = false;
    this.mobileDescend = false;
    this.mobileHorn = false;
    this.mobileHandbrake = false;
    this.hornActive = false;
    this.audio.setHornActive(false);
    this.audio.updateSkidSound(false, 0);
    this.audio.updateMotorcycleEngine(0, {
      active: false,
      rpm: 0,
      rpmNorm: 0,
      throttleLoad: 0,
      speedKmh: 0,
    });
  }

  private onPointerDown = (e: PointerEvent): void => {
    void this.audio.unlockAudio();
    if (useGameStore.getState().phase !== 'playing') return;
    if (e.button === 0 || e.button === 2) {
      this.isPointerDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    const state = useGameStore.getState();
    if (state.phase !== 'playing' || state.activeDialogue || state.shopOpen || state.showroomOpen) return;

    if (document.pointerLockElement === this.renderer.domElement) {
      this.camRig.rotate(e.movementX, e.movementY, state.settings.mouseSensitivity);
    } else if (this.isPointerDragging) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.camRig.rotate(dx, dy, state.settings.mouseSensitivity);
    }
  };

  private onPointerUp = (): void => {
    this.isPointerDragging = false;
  };

  private onWheel = (e: WheelEvent): void => {
    const state = useGameStore.getState();
    if (state.phase !== 'playing') return;
    const nextDist = THREE.MathUtils.clamp(
      state.settings.cameraDistance + e.deltaY * 0.004,
      3.2,
      10.5,
    );
    state.updateSettings({ cameraDistance: Number(nextDist.toFixed(2)) });
  };

  // Public Mobile / UI Input Hooks
  public setMobileMove(x: number, y: number): void {
    this.mobileMove.x = THREE.MathUtils.clamp(x, -1, 1);
    this.mobileMove.y = THREE.MathUtils.clamp(y, -1, 1);
  }

  public setMobileSprint(active: boolean): void {
    this.mobileSprint = active;
  }

  public setMobileThrottle(value: number): void {
    this.mobileThrottle = THREE.MathUtils.clamp(value, -1, 1);
  }

  public setMobileAscend(active: boolean): void {
    this.mobileAscend = active;
  }

  public setMobileDescend(active: boolean): void {
    this.mobileDescend = active;
  }

  public setMobileHorn(active: boolean): void {
    void this.audio.unlockAudio();
    this.mobileHorn = active;
  }

  public setMobileHandbrake(active: boolean): void {
    this.mobileHandbrake = active;
  }

  public triggerMobileJump(): void {
    this.jumpJustPressed = true;
  }

  public triggerMobileInteract(): void {
    this.interactJustPressed = true;
  }

  public triggerMobileStrike(): void {
    this.strikeJustPressed = true;
  }

  public rotateCamera(dx: number, dy: number): void {
    const sens = useGameStore.getState().settings.mouseSensitivity;
    this.camRig.rotate(dx, dy, sens);
  }

  private spawnDust(x: number, y: number, z: number, vx: number, vz: number): void {
    const p = this.dustPool[this.dustCursor];
    this.dustCursor = (this.dustCursor + 1) % this.dustCount;
    p.x = x + (Math.random() - 0.5) * 0.25;
    p.y = y + 0.14;
    p.z = z + (Math.random() - 0.5) * 0.25;
    p.vx = vx + (Math.random() - 0.5) * 0.6;
    p.vy = 0.6 + Math.random() * 0.8;
    p.vz = vz + (Math.random() - 0.5) * 0.6;
    p.maxLife = 0.55;
    p.life = p.maxLife;
  }

  private updateDust(dt: number): void {
    for (let i = 0; i < this.dustCount; i++) {
      const p = this.dustPool[i];
      if (p.life > 0) {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const t = Math.max(0, p.life / p.maxLife);
        const s = (1 - t) * 1.4 + 0.25;
        _dummy.position.set(p.x, p.y, p.z);
        _dummy.scale.setScalar(s * t);
      } else {
        _dummy.position.set(0, -10, 0);
        _dummy.scale.setScalar(0.001);
      }
      _dummy.updateMatrix();
      this.dustMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.dustMesh.instanceMatrix.needsUpdate = true;
  }

  private getActiveCombatTargetId(state: ReturnType<typeof useGameStore.getState>): string | undefined {
    const activeMain = getActiveMission(state.missions);
    if (activeMain?.step.targetType === 'combat' && activeMain.step.targetId) {
      return activeMain.step.targetId;
    }
    const activeSide = getActiveSideMission(state.sideMissions, state.activeSideMissionId);
    if (activeSide?.step.targetType === 'combat' && activeSide.step.targetId) {
      return activeSide.step.targetId;
    }
    return undefined;
  }

  private handleStrike(): void {
    const state = useGameStore.getState();
    if (this.isRiding || this.isDrivingTractor || this.activeFleetVehicleId) return;

    const sacred = isInSacredZone(this.player.position.x, this.player.position.z);
    if (sacred) {
      state.showToast(
        'Peaceful Sacred Zone',
        `${sacred.name} — combat is disabled inside temple precincts.`,
        'gold',
      );
      return;
    }

    // Allow starting confrontation directly with F when standing near active combat NPC
    if (!state.combat.active) {
      const targetId = this.getActiveCombatTargetId(state);
      if (targetId) {
        const npc = this.npcs.actors.find((a) => a.def.id === targetId);
        if (npc && Math.hypot(npc.pos.x - this.player.position.x, npc.pos.z - this.player.position.z) <= 6.2) {
          state.startCombat(targetId);
          this.audio.playInteraction();
          return;
        }
      }
      return;
    }

    const enemyNpc = this.npcs.actors.find((a) => a.def.id === state.combat.enemyId);
    const dist = enemyNpc
      ? Math.hypot(enemyNpc.pos.x - this.player.position.x, enemyNpc.pos.z - this.player.position.z)
      : 99;
    this.player.triggerStrike();
    const res = state.playerStrike(dist, this.player.stamina);
    if (res.hit) {
      this.audio.playImpact(0.75);
      this.camRig.addTrauma(res.enemyDefeated ? 0.55 : 0.25);
    } else {
      this.audio.playJump();
    }
  }

  private getFleetInteractables() {
    return this.fleet.actors.map((a) => ({
      id: a.spec.id,
      name: a.spec.name,
      category: a.spec.category,
      x: a.position.x,
      z: a.position.z,
    }));
  }

  private handleInteract(): void {
    const state = useGameStore.getState();
    if (state.activeDialogue) {
      this.audio.playInteraction();
      state.advanceDialogue();
      return;
    }

    const bikeName =
      state.activeVehicleId === 'chambal_cruiser' ? 'Desi Bullet 500' : 'Rajdoot 350';
    const activeFleet = this.fleet.getActor(this.activeFleetVehicleId);
    const target = findNearestInteraction({
      playerX: this.player.position.x,
      playerZ: this.player.position.z,
      isRiding: this.isRiding,
      isDrivingTractor: this.isDrivingTractor,
      activeFleetVehicleId: this.activeFleetVehicleId,
      activeFleetVehicleName: activeFleet?.spec.name,
      activeFleetCategory: activeFleet?.spec.category,
      bikeX: this.bike.position.x,
      bikeZ: this.bike.position.z,
      bikeName,
      tractorX: this.tractor.position.x,
      tractorZ: this.tractor.position.z,
      fleetVehicles: this.getFleetInteractables(),
      activeCombatNpcId: this.getActiveCombatTargetId(state),
      inActiveCombat: state.combat.active,
      capturedLandmarks: state.capturedLandmarks,
      npcs: this.npcs.actors,
    });

    if (!target) return;
    this.audio.playInteraction();

    if (target.type === 'motorcycle') {
      const bikeSeatCfg = getVehicleSeatConfig(state.activeVehicleId);
      if (target.id === 'mount') {
        this.isRiding = true;
        this.isDrivingTractor = false;
        this.activeFleetVehicleId = null;
        this.fleet.setActiveVehicle(null);
        this.camRig.yaw = getCameraBehindVehicleYaw(this.bike.yaw, bikeSeatCfg.forwardAxis);
      } else {
        this.isRiding = false;
        const safeExit = computeSafeExitPosition({
          vehicleX: this.bike.position.x,
          vehicleZ: this.bike.position.z,
          vehicleYaw: this.bike.yaw,
          seatConfig: bikeSeatCfg,
          obstacles: this.obstacles,
          worldHalfLimit: WORLD_BOUNDS.playableHalfSize,
          waterSeason: state.settings.waterSeason,
          sampleGroundY: groundHeightAt,
        });
        this.player.setState(safeExit, this.bike.yaw, this.player.health, this.player.stamina);
      }
    } else if (target.type === 'tractor') {
      const tractorSeatCfg = getVehicleSeatConfig('swaraj_tractor');
      if (target.id === 'mount_tractor') {
        this.isDrivingTractor = true;
        this.isRiding = false;
        this.activeFleetVehicleId = null;
        this.fleet.setActiveVehicle(null);
        this.camRig.yaw = getCameraBehindVehicleYaw(this.tractor.yaw, tractorSeatCfg.forwardAxis);
      } else {
        this.isDrivingTractor = false;
        const safeExit = computeSafeExitPosition({
          vehicleX: this.tractor.position.x,
          vehicleZ: this.tractor.position.z,
          vehicleYaw: this.tractor.yaw,
          seatConfig: tractorSeatCfg,
          obstacles: this.obstacles,
          worldHalfLimit: WORLD_BOUNDS.playableHalfSize,
          waterSeason: state.settings.waterSeason,
          sampleGroundY: groundHeightAt,
        });
        this.player.setState(safeExit, this.tractor.yaw, this.player.health, this.player.stamina);
      }
    } else if (target.type === 'fleet') {
      if (target.id === 'dismount_fleet') {
        const current = this.fleet.getActor(this.activeFleetVehicleId);
        if (current) {
          if (current.spec.category === 'air' && current.altitudeAboveGround > 4.5) {
            state.showToast(
              'Descend First',
              'Hold V or Ctrl to descend near the ground before exiting aircraft.',
              'gold',
            );
            return;
          }
          const seatCfg = getVehicleSeatConfig(current.spec.id);
          const playerFacingYaw = getCameraBehindVehicleYaw(current.yaw, seatCfg.forwardAxis);
          if (current.spec.category === 'water') {
            // Safely place disembarking passenger onto nearest bank instead of deep channel
            const center = yamunaCenterX(current.position.z);
            const outX = current.position.x >= center ? center + 32 : center - 32;
            const outZ = current.position.z;
            this.player.setState(
              { x: outX, y: groundHeightAt(outX, outZ), z: outZ },
              playerFacingYaw,
              this.player.health,
              this.player.stamina,
            );
          } else {
            const safeExit = computeSafeExitPosition({
              vehicleX: current.position.x,
              vehicleZ: current.position.z,
              vehicleYaw: current.yaw,
              seatConfig: seatCfg,
              obstacles: this.obstacles,
              worldHalfLimit: BRAJ_WORLD_BOUNDS.playableHalfSize,
              waterSeason: state.settings.waterSeason,
              sampleGroundY: groundHeightAt,
            });
            this.player.setState(safeExit, playerFacingYaw, this.player.health, this.player.stamina);
          }
        }
        this.activeFleetVehicleId = null;
        this.fleetAltitude = 0;
        this.fleet.setActiveVehicle(null);
      } else {
        const actor = this.fleet.getActor(target.id);
        if (actor) {
          this.activeFleetVehicleId = actor.spec.id;
          this.isRiding = false;
          this.isDrivingTractor = false;
          this.fleet.setActiveVehicle(actor.spec.id);
          const seatCfg = getVehicleSeatConfig(actor.spec.id);
          this.camRig.yaw = getCameraBehindVehicleYaw(actor.yaw, seatCfg.forwardAxis);
          if (actor.spec.category === 'air') {
            state.showToast(
              actor.spec.name,
              actor.spec.id === 'pushpak_airplane'
                ? 'Accelerate (W) along the runway, then hold Space to climb! V/Ctrl descends.'
                : 'Hold Space to lift off, W/S to fly, A/D to steer, V/Ctrl to descend.',
              'gold',
            );
          }
        }
      }
    } else if (target.type === 'showroom') {
      state.setShowroomOpen(true);
    } else if (target.type === 'fuel_rest') {
      const pt = FUEL_AND_REST_POINTS.find((p) => p.id === target.id);
      if (pt?.kind === 'fuel') {
        const targetVehId = this.activeFleetVehicleId ?? state.activeVehicleId;
        const res = state.refuelRepairVehicle(targetVehId, true);
        if (res.ok) {
          const actor = this.fleet.getActor(targetVehId);
          if (actor) {
            actor.energyPct = 100;
            actor.healthPct = 100;
          }
        }
      } else {
        this.player.health = 100;
        this.player.stamina = 100;
        state.applyConsumableRestore(100, 100);
        state.showToast('Refreshed at Rest Stop', 'Health & Stamina restored to 100%.', 'green');
      }
    } else if (target.type === 'combat') {
      const sacred = isInSacredZone(this.player.position.x, this.player.position.z);
      if (sacred) {
        state.showToast(
          'Peaceful Sacred Zone',
          `${sacred.name} — violence is not permitted inside sacred grounds.`,
          'gold',
        );
        return;
      }
      if (!state.combat.active) {
        state.startCombat(target.id);
      } else {
        this.handleStrike();
      }
    } else if (target.type === 'activity') {
      if (target.id === 'time_trial' || target.id === 'street_race') {
        state.startRace(target.id);
      } else if (
        target.id === 'cricket' ||
        target.id === 'kite' ||
        target.id === 'tea_brew' ||
        target.id === 'photo_hunt'
      ) {
        state.openActivity(target.id);
      }
    } else if (target.type === 'npc') {
      const work = this.npcs.getActorWorkSummary(target.id);
      state.openDialogue(
        target.id,
        work?.stepLabel && work?.hindiStepLabel
          ? { label: work.stepLabel, hindiLabel: work.hindiStepLabel }
          : null,
      );
    }
  }

  private stepSimulation(dt: number): void {
    const state = useGameStore.getState();
    const isPlaying = state.phase === 'playing';
    this.elapsedSec += dt;
    const modalBlocking = Boolean(
      state.activeDialogue ||
        state.shopOpen ||
        state.showroomOpen ||
        state.fullMapOpen ||
        state.journalOpen ||
        state.activeActivity,
    );

    // Hydrate progressive non-critical environment tasks incrementally without blocking frame 0
    this.assetManager.flushProgressiveStep(2);

    // Animate temple flag
    this.world.templeFlag.rotation.y = Math.sin(performance.now() * 0.004) * 0.25;

    if (state.phase === 'title') {
      this.worldTimeHours = (this.worldTimeHours + dt * 0.05) % 24;
      const isNightTitle = this.worldTimeHours < 6 || this.worldTimeHours >= 18.25;
      this.dayNight.update(
        this.worldTimeHours,
        state.settings.weather,
        -2,
        -12,
        dt,
        state.settings.graphicsQuality,
      );
      this.world.updateWorldSystems(
        this.elapsedSec,
        -2,
        -12,
        isNightTitle,
        state.settings.waterSeason,
        state.settings.graphicsQuality,
      );
      this.npcs.update(dt, this.player.position, undefined, undefined, this.worldTimeHours);
      this.camRig.updateTitleOrbit(dt);
      return;
    }

    if (!isPlaying) {
      // Silence continuous vehicle loops cleanly when paused
      this.audio.setHornActive(false);
      this.audio.updateSkidSound(false, 0);
      this.audio.updateMotorcycleEngine(0, {
        active: false,
        rpm: 0,
        rpmNorm: 0,
        throttleLoad: 0,
        speedKmh: 0,
      });
      const isNightPaused = this.worldTimeHours < 6 || this.worldTimeHours >= 18.25;
      this.dayNight.update(
        this.worldTimeHours,
        state.settings.weather,
        this.player.position.x,
        this.player.position.z,
        0,
        state.settings.graphicsQuality,
      );
      this.world.updateWorldSystems(
        this.elapsedSec,
        this.player.position.x,
        this.player.position.z,
        isNightPaused,
        state.settings.waterSeason,
        state.settings.graphicsQuality,
      );
      return;
    }

    // Advance in-game clock (24 mins per real min * timeSpeed)
    this.worldTimeHours += dt * (24 / 60) * 0.1 * state.settings.timeSpeed;
    if (this.worldTimeHours >= 24) {
      this.worldTimeHours -= 24;
      this.dayNumber += 1;
    }

    // Handle Interaction & Combat Strike edge triggers
    if (this.interactJustPressed) {
      this.interactJustPressed = false;
      if (
        !state.shopOpen &&
        !state.showroomOpen &&
        !state.fullMapOpen &&
        !state.journalOpen &&
        !state.activeActivity
      ) {
        this.handleInteract();
      }
    }

    if (this.strikeJustPressed) {
      this.strikeJustPressed = false;
      if (!modalBlocking) {
        this.handleStrike();
      }
    }

    // Gather movement input
    let moveX = this.mobileMove.x;
    let moveY = this.mobileMove.y;
    if (!modalBlocking) {
      if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) moveX -= 1;
      if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) moveX += 1;
      if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) moveY += 1;
      if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) moveY -= 1;
    } else {
      moveX = 0;
      moveY = 0;
    }
    moveX = THREE.MathUtils.clamp(moveX, -1, 1);
    moveY = THREE.MathUtils.clamp(moveY, -1, 1);

    const sprintHeld =
      !modalBlocking &&
      (this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight') || this.mobileSprint);

    const jumpTriggered = !modalBlocking && this.jumpJustPressed;
    this.jumpJustPressed = false;

    const ascendHeld = !modalBlocking && (this.keysHeld.has('Space') || this.mobileAscend);
    const descendHeld =
      !modalBlocking &&
      (this.keysHeld.has('ControlLeft') ||
        this.keysHeld.has('ControlRight') ||
        this.keysHeld.has('KeyV') ||
        this.mobileDescend);

    const isNight = this.worldTimeHours < 6 || this.worldTimeHours >= 18.25;
    const waterSeason = state.settings.waterSeason;
    const inMotorVehicle = this.isRiding || this.isDrivingTractor || Boolean(this.activeFleetVehicleId);
    const hornRequested = !modalBlocking && inMotorVehicle && (this.keysHeld.has('KeyH') || this.mobileHorn);
    const hornTone: 'bike' | 'heavy' = this.isDrivingTractor ? 'heavy' : 'bike';
    this.hornActive = hornRequested;
    this.audio.setHornActive(hornRequested, hornTone);

    let stepDistMoved = 0;

    if (this.isRiding) {
      const throttle = Math.abs(this.mobileThrottle) > 0.05 ? this.mobileThrottle : moveY;
      const bikeHandbrake = !modalBlocking && (this.keysHeld.has('Space') || this.mobileHandbrake);
      const bikeRes = this.bike.update(
        dt,
        { throttle, steer: moveX, handbrake: bikeHandbrake },
        true,
        isNight,
        state.ownedUpgrades,
        state.activeVehicleId,
        this.obstacles,
        (impactSpeed) => {
          this.camRig.addTrauma(Math.min(0.65, impactSpeed * 0.05));
          this.audio.playImpact(impactSpeed * 0.12);
          if (impactSpeed > 4.5) {
            this.lastCrashPos = { x: this.bike.position.x, z: this.bike.position.z };
            this.lastCrashTimer = 2.4;
          }
        },
        waterSeason,
      );
      this.tractor.update(dt, { throttle: 0, steer: 0 }, false, this.obstacles, waterSeason);
      this.fleet.update(
        dt,
        this.elapsedSec,
        { throttle: 0, steer: 0, ascend: false, descend: false },
        this.bike.position,
        this.obstacles,
        waterSeason,
      );
      this.lastSpeedKmh = bikeRes.speedKmh;
      this.lastBikeGear = bikeRes.gear;
      this.lastBikeRpmPct = Math.round(bikeRes.rpmNorm * 100);
      this.fleetAltitude = 0;
      stepDistMoved = bikeRes.distanceMoved;
      const bikeSeatPose = this.bike.getRiderSeatWorldPose(this.seatWorldPos, this.seatWorldQuat);
      this.player.syncVehicleSeatPose(
        this.seatWorldPos,
        this.seatWorldQuat,
        getVehicleSeatConfig(state.activeVehicleId).posture,
        { steerAngle: bikeSeatPose.steerAngle, visible: true },
      );
      this.audio.updateMotorcycleEngine(dt, {
        active: true,
        rpm: bikeRes.rpm,
        rpmNorm: bikeRes.rpmNorm,
        throttleLoad: bikeRes.throttleLoad,
        speedKmh: bikeRes.speedKmh,
        isCruiser: state.activeVehicleId === 'chambal_cruiser',
      });
      if (bikeRes.gearChanged) {
        this.audio.playGearShift(bikeRes.gearChanged);
      }
      this.audio.updateSkidSound(bikeRes.skidIntensity > 0.12, bikeRes.skidIntensity);

      if (bikeRes.speedKmh > 12 || bikeRes.isDrifting) {
        this.dustSpawnTimer += dt;
        const dustInterval = bikeRes.isDrifting ? 0.035 : 0.08;
        if (this.dustSpawnTimer > dustInterval) {
          this.dustSpawnTimer = 0;
          this.spawnDust(
            this.bike.position.x,
            this.bike.position.y,
            this.bike.position.z,
            Math.sin(this.bike.yaw) * 1.4,
            Math.cos(this.bike.yaw) * 1.4,
          );
        }
      }
    } else if (this.isDrivingTractor) {
      this.audio.updateSkidSound(false, 0);
      this.bike.update(
        dt,
        { throttle: 0, steer: 0 },
        false,
        isNight,
        state.ownedUpgrades,
        state.activeVehicleId,
        this.obstacles,
        undefined,
        waterSeason,
      );
      const throttle = Math.abs(this.mobileThrottle) > 0.05 ? this.mobileThrottle : moveY;
      const tRes = this.tractor.update(dt, { throttle, steer: moveX }, true, this.obstacles, waterSeason);
      this.fleet.update(
        dt,
        this.elapsedSec,
        { throttle: 0, steer: 0, ascend: false, descend: false },
        this.tractor.position,
        this.obstacles,
        waterSeason,
      );
      this.lastSpeedKmh = tRes.speedKmh;
      this.lastBikeGear = 1;
      this.lastBikeRpmPct = Math.min(100, Math.round(tRes.speedKmh * 2.5));
      this.fleetAltitude = 0;
      stepDistMoved = tRes.distanceMoved;
      const tractorSeatPose = this.tractor.getRiderSeatWorldPose(
        this.seatWorldPos,
        this.seatWorldQuat,
      );
      this.player.syncVehicleSeatPose(this.seatWorldPos, this.seatWorldQuat, 'car_driver', {
        steerAngle: tractorSeatPose.steerAngle,
        visible: true,
      });
      this.audio.updateMotorcycleEngine(dt, {
        active: true,
        rpm: 900 + tRes.speedKmh * 75,
        rpmNorm: Math.min(1, tRes.speedKmh / 35),
        throttleLoad: Math.abs(throttle),
        speedKmh: tRes.speedKmh,
        isTractor: true,
      });
    } else if (this.activeFleetVehicleId) {
      this.audio.updateSkidSound(false, 0);
      this.bike.update(
        dt,
        { throttle: 0, steer: 0 },
        false,
        isNight,
        state.ownedUpgrades,
        state.activeVehicleId,
        this.obstacles,
        undefined,
        waterSeason,
      );
      this.tractor.update(dt, { throttle: 0, steer: 0 }, false, this.obstacles, waterSeason);
      const throttle = Math.abs(this.mobileThrottle) > 0.05 ? this.mobileThrottle : moveY;
      const fleetRes = this.fleet.update(
        dt,
        this.elapsedSec,
        { throttle, steer: moveX, ascend: ascendHeld, descend: descendHeld },
        this.player.position,
        this.obstacles,
        waterSeason,
        (impactSpeed) => {
          this.camRig.addTrauma(Math.min(0.6, impactSpeed * 0.04));
          this.audio.playImpact(impactSpeed * 0.1);
          if (impactSpeed > 4.0) {
            const actor = this.fleet.getActor(this.activeFleetVehicleId);
            if (actor) {
              this.lastCrashPos = { x: actor.position.x, z: actor.position.z };
              this.lastCrashTimer = 2.4;
            }
          }
        },
      );
      this.lastSpeedKmh = fleetRes.speedKmh;
      this.lastBikeGear = 1;
      this.lastBikeRpmPct = Math.min(100, Math.round(fleetRes.speedKmh * 1.4));
      this.fleetAltitude = fleetRes.altitude;
      this.fleetEnergyPct = fleetRes.energyPct;
      stepDistMoved = fleetRes.distanceMoved;

      const actor = this.fleet.getActor(this.activeFleetVehicleId);
      if (actor) {
        const seatPose = this.fleet.getRiderSeatWorldPose(
          actor,
          this.seatWorldPos,
          this.seatWorldQuat,
        );
        this.player.syncVehicleSeatPose(this.seatWorldPos, this.seatWorldQuat, seatPose.posture, {
          pedalPhase: seatPose.pedalPhase,
          steerAngle: seatPose.steerAngle,
          visible: true,
        });
        const powered = actor.spec.energyType === 'fuel' || actor.spec.energyType === 'avgas';
        this.audio.updateMotorcycleEngine(dt, {
          active: powered,
          rpm: 1100 + fleetRes.speedKmh * 52,
          rpmNorm: Math.min(1, fleetRes.speedKmh / 90),
          throttleLoad: Math.abs(throttle),
          speedKmh: fleetRes.speedKmh,
          isCruiser: actor.spec.category === 'four_wheeler',
        });
      }
    } else {
      this.audio.updateSkidSound(false, 0);
      this.audio.updateMotorcycleEngine(dt, {
        active: false,
        rpm: 0,
        rpmNorm: 0,
        throttleLoad: 0,
        speedKmh: 0,
      });
      this.bike.update(
        dt,
        { throttle: 0, steer: 0 },
        false,
        isNight,
        state.ownedUpgrades,
        state.activeVehicleId,
        this.obstacles,
        undefined,
        waterSeason,
      );
      this.tractor.update(dt, { throttle: 0, steer: 0 }, false, this.obstacles, waterSeason);
      this.fleet.update(
        dt,
        this.elapsedSec,
        { throttle: 0, steer: 0, ascend: false, descend: false },
        this.player.position,
        this.obstacles,
        waterSeason,
      );
      this.lastSpeedKmh = 0;
      this.lastBikeGear = 1;
      this.lastBikeRpmPct = 0;
      this.fleetAltitude = 0;

      const jumpHeld = !modalBlocking && this.keysHeld.has('Space');
      const footRes = this.player.updateOnFoot(
        dt,
        {
          moveX,
          moveY,
          sprint: sprintHeld,
          jumpJustPressed: jumpTriggered,
          jumpHeld,
          cameraYaw: this.camRig.yaw,
        },
        this.obstacles,
        () => this.audio.playJump(),
        () => this.audio.playFootstep(),
        waterSeason,
        (impact) => this.audio.playLand(impact),
      );
      stepDistMoved = footRes.distanceMoved;

      if (sprintHeld && footRes.distanceMoved > 0.08) {
        this.dustSpawnTimer += dt;
        if (this.dustSpawnTimer > 0.15) {
          this.dustSpawnTimer = 0;
          this.spawnDust(this.player.position.x, this.player.position.y, this.player.position.z, 0, 0);
        }
      }
    }

    this.updateDust(dt);

    // Combat & Boss Encounter Simulation
    if (state.combat.active && state.combat.enemyId) {
      const enemyNpc = this.npcs.actors.find((a) => a.def.id === state.combat.enemyId);
      const distToEnemy = enemyNpc
        ? Math.hypot(enemyNpc.pos.x - this.player.position.x, enemyNpc.pos.z - this.player.position.z)
        : 99;
      const combatStep = state.tickCombat(dt, distToEnemy, this.player.isAirborne());
      if (combatStep.playerDamageTaken > 0) {
        this.player.health = Math.max(25, this.player.health - combatStep.playerDamageTaken);
        this.camRig.addTrauma(0.45);
        this.audio.playImpact(0.5);
      }
    }

    // Active Checkpoint Race Simulation
    if (state.race.active) {
      const focusForRace = this.getActiveFocusPosition();
      const cp = state.race.checkpoints[state.race.checkpointIndex];
      if (cp) {
        this.checkpointRing.visible = true;
        this.checkpointRing.position.set(cp.x, groundHeightAt(cp.x, cp.z) + 2.4, cp.z);
        this.checkpointRing.rotation.y += dt * 1.8;
      } else {
        this.checkpointRing.visible = false;
      }
      const raceRes = state.tickRace(dt, focusForRace.x, focusForRace.z);
      if (raceRes.checkpointReached) {
        this.audio.playRewardChime();
      }
    } else {
      this.checkpointRing.visible = false;
    }

    // Update Active Mission Waypoint Beacon & NPCs
    const activeMain = getActiveMission(state.missions);
    const activeSide = getActiveSideMission(state.sideMissions, state.activeSideMissionId);
    const trackedStep = activeSide?.step ?? activeMain?.step;
    const activeTargetNpcId =
      trackedStep?.targetType === 'npc' || trackedStep?.targetType === 'combat'
        ? trackedStep.targetId
        : undefined;
    const targetPos = trackedStep?.targetPos;
    if (targetPos) {
      this.world.questBeacon.visible = true;
      this.world.questBeacon.position.set(
        targetPos.x,
        Math.max(getWaterSurfaceY(waterSeason), groundHeightAt(targetPos.x, targetPos.z)),
        targetPos.z,
      );
      this.world.questBeacon.rotation.y += dt * 1.4;
    } else {
      this.world.questBeacon.visible = false;
    }

    if (this.lastCrashTimer > 0) {
      this.lastCrashTimer = Math.max(0, this.lastCrashTimer - dt);
      if (this.lastCrashTimer <= 0) this.lastCrashPos = null;
    }
    if (this.workSfxCooldown > 0) {
      this.workSfxCooldown = Math.max(0, this.workSfxCooldown - dt);
    }

    const activePlayerSpeed =
      this.isRiding || this.isDrivingTractor || Boolean(this.activeFleetVehicleId)
        ? this.lastSpeedKmh / 3.6
        : dt > 0.001
          ? stepDistMoved / dt
          : 0;
    this.lastPlayerSpeed = activePlayerSpeed;

    const latestDlg = state.activeDialogue;
    const latestDlgLine = latestDlg
      ? latestDlg.lines[Math.min(latestDlg.lineIndex, Math.max(0, latestDlg.lines.length - 1))]
      : null;

    const vehicleAvoidPoints = [
      { id: 'bike', x: this.bike.position.x, z: this.bike.position.z, speedKmh: this.isRiding ? this.lastSpeedKmh : 0 },
      { id: 'tractor', x: this.tractor.position.x, z: this.tractor.position.z, speedKmh: this.isDrivingTractor ? this.lastSpeedKmh : 0 },
      ...this.fleet.actors.map((fv) => ({
        id: fv.spec.id,
        x: fv.position.x,
        z: fv.position.z,
        speedKmh: fv.spec.id === this.activeFleetVehicleId ? this.lastSpeedKmh : 0,
      })),
    ];

    const latestCombat = useGameStore.getState().combat;
    this.npcs.update(
      dt,
      this.player.position,
      activeTargetNpcId,
      latestDlg?.npc.id,
      this.worldTimeHours,
      npcVoiceManager.getSnapshot(),
      {
        active: latestCombat.active,
        enemyId: latestCombat.enemyId,
        shockwaveActive: latestCombat.shockwaveActive,
        shockwaveRadius: latestCombat.shockwaveRadius,
        defeated: latestCombat.defeated,
      },
      this.hornActive,
      {
        obstacles: this.obstacles,
        vehicles: vehicleAvoidPoints,
        playerSpeed: this.lastPlayerSpeed,
        recentCrashPos: this.lastCrashPos,
        reputationXp: state.reputationXp,
        crowdDensity: state.settings.crowdDensity,
        dialogueCue:
          latestDlg && latestDlgLine
            ? {
                npcId: latestDlg.npc.id,
                gesture: latestDlgLine.gesture,
                expression: latestDlgLine.expression,
                lookTarget: latestDlgLine.lookTarget,
              }
            : null,
        onWorkSfx: (ev) => {
          if (this.workSfxCooldown <= 0) {
            this.workSfxCooldown = 1.6;
            this.audio.playWorkSfx(ev.kind, ev.gain);
          }
        },
      },
    );

    // Mission progression & regional discovery checks
    this.missionMoveAccum += stepDistMoved;
    if (this.missionMoveAccum >= 0.5) {
      const delta = this.missionMoveAccum;
      this.missionMoveAccum = 0;
      state.dispatchMissionEvent({
        type: 'move',
        distanceDelta: delta,
        isRiding: this.isRiding || Boolean(this.activeFleetVehicleId),
        isTractor: this.isDrivingTractor,
        x: this.player.position.x,
        z: this.player.position.z,
      });
    }
    this.locationCheckTimer += dt;
    if (this.locationCheckTimer >= 0.25) {
      this.locationCheckTimer = 0;
      state.dispatchMissionEvent({
        type: 'location',
        x: this.player.position.x,
        z: this.player.position.z,
      });
      const currentRegion = getRegionAt(this.player.position.x, this.player.position.z);
      if (!state.discoveredRegions.includes(currentRegion)) {
        state.discoverRegion(currentRegion);
      }
    }

    // Update lighting, streaming world chunks & camera
    const focusPos = this.getActiveFocusPosition();
    const activeFleetActor = this.fleet.getActor(this.activeFleetVehicleId);
    const inAnyVehicle = this.isRiding || this.isDrivingTractor || Boolean(activeFleetActor);
    const extraCamDist =
      activeFleetActor?.spec.category === 'air'
        ? 5.5
        : activeFleetActor?.spec.category === 'four_wheeler' ||
            activeFleetActor?.spec.category === 'water'
          ? 2.2
          : 0;
    const anchorHeight = activeFleetActor?.spec.category === 'air' ? 1.85 : 1.35;

    this.dayNight.update(
      this.worldTimeHours,
      state.settings.weather,
      focusPos.x,
      focusPos.z,
      dt,
      state.settings.graphicsQuality,
    );
    this.world.updateWorldSystems(
      this.elapsedSec,
      focusPos.x,
      focusPos.z,
      isNight,
      waterSeason,
      state.settings.graphicsQuality,
    );
    const activeTargetYaw = this.getActiveFocusYaw();
    this.camRig.updateFollow(
      dt,
      focusPos,
      state.settings.cameraDistance,
      this.lastSpeedKmh,
      inAnyVehicle,
      this.world.cameraOccluders,
      extraCamDist,
      anchorHeight,
      activeTargetYaw,
      this.isRiding ? this.bike.leanAngle : 0,
    );

    // Throttled HUD telemetry sync (~10Hz)
    this.telemetryTimer += dt;
    if (this.telemetryTimer >= 0.1) {
      this.telemetryTimer = 0;
      const latestState = useGameStore.getState();
      const bikeName =
        latestState.activeVehicleId === 'chambal_cruiser' ? 'Desi Bullet 500' : 'Rajdoot 350';
      const target = modalBlocking
        ? null
        : findNearestInteraction({
            playerX: this.player.position.x,
            playerZ: this.player.position.z,
            isRiding: this.isRiding,
            isDrivingTractor: this.isDrivingTractor,
            activeFleetVehicleId: this.activeFleetVehicleId,
            activeFleetVehicleName: activeFleetActor?.spec.name,
            activeFleetCategory: activeFleetActor?.spec.category,
            bikeX: this.bike.position.x,
            bikeZ: this.bike.position.z,
            bikeName,
            tractorX: this.tractor.position.x,
            tractorZ: this.tractor.position.z,
            fleetVehicles: this.getFleetInteractables(),
            activeCombatNpcId: this.getActiveCombatTargetId(latestState),
            inActiveCombat: latestState.combat.active,
            capturedLandmarks: latestState.capturedLandmarks,
            npcs: this.npcs.actors,
          });

      const sacredZone = isInSacredZone(this.player.position.x, this.player.position.z);

      latestState.syncTelemetry({
        playerPos: {
          x: Number(this.player.position.x.toFixed(2)),
          y: Number(this.player.position.y.toFixed(2)),
          z: Number(this.player.position.z.toFixed(2)),
        },
        playerYaw: this.player.yaw,
        health: Math.round(this.player.health),
        stamina: Math.round(this.player.stamina),
        worldTimeHours: this.worldTimeHours,
        dayNumber: this.dayNumber,
        region: getRegionAt(this.player.position.x, this.player.position.z),
        district: getDistrictAt(this.player.position.x, this.player.position.z),
        sacredZoneName: sacredZone?.name ?? null,
        isRiding: this.isRiding,
        isDrivingTractor: this.isDrivingTractor,
        activeFleetVehicleId: this.activeFleetVehicleId,
        fleetAltitude: this.fleetAltitude,
        fleetEnergyPct: this.fleetEnergyPct,
        speedKmh: this.lastSpeedKmh,
        vehicleGear: this.lastBikeGear,
        vehicleRpmPct: this.lastBikeRpmPct,
        hornActive: this.hornActive,
        motorcyclePos: {
          x: Number(this.bike.position.x.toFixed(2)),
          y: Number(this.bike.position.y.toFixed(2)),
          z: Number(this.bike.position.z.toFixed(2)),
        },
        motorcycleYaw: this.bike.yaw,
        tractorPos: {
          x: Number(this.tractor.position.x.toFixed(2)),
          y: Number(this.tractor.position.y.toFixed(2)),
          z: Number(this.tractor.position.z.toFixed(2)),
        },
        tractorYaw: this.tractor.yaw,
        interactionTarget: target,
      });
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.stepSimulation(dt);
    this.renderer.render(this.scene, this.camRig.camera);
    this.scheduleNextTick();
  };

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 240);
    this.camRig.resize(w / h);
    this.renderer.setSize(w, h);
    this.renderer.render(this.scene, this.camRig.camera);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.unsubscribeStore();
    this.resizeObserver.disconnect();

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.removeEventListener('wheel', this.onWheel);

    npcVoiceManager.stop();
    npcVoiceManager.attachAudioEngine(null);
    this.dustMesh.geometry.dispose();
    (this.dustMesh.material as THREE.Material).dispose();
    this.checkpointRing.geometry.dispose();
    (this.checkpointRing.material as THREE.Material).dispose();
    this.player.dispose();
    this.bike.dispose();
    this.tractor.dispose();
    this.fleet.dispose();
    this.npcs.dispose();
    this.world.dispose();
    this.assetManager.dispose();
    this.dayNight.dispose();
    this.textures.dispose();
    this.audio.dispose();
    this.envRenderTarget.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

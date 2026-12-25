import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BUILDINGS } from '../../config/worldData';
import { useGameStore } from '../../store/gameStore';
import { AssetManager } from '../assets/AssetManager';
import { AudioEngine } from '../audio/audioEngine';
import { ThirdPersonCamera } from '../camera/thirdPersonCamera';
import { DayNightSystem } from '../environment/dayNightSystem';
import { findNearestInteraction } from '../interaction/interactionSystem';
import { getActiveMission } from '../missions/missionLogic';
import { NpcManager } from '../npc/npcManager';
import { buildingsToBoxObstacles, getDistrictAt, groundHeightAt } from '../physics/collisionMath';
import { PlayerController } from '../player/playerController';
import { MotorcycleController } from '../vehicles/motorcycleController';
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
  private npcs: NpcManager;
  private audio = new AudioEngine();
  private envRenderTarget: THREE.WebGLRenderTarget;

  private obstacles = buildingsToBoxObstacles(BUILDINGS);
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private lastTimestamp = performance.now();

  // Simulation time & telemetry throttle
  private worldTimeHours = 9.25;
  private dayNumber = 1;
  private isRiding = false;
  private lastSpeedKmh = 0;
  private telemetryTimer = 0;
  private missionMoveAccum = 0;
  private locationCheckTimer = 0;
  private lastRewardMissionCount = 0;

  // Input state
  private keysHeld = new Set<string>();
  private jumpJustPressed = false;
  private interactJustPressed = false;
  private isPointerDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private mobileMove = { x: 0, y: 0 };
  private mobileSprint = false;
  private mobileThrottle = 0;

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

    this.bike = new MotorcycleController(this.textures.contactShadowMap);
    this.scene.add(this.bike.group);

    this.npcs = new NpcManager(this.textures.contactShadowMap);
    this.scene.add(this.npcs.root);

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

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camRig.camera);
    }

    // Listen to store transitions (New Game / Load Game / Consumables)
    this.unsubscribeStore = useGameStore.subscribe((state, prevState) => {
      this.audio.setSettings(state.settings.muted, state.settings.masterVolume);
      this.bike.applyCustomization(state.ownedUpgrades, state.activeVehicleId);

      if (state.health > prevState.health) {
        this.player.health = state.health;
      }
      if (state.stamina > prevState.stamina + 5) {
        this.player.stamina = state.stamina;
      }

      // Reward chime when mission completes
      const completedCount = state.missions.filter((m) => m.status === 'completed').length;
      if (completedCount > this.lastRewardMissionCount) {
        this.lastRewardMissionCount = completedCount;
        this.audio.playRewardChime();
      } else if (completedCount < this.lastRewardMissionCount) {
        this.lastRewardMissionCount = completedCount;
      }

      // Clear lingering keyboard/mobile inputs whenever an overlay modal opens
      if (
        (state.activeDialogue && !prevState.activeDialogue) ||
        (state.shopOpen && !prevState.shopOpen) ||
        (state.fullMapOpen && !prevState.fullMapOpen)
      ) {
        this.clearInputs();
      }

      if (state.phase === 'playing' && this.lastKnownPhase === 'title') {
        this.pullFromStoreState();
        this.camRig.snapBehind(
          this.isRiding ? this.bike.position : this.player.position,
          this.isRiding ? this.bike.yaw : this.player.yaw,
          state.settings.cameraDistance,
        );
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

  public pullFromStoreState(): void {
    const s = useGameStore.getState();
    this.player.setState(s.playerPos, s.playerYaw, s.health, s.stamina);
    this.bike.setState(s.motorcyclePos, s.motorcycleYaw);
    this.bike.applyCustomization(s.ownedUpgrades, s.activeVehicleId);
    this.isRiding = s.isRiding;
    this.lastSpeedKmh = 0;
    this.missionMoveAccum = 0;
    this.locationCheckTimer = 0;
    this.clearInputs();
    this.jumpJustPressed = false;
    this.interactJustPressed = false;
    this.worldTimeHours = s.worldTimeHours;
    this.dayNumber = s.dayNumber;
    this.lastRewardMissionCount = s.missions.filter((m) => m.status === 'completed').length;
    this.camRig.snapBehind(
      this.isRiding ? this.bike.position : this.player.position,
      this.isRiding ? this.bike.yaw : this.player.yaw,
      s.settings.cameraDistance,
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
    const state = useGameStore.getState();

    // Start from title with Enter/Space
    if (state.phase === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
      if (!state.settingsOpen && !state.creditsOpen) {
        e.preventDefault();
        state.startNewGame();
        return;
      }
    }

    // Pause toggle with Escape or P
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (state.activeDialogue) {
        state.closeDialogue();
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

    if (!this.keysHeld.has(e.code)) {
      if (e.code === 'Space') this.jumpJustPressed = true;
      if (e.code === 'KeyE') this.interactJustPressed = true;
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
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (useGameStore.getState().phase !== 'playing') return;
    if (e.button === 0 || e.button === 2) {
      this.isPointerDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    const state = useGameStore.getState();
    if (state.phase !== 'playing' || state.activeDialogue || state.shopOpen) return;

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

  public triggerMobileJump(): void {
    this.jumpJustPressed = true;
  }

  public triggerMobileInteract(): void {
    this.interactJustPressed = true;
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

  private handleInteract(): void {
    const state = useGameStore.getState();
    if (state.activeDialogue) {
      this.audio.playInteraction();
      state.advanceDialogue();
      return;
    }

    const bikeName =
      state.activeVehicleId === 'chambal_cruiser' ? 'Desi Bullet 500' : 'Rajdoot 350';
    const target = findNearestInteraction({
      playerX: this.player.position.x,
      playerZ: this.player.position.z,
      isRiding: this.isRiding,
      bikeX: this.bike.position.x,
      bikeZ: this.bike.position.z,
      bikeName,
      npcs: this.npcs.actors,
    });

    if (!target) return;
    this.audio.playInteraction();

    if (target.type === 'motorcycle') {
      if (target.id === 'mount') {
        this.isRiding = true;
        this.camRig.yaw = this.bike.yaw;
      } else {
        this.isRiding = false;
        // Step off cleanly to the left side of motorcycle
        const leftX = Math.cos(this.bike.yaw) * -1.15;
        const leftZ = -Math.sin(this.bike.yaw) * -1.15;
        this.player.position.set(
          this.bike.position.x + leftX,
          groundHeightAt(this.bike.position.x + leftX, this.bike.position.z + leftZ),
          this.bike.position.z + leftZ,
        );
        this.player.syncTransform();
      }
    } else if (target.type === 'npc') {
      state.openDialogue(target.id);
    }
  }

  private stepSimulation(dt: number): void {
    const state = useGameStore.getState();
    const isPlaying = state.phase === 'playing';
    const modalBlocking = Boolean(state.activeDialogue || state.shopOpen || state.fullMapOpen);

    // Hydrate progressive non-critical environment tasks incrementally without blocking frame 0
    this.assetManager.flushProgressiveStep(2);

    // Animate temple flag
    this.world.templeFlag.rotation.y = Math.sin(performance.now() * 0.004) * 0.25;

    if (state.phase === 'title') {
      this.worldTimeHours = (this.worldTimeHours + dt * 0.05) % 24;
      this.dayNight.update(this.worldTimeHours, state.settings.weather, -2, -12, dt);
      this.npcs.update(dt, this.player.position);
      this.camRig.updateTitleOrbit(dt);
      return;
    }

    if (!isPlaying) {
      // Paused: keep world lit & still
      this.dayNight.update(
        this.worldTimeHours,
        state.settings.weather,
        this.player.position.x,
        this.player.position.z,
        0,
      );
      return;
    }

    // Advance in-game clock (24 mins per real min * timeSpeed)
    this.worldTimeHours += dt * (24 / 60) * 0.1 * state.settings.timeSpeed;
    if (this.worldTimeHours >= 24) {
      this.worldTimeHours -= 24;
      this.dayNumber += 1;
    }

    // Handle Interaction edge trigger even if dialogue is open (allows pressing E to advance dialogue)
    if (this.interactJustPressed) {
      this.interactJustPressed = false;
      if (!state.shopOpen && !state.fullMapOpen) {
        this.handleInteract();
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

    const isNight = this.worldTimeHours < 6 || this.worldTimeHours >= 18.25;

    let stepDistMoved = 0;

    if (this.isRiding) {
      const throttle =
        Math.abs(this.mobileThrottle) > 0.05 ? this.mobileThrottle : moveY;
      const bikeRes = this.bike.update(
        dt,
        { throttle, steer: moveX },
        true,
        isNight,
        state.ownedUpgrades,
        state.activeVehicleId,
        this.obstacles,
        (impactSpeed) => {
          this.camRig.addTrauma(Math.min(0.65, impactSpeed * 0.05));
          this.audio.playImpact(impactSpeed * 0.12);
        },
      );
      this.lastSpeedKmh = bikeRes.speedKmh;
      stepDistMoved = bikeRes.distanceMoved;
      this.player.syncMountedPose(this.bike.position, this.bike.yaw, this.bike.leanAngle);
      this.audio.updateMotorcycleThump(dt, true, bikeRes.speedKmh);

      if (bikeRes.speedKmh > 12) {
        this.dustSpawnTimer += dt;
        if (this.dustSpawnTimer > 0.08) {
          this.dustSpawnTimer = 0;
          this.spawnDust(
            this.bike.position.x,
            this.bike.position.y,
            this.bike.position.z,
            Math.sin(this.bike.yaw) * 1.2,
            Math.cos(this.bike.yaw) * 1.2,
          );
        }
      }
    } else {
      // Update parked bike coasting
      this.bike.update(
        dt,
        { throttle: 0, steer: 0 },
        false,
        isNight,
        state.ownedUpgrades,
        state.activeVehicleId,
        this.obstacles,
      );
      this.lastSpeedKmh = 0;

      const footRes = this.player.updateOnFoot(
        dt,
        {
          moveX,
          moveY,
          sprint: sprintHeld,
          jumpJustPressed: jumpTriggered,
          cameraYaw: this.camRig.yaw,
        },
        this.obstacles,
        () => this.audio.playJump(),
        () => this.audio.playFootstep(),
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

    // Update Active Mission Waypoint Beacon & NPCs
    const activeMission = getActiveMission(state.missions);
    const activeTargetNpcId =
      activeMission?.step.targetType === 'npc' ? activeMission.step.targetId : undefined;
    const targetPos = activeMission?.step.targetPos;
    if (targetPos) {
      this.world.questBeacon.visible = true;
      this.world.questBeacon.position.set(
        targetPos.x,
        groundHeightAt(targetPos.x, targetPos.z),
        targetPos.z,
      );
      this.world.questBeacon.rotation.y += dt * 1.4;
    } else {
      this.world.questBeacon.visible = false;
    }

    this.npcs.update(
      dt,
      this.player.position,
      activeTargetNpcId,
      state.activeDialogue?.npc.id,
    );

    // Mission progression checks
    this.missionMoveAccum += stepDistMoved;
    if (this.missionMoveAccum >= 0.5) {
      const delta = this.missionMoveAccum;
      this.missionMoveAccum = 0;
      state.dispatchMissionEvent({ type: 'move', distanceDelta: delta, isRiding: this.isRiding });
    }
    this.locationCheckTimer += dt;
    if (this.locationCheckTimer >= 0.25) {
      this.locationCheckTimer = 0;
      state.dispatchMissionEvent({
        type: 'location',
        x: this.player.position.x,
        z: this.player.position.z,
      });
    }

    // Update lighting & camera
    const focusPos = this.isRiding ? this.bike.position : this.player.position;
    this.dayNight.update(
      this.worldTimeHours,
      state.settings.weather,
      focusPos.x,
      focusPos.z,
      dt,
    );
    this.camRig.updateFollow(
      dt,
      focusPos,
      state.settings.cameraDistance,
      this.lastSpeedKmh,
      this.isRiding,
      this.world.cameraOccluders,
    );

    // Throttled HUD telemetry sync (~10Hz)
    this.telemetryTimer += dt;
    if (this.telemetryTimer >= 0.1) {
      this.telemetryTimer = 0;
      const bikeName =
        state.activeVehicleId === 'chambal_cruiser' ? 'Desi Bullet 500' : 'Rajdoot 350';
      const target = modalBlocking
        ? null
        : findNearestInteraction({
            playerX: this.player.position.x,
            playerZ: this.player.position.z,
            isRiding: this.isRiding,
            bikeX: this.bike.position.x,
            bikeZ: this.bike.position.z,
            bikeName,
            npcs: this.npcs.actors,
          });

      state.syncTelemetry({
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
        district: getDistrictAt(this.player.position.x, this.player.position.z),
        isRiding: this.isRiding,
        speedKmh: this.lastSpeedKmh,
        motorcyclePos: {
          x: Number(this.bike.position.x.toFixed(2)),
          y: Number(this.bike.position.y.toFixed(2)),
          z: Number(this.bike.position.z.toFixed(2)),
        },
        motorcycleYaw: this.bike.yaw,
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

    this.dustMesh.geometry.dispose();
    (this.dustMesh.material as THREE.Material).dispose();
    this.player.dispose();
    this.bike.dispose();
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

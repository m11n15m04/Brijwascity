import * as THREE from 'three';
import type { AssetManager } from '../assets/AssetManager';
import {
  groundHeightAt,
  resolveCircleObstacles,
  type BoxObstacle,
} from '../physics/collisionMath';
import { WORLD_BOUNDS } from '../../config/worldData';

export interface PlayerMoveInput {
  moveX: number; // -1..1 (A/D or joystick X)
  moveY: number; // -1..1 (W=+1 forward, S=-1 back)
  sprint: boolean;
  jumpJustPressed: boolean;
  cameraYaw: number;
}

type AnimStateName = 'idle' | 'walk' | 'run' | 'jump';

function qTrack(
  nodeName: string,
  times: number[],
  eulerAngles: Array<[number, number, number]>,
): THREE.QuaternionKeyframeTrack {
  const values: number[] = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (const [rx, ry, rz] of eulerAngles) {
    e.set(rx, ry, rz, 'XYZ');
    q.setFromEuler(e);
    values.push(q.x, q.y, q.z, q.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${nodeName}.quaternion`, times, values);
}

function buildProceduralCharacterClips(): THREE.AnimationClip[] {
  // Idle Clip (2s subtle breathing & posture)
  const idleClip = new THREE.AnimationClip('Idle', 2.0, [
    new THREE.VectorKeyframeTrack('Hips.position', [0, 1.0, 2.0], [0, 0.86, 0, 0, 0.875, 0, 0, 0.86, 0]),
    qTrack('Chest', [0, 1.0, 2.0], [[0, 0, 0], [0.03, 0, 0], [0, 0, 0]]),
    qTrack('LeftUpperArm', [0, 1.0, 2.0], [[0.04, 0, 0.08], [0.07, 0, 0.1], [0.04, 0, 0.08]]),
    qTrack('RightUpperArm', [0, 1.0, 2.0], [[0.04, 0, -0.08], [0.07, 0, -0.1], [0.04, 0, -0.08]]),
    qTrack('LeftForeArm', [0, 2.0], [[-0.14, 0, 0], [-0.14, 0, 0]]),
    qTrack('RightForeArm', [0, 2.0], [[-0.14, 0, 0], [-0.14, 0, 0]]),
    qTrack('LeftThigh', [0, 2.0], [[0, 0, 0], [0, 0, 0]]),
    qTrack('RightThigh', [0, 2.0], [[0, 0, 0], [0, 0, 0]]),
    qTrack('LeftShin', [0, 2.0], [[0, 0, 0], [0, 0, 0]]),
    qTrack('RightShin', [0, 2.0], [[0, 0, 0], [0, 0, 0]]),
  ]);

  // Walk Clip (1.0s two-step stride with knee bend & counter-arm swing)
  const wt = [0, 0.25, 0.5, 0.75, 1.0];
  const walkClip = new THREE.AnimationClip('Walk', 1.0, [
    new THREE.VectorKeyframeTrack(
      'Hips.position',
      wt,
      [0, 0.84, 0, 0, 0.88, 0, 0, 0.84, 0, 0, 0.88, 0, 0, 0.84, 0],
    ),
    qTrack('Chest', wt, [[0.05, 0.05, 0], [0.04, 0, 0], [0.05, -0.05, 0], [0.04, 0, 0], [0.05, 0.05, 0]]),
    qTrack('LeftThigh', wt, [[0.48, 0, 0], [0.05, 0, 0], [-0.46, 0, 0], [-0.1, 0, 0], [0.48, 0, 0]]),
    qTrack('RightThigh', wt, [[-0.46, 0, 0], [-0.1, 0, 0], [0.48, 0, 0], [0.05, 0, 0], [-0.46, 0, 0]]),
    qTrack('LeftShin', wt, [[0.08, 0, 0], [0.45, 0, 0], [0.28, 0, 0], [0.65, 0, 0], [0.08, 0, 0]]),
    qTrack('RightShin', wt, [[0.28, 0, 0], [0.65, 0, 0], [0.08, 0, 0], [0.45, 0, 0], [0.28, 0, 0]]),
    qTrack('LeftUpperArm', wt, [[-0.42, 0, 0.08], [0, 0, 0.08], [0.38, 0, 0.08], [0, 0, 0.08], [-0.42, 0, 0.08]]),
    qTrack('RightUpperArm', wt, [[0.38, 0, -0.08], [0, 0, -0.08], [-0.42, 0, -0.08], [0, 0, -0.08], [0.38, 0, -0.08]]),
    qTrack('LeftForeArm', wt, [[-0.35, 0, 0], [-0.22, 0, 0], [-0.16, 0, 0], [-0.22, 0, 0], [-0.35, 0, 0]]),
    qTrack('RightForeArm', wt, [[-0.16, 0, 0], [-0.22, 0, 0], [-0.35, 0, 0], [-0.22, 0, 0], [-0.16, 0, 0]]),
  ]);

  // Run Clip (0.65s energetic sprint)
  const rt = [0, 0.16, 0.325, 0.49, 0.65];
  const runClip = new THREE.AnimationClip('Run', 0.65, [
    new THREE.VectorKeyframeTrack(
      'Hips.position',
      rt,
      [0, 0.81, 0, 0, 0.90, 0, 0, 0.81, 0, 0, 0.90, 0, 0, 0.81, 0],
    ),
    qTrack('Chest', rt, [[0.22, 0.1, 0], [0.2, 0, 0], [0.22, -0.1, 0], [0.2, 0, 0], [0.22, 0.1, 0]]),
    qTrack('LeftThigh', rt, [[0.78, 0, 0], [0.1, 0, 0], [-0.72, 0, 0], [-0.12, 0, 0], [0.78, 0, 0]]),
    qTrack('RightThigh', rt, [[-0.72, 0, 0], [-0.12, 0, 0], [0.78, 0, 0], [0.1, 0, 0], [-0.72, 0, 0]]),
    qTrack('LeftShin', rt, [[0.15, 0, 0], [0.95, 0, 0], [0.45, 0, 0], [1.1, 0, 0], [0.15, 0, 0]]),
    qTrack('RightShin', rt, [[0.45, 0, 0], [1.1, 0, 0], [0.15, 0, 0], [0.95, 0, 0], [0.45, 0, 0]]),
    qTrack('LeftUpperArm', rt, [[-0.78, 0, 0.1], [0, 0, 0.12], [0.68, 0, 0.1], [0, 0, 0.12], [-0.78, 0, 0.1]]),
    qTrack('RightUpperArm', rt, [[0.68, 0, -0.1], [0, 0, -0.12], [-0.78, 0, -0.1], [0, 0, -0.12], [0.68, 0, -0.1]]),
    qTrack('LeftForeArm', rt, [[-0.95, 0, 0], [-0.85, 0, 0], [-0.75, 0, 0], [-0.85, 0, 0], [-0.95, 0, 0]]),
    qTrack('RightForeArm', rt, [[-0.75, 0, 0], [-0.85, 0, 0], [-0.95, 0, 0], [-0.85, 0, 0], [-0.75, 0, 0]]),
  ]);

  // Jump Clip (0.8s mid-air tuck)
  const jt = [0, 0.4, 0.8];
  const jumpClip = new THREE.AnimationClip('Jump', 0.8, [
    new THREE.VectorKeyframeTrack('Hips.position', jt, [0, 0.88, 0, 0, 0.92, 0, 0, 0.86, 0]),
    qTrack('Chest', jt, [[0.1, 0, 0], [0.06, 0, 0], [0.12, 0, 0]]),
    qTrack('LeftThigh', jt, [[0.55, 0, 0], [0.4, 0, 0], [0.22, 0, 0]]),
    qTrack('RightThigh', jt, [[-0.25, 0, 0], [-0.1, 0, 0], [0.15, 0, 0]]),
    qTrack('LeftShin', jt, [[0.7, 0, 0], [0.6, 0, 0], [0.3, 0, 0]]),
    qTrack('RightShin', jt, [[0.4, 0, 0], [0.35, 0, 0], [0.2, 0, 0]]),
    qTrack('LeftUpperArm', jt, [[-0.55, 0, 0.35], [-0.45, 0, 0.42], [-0.25, 0, 0.25]]),
    qTrack('RightUpperArm', jt, [[-0.55, 0, -0.35], [-0.45, 0, -0.42], [-0.25, 0, -0.25]]),
    qTrack('LeftForeArm', jt, [[-0.45, 0, 0], [-0.35, 0, 0], [-0.25, 0, 0]]),
    qTrack('RightForeArm', jt, [[-0.45, 0, 0], [-0.35, 0, 0], [-0.25, 0, 0]]),
  ]);

  return [idleClip, walkClip, runClip, jumpClip];
}

export class PlayerController {
  public group: THREE.Group;
  public visualRoot: THREE.Group;
  public contactShadow: THREE.Mesh;

  // Named Rig Joints (shared across procedural rig and AnimationMixer)
  private hips: THREE.Group;
  private chest: THREE.Group;
  private headGroup: THREE.Group;
  private leftThigh: THREE.Group;
  private leftShin: THREE.Group;
  private rightThigh: THREE.Group;
  private rightShin: THREE.Group;
  private leftUpperArm: THREE.Group;
  private leftForeArm: THREE.Group;
  private rightUpperArm: THREE.Group;
  private rightForeArm: THREE.Group;

  // AnimationMixer + blended actions
  private mixer: THREE.AnimationMixer;
  private actions: Record<AnimStateName, THREE.AnimationAction>;
  private animWeights: Record<AnimStateName, number> = { idle: 1, walk: 0, run: 0, jump: 0 };
  private usingExternalGlb = false;
  private glbRoot: THREE.Group | null = null;

  public position = new THREE.Vector3(-12, 0, 6);
  public velocity = new THREE.Vector3(0, 0, 0);
  public yaw = -0.34;
  public health = 100;
  public stamina = 100;

  private grounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private stepClock = 0;
  private scaleY = 1;
  private scaleXZ = 1;
  private radius = 0.55;
  private disposables: Array<{ dispose: () => void }> = [];

  constructor(contactShadowMap: THREE.Texture) {
    this.group = new THREE.Group();
    this.visualRoot = new THREE.Group();
    this.group.add(this.visualRoot);

    const track = <T extends { dispose: () => void }>(d: T): T => {
      this.disposables.push(d);
      return d;
    };

    const skinMat = track(new THREE.MeshStandardMaterial({ color: 0xc58a62, roughness: 0.68 }));
    const kurtaMat = track(new THREE.MeshStandardMaterial({ color: 0xf1e6d2, roughness: 0.84 }));
    const vestMat = track(new THREE.MeshStandardMaterial({ color: 0xb64f25, roughness: 0.74 }));
    const pantMat = track(new THREE.MeshStandardMaterial({ color: 0x2a4059, roughness: 0.82 }));
    const hairMat = track(new THREE.MeshStandardMaterial({ color: 0x191614, roughness: 0.88 }));
    const shoeMat = track(new THREE.MeshStandardMaterial({ color: 0x3b2516, roughness: 0.6 }));
    const bagMat = track(new THREE.MeshStandardMaterial({ color: 0x6e4324, roughness: 0.68 }));
    const brassMat = track(new THREE.MeshStandardMaterial({ color: 0xd9a845, roughness: 0.28, metalness: 0.8 }));

    // Hips root (~0.86m off ground)
    this.hips = new THREE.Group();
    this.hips.name = 'Hips';
    this.hips.position.set(0, 0.86, 0);

    const pelvis = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.16, 0.2)), pantMat);
    pelvis.castShadow = true;
    this.hips.add(pelvis);

    // Chest + Kurta + Nehru Jacket + Courier Satchel
    this.chest = new THREE.Group();
    this.chest.name = 'Chest';
    this.chest.position.set(0, 0.08, 0);

    const torsoMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.21, 0.175, 0.54, 14)), kurtaMat);
    torsoMesh.position.y = 0.27;
    torsoMesh.scale.set(1.16, 1, 0.74);
    torsoMesh.castShadow = true;

    const vest = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.185, 0.44, 14)), vestMat);
    vest.position.y = 0.25;
    vest.scale.set(1.16, 1, 0.77);
    vest.castShadow = true;

    const collar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.095, 0.105, 0.08, 12)), kurtaMat);
    collar.position.y = 0.55;

    // Brass buttons down front of Nehru vest
    const btnGeo = track(new THREE.SphereGeometry(0.015, 6, 6));
    for (let b = 0; b < 4; b++) {
      const btn = new THREE.Mesh(btnGeo, brassMat);
      btn.position.set(0, 0.12 + b * 0.09, -0.155);
      this.chest.add(btn);
    }

    // Courier Satchel slung diagonally across hip/chest
    const satchel = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.25, 0.28)), bagMat);
    satchel.position.set(0.22, 0.02, 0.04);
    satchel.rotation.z = 0.12;
    satchel.castShadow = true;
    const strap = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.045, 0.24)), bagMat);
    strap.position.set(0.02, 0.3, 0);
    strap.rotation.z = -0.68;

    this.chest.add(torsoMesh, vest, collar, satchel, strap);

    // Neck + Detailed Head + Hair + Facial Features
    this.headGroup = new THREE.Group();
    this.headGroup.name = 'Head';
    this.headGroup.position.set(0, 0.58, 0);

    const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.062, 0.072, 0.1, 10)), skinMat);
    neck.position.y = 0.02;
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.152, 16, 14)), skinMat);
    head.position.y = 0.16;
    head.scale.set(0.95, 1.08, 1.0);
    head.castShadow = true;
    const hair = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.16, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58)),
      hairMat,
    );
    hair.position.set(0, 0.18, 0.01);
    hair.rotation.x = 0.14;
    const nose = new THREE.Mesh(track(new THREE.BoxGeometry(0.032, 0.055, 0.04)), skinMat);
    nose.position.set(0, 0.15, -0.148);
    this.headGroup.add(neck, head, hair, nose);
    this.chest.add(this.headGroup);

    // Articulated Arms (UpperArm + ForeArm + Hand)
    const uArmGeo = track(new THREE.CapsuleGeometry(0.058, 0.21, 5, 8));
    uArmGeo.translate(0, -0.13, 0);
    const fArmGeo = track(new THREE.CapsuleGeometry(0.048, 0.20, 5, 8));
    fArmGeo.translate(0, -0.13, 0);
    const handGeo = track(new THREE.SphereGeometry(0.054, 8, 8));
    handGeo.translate(0, -0.27, 0);

    this.leftUpperArm = new THREE.Group();
    this.leftUpperArm.name = 'LeftUpperArm';
    this.leftUpperArm.position.set(-0.27, 0.49, 0);
    this.leftForeArm = new THREE.Group();
    this.leftForeArm.name = 'LeftForeArm';
    this.leftForeArm.position.set(0, -0.26, 0);
    this.leftForeArm.add(new THREE.Mesh(fArmGeo, skinMat), new THREE.Mesh(handGeo, skinMat));
    this.leftUpperArm.add(new THREE.Mesh(uArmGeo, kurtaMat), this.leftForeArm);

    this.rightUpperArm = new THREE.Group();
    this.rightUpperArm.name = 'RightUpperArm';
    this.rightUpperArm.position.set(0.27, 0.49, 0);
    this.rightForeArm = new THREE.Group();
    this.rightForeArm.name = 'RightForeArm';
    this.rightForeArm.position.set(0, -0.26, 0);
    this.rightForeArm.add(new THREE.Mesh(fArmGeo, skinMat), new THREE.Mesh(handGeo, skinMat));
    this.rightUpperArm.add(new THREE.Mesh(uArmGeo, kurtaMat), this.rightForeArm);

    this.chest.add(this.leftUpperArm, this.rightUpperArm);
    this.hips.add(this.chest);

    // Articulated Legs (Thigh + Shin + Shoe)
    const thighGeo = track(new THREE.CapsuleGeometry(0.082, 0.28, 5, 10));
    thighGeo.translate(0, -0.19, 0);
    const shinGeo = track(new THREE.CapsuleGeometry(0.064, 0.28, 5, 10));
    shinGeo.translate(0, -0.19, 0);
    const shoeGeo = track(new THREE.BoxGeometry(0.145, 0.095, 0.26));
    shoeGeo.translate(0, -0.4, -0.045);

    this.leftThigh = new THREE.Group();
    this.leftThigh.name = 'LeftThigh';
    this.leftThigh.position.set(-0.105, -0.04, 0);
    this.leftShin = new THREE.Group();
    this.leftShin.name = 'LeftShin';
    this.leftShin.position.set(0, -0.39, 0);
    const lThighMesh = new THREE.Mesh(thighGeo, pantMat);
    lThighMesh.castShadow = true;
    this.leftShin.add(new THREE.Mesh(shinGeo, pantMat), new THREE.Mesh(shoeGeo, shoeMat));
    this.leftThigh.add(lThighMesh, this.leftShin);

    this.rightThigh = new THREE.Group();
    this.rightThigh.name = 'RightThigh';
    this.rightThigh.position.set(0.105, -0.04, 0);
    this.rightShin = new THREE.Group();
    this.rightShin.name = 'RightShin';
    this.rightShin.position.set(0, -0.39, 0);
    const rThighMesh = new THREE.Mesh(thighGeo, pantMat);
    rThighMesh.castShadow = true;
    this.rightShin.add(new THREE.Mesh(shinGeo, pantMat), new THREE.Mesh(shoeGeo, shoeMat));
    this.rightThigh.add(rThighMesh, this.rightShin);

    this.hips.add(this.leftThigh, this.rightThigh);
    this.visualRoot.add(this.hips);

    // Initialize AnimationMixer + Procedural Keyframe Clips
    this.mixer = new THREE.AnimationMixer(this.visualRoot);
    const clips = buildProceduralCharacterClips();
    this.actions = {
      idle: this.mixer.clipAction(clips[0]),
      walk: this.mixer.clipAction(clips[1]),
      run: this.mixer.clipAction(clips[2]),
      jump: this.mixer.clipAction(clips[3]),
    };
    this.activateAllActions();

    // Soft contact shadow disc
    const shadowGeo = track(new THREE.CircleGeometry(0.65, 20));
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = track(
      new THREE.MeshBasicMaterial({
        map: contactShadowMap,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      }),
    );
    this.contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.contactShadow.position.y = 0.015;
    this.group.add(this.contactShadow);

    this.syncTransform();
  }

  private activateAllActions(): void {
    (Object.keys(this.actions) as AnimStateName[]).forEach((name) => {
      const action = this.actions[name];
      action.enabled = true;
      action.setEffectiveWeight(name === 'idle' ? 1 : 0);
      action.setEffectiveTimeScale(1);
      action.play();
    });
  }

  /**
   * Optional GLB/glTF Rigged Character Loader.
   * Preserves exact PlayerController API and smoothly falls back to articulated procedural rig
   * when no external .glb asset URL is supplied.
   */
  public async loadCharacterModel(assetManager: AssetManager, url?: string): Promise<boolean> {
    if (!url) return false;
    const loaded = await assetManager.tryLoadCharacterGLB(url);
    if (!loaded) return false;

    this.hips.visible = false;
    if (this.glbRoot) {
      this.visualRoot.remove(this.glbRoot);
    }
    this.glbRoot = loaded.scene;
    this.visualRoot.add(this.glbRoot);
    this.usingExternalGlb = true;

    this.mixer.stopAllAction();
    this.mixer = new THREE.AnimationMixer(this.glbRoot);

    const findClip = (pattern: RegExp, fallbackIdx: number) =>
      loaded.animations.find((c) => pattern.test(c.name)) ??
      loaded.animations[Math.min(fallbackIdx, Math.max(0, loaded.animations.length - 1))];

    if (loaded.animations.length > 0) {
      this.actions = {
        idle: this.mixer.clipAction(findClip(/idle|stand/i, 0)),
        walk: this.mixer.clipAction(findClip(/walk/i, 0)),
        run: this.mixer.clipAction(findClip(/run|sprint/i, 0)),
        jump: this.mixer.clipAction(findClip(/jump|air/i, 0)),
      };
      this.activateAllActions();
    }
    return true;
  }

  private blendAnimations(dt: number, targetState: AnimStateName, speedRatio: number): void {
    const blendRate = 10;
    (Object.keys(this.animWeights) as AnimStateName[]).forEach((k) => {
      const targetW = k === targetState ? 1 : 0;
      this.animWeights[k] = THREE.MathUtils.damp(this.animWeights[k], targetW, blendRate, dt);
      const act = this.actions[k];
      if (act) {
        act.enabled = true;
        act.setEffectiveWeight(this.animWeights[k]);
        if (k === 'walk') act.setEffectiveTimeScale(0.85 + speedRatio * 0.5);
        else if (k === 'run') act.setEffectiveTimeScale(0.95 + speedRatio * 0.35);
      }
    });
    this.mixer.update(dt);
  }

  public setState(pos: { x: number; y: number; z: number }, yaw: number, health: number, stamina: number): void {
    this.position.set(pos.x, pos.y, pos.z);
    this.yaw = yaw;
    this.health = health;
    this.stamina = stamina;
    this.velocity.set(0, 0, 0);
    this.grounded = true;
    this.syncTransform();
  }

  public updateOnFoot(
    dt: number,
    input: PlayerMoveInput,
    obstacles: BoxObstacle[],
    onJump?: () => void,
    onFootstep?: () => void,
  ): { distanceMoved: number; collided: boolean } {
    this.visualRoot.visible = true;
    this.contactShadow.visible = true;
    if (!this.usingExternalGlb) this.hips.visible = true;

    if (input.jumpJustPressed) {
      this.jumpBufferTimer = 0.12;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    if (this.grounded) {
      this.coyoteTimer = 0.1;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    const hasMove = Math.abs(input.moveX) > 0.05 || Math.abs(input.moveY) > 0.05;
    const isSprinting = hasMove && input.sprint && this.stamina > 2;

    if (isSprinting) {
      this.stamina = Math.max(0, this.stamina - 22 * dt);
    } else {
      this.stamina = Math.min(100, this.stamina + 16 * dt);
    }

    const targetSpeed = !hasMove ? 0 : isSprinting ? 10.8 : 6.2;

    const sinY = Math.sin(input.cameraYaw);
    const cosY = Math.cos(input.cameraYaw);
    let wishX = -sinY * input.moveY + cosY * input.moveX;
    let wishZ = -cosY * input.moveY - sinY * input.moveX;
    const wishLen = Math.hypot(wishX, wishZ);
    if (wishLen > 1e-4) {
      wishX /= wishLen;
      wishZ /= wishLen;
    }

    const accel = this.grounded ? 16 : 6;
    const dampFactor = 1 - Math.exp(-accel * dt);
    this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, wishX * targetSpeed, dampFactor);
    this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, wishZ * targetSpeed, dampFactor);

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.velocity.y = 8.2;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.scaleXZ = 0.86;
      this.scaleY = 1.16;
      onJump?.();
    }

    this.velocity.y -= 22.0 * dt;

    const prevX = this.position.x;
    const prevZ = this.position.z;

    const nextX = this.position.x + this.velocity.x * dt;
    const nextZ = this.position.z + this.velocity.z * dt;

    const col = resolveCircleObstacles(
      nextX,
      nextZ,
      this.radius,
      obstacles,
      WORLD_BOUNDS.playableHalfSize,
    );
    this.position.x = col.x;
    this.position.z = col.z;

    const floorY = groundHeightAt(this.position.x, this.position.z);
    this.position.y += this.velocity.y * dt;
    if (this.position.y <= floorY) {
      if (!this.grounded && this.velocity.y < -3.5) {
        this.scaleXZ = 1.18;
        this.scaleY = 0.84;
      }
      this.position.y = floorY;
      this.velocity.y = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
    }

    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (hasMove && horizSpeed > 0.35) {
      const targetYaw = Math.atan2(-this.velocity.x, -this.velocity.z);
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * (1 - Math.exp(-12 * dt));
    }

    const distStep = Math.hypot(this.position.x - prevX, this.position.z - prevZ);

    // Footstep cadence synced to ground movement
    if (this.grounded && horizSpeed > 0.45) {
      const prevSin = Math.sin(this.stepClock);
      this.stepClock += distStep * 2.4;
      const currSin = Math.sin(this.stepClock);
      if ((prevSin < 0 && currSin >= 0) || (prevSin > 0 && currSin <= 0)) {
        onFootstep?.();
      }
    }

    // Select & cross-blend AnimationMixer state
    let targetAnim: AnimStateName = 'idle';
    if (!this.grounded) targetAnim = 'jump';
    else if (horizSpeed > 7.5) targetAnim = 'run';
    else if (horizSpeed > 0.45) targetAnim = 'walk';
    this.blendAnimations(dt, targetAnim, Math.min(1.5, horizSpeed / 6.2));

    this.scaleXZ = THREE.MathUtils.damp(this.scaleXZ, 1, 14, dt);
    this.scaleY = THREE.MathUtils.damp(this.scaleY, 1, 14, dt);
    this.visualRoot.scale.set(this.scaleXZ, this.scaleY, this.scaleXZ);

    this.syncTransform();
    return { distanceMoved: distStep, collided: col.collided };
  }

  public syncMountedPose(bikePos: THREE.Vector3, bikeYaw: number, leanAngle: number): void {
    this.position.copy(bikePos);
    this.yaw = bikeYaw;
    this.visualRoot.visible = true;
    this.contactShadow.visible = false;
    this.visualRoot.scale.set(1, 1, 1);

    // Silence locomotion mixer weights while seated so manual motorcycle posture holds cleanly
    (Object.keys(this.actions) as AnimStateName[]).forEach((k) => {
      this.animWeights[k] = 0;
      this.actions[k]?.setEffectiveWeight(0);
    });

    if (!this.usingExternalGlb) {
      this.hips.position.set(0, 0.72, 0.16);
      this.chest.rotation.set(0.24, 0, 0);
      this.leftThigh.rotation.set(0.95, 0, -0.22);
      this.rightThigh.rotation.set(0.95, 0, 0.22);
      this.leftShin.rotation.set(-1.15, 0, 0);
      this.rightShin.rotation.set(-1.15, 0, 0);
      this.leftUpperArm.rotation.set(0.65, 0, 0.18);
      this.rightUpperArm.rotation.set(0.65, 0, -0.18);
      this.leftForeArm.rotation.set(0.45, 0, 0);
      this.rightForeArm.rotation.set(0.45, 0, 0);
    }

    this.group.position.set(bikePos.x, bikePos.y + 0.18, bikePos.z);
    this.group.rotation.set(0, bikeYaw, 0);
    this.visualRoot.rotation.set(0.06, 0, leanAngle * 0.75);
  }

  public syncTransform(): void {
    this.group.position.copy(this.position);
    this.group.rotation.set(0, this.yaw, 0);
    this.visualRoot.rotation.set(0, 0, 0);
    const floorY = groundHeightAt(this.position.x, this.position.z);
    this.contactShadow.position.y = Math.max(0.015, floorY - this.position.y + 0.015);
  }

  public dispose(): void {
    this.mixer.stopAllAction();
    this.disposables.forEach((d) => d.dispose());
  }
}

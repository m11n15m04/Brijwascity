import * as THREE from 'three';
import type { SeasonalWaterLevel } from '../../config/gameConfig';
import type { AssetManager } from '../assets/AssetManager';
import {
  groundHeightAt,
  resolveCircleObstacles,
  type BoxObstacle,
} from '../physics/collisionMath';
import { WORLD_BOUNDS } from '../../config/worldData';
import {
  createInitialCharacterLocomotionState,
  stepCharacterLocomotion,
  type CharacterLocomotionState,
} from './characterLocomotion';
import { computeTerrainSlopeSin } from '../vehicles/motorcyclePhysics';
import {
  computePedalLimbAngles,
  type RiderPostureType,
} from '../vehicles/vehicleSeating';

export interface PlayerMoveInput {
  moveX: number; // -1..1 (A/D or joystick X)
  moveY: number; // -1..1 (W=+1 forward, S=-1 back)
  sprint: boolean;
  jumpJustPressed: boolean;
  jumpHeld?: boolean;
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
  private locomotion: CharacterLocomotionState = createInitialCharacterLocomotionState(-0.34);
  private stepClock = 0;
  private scaleY = 1;
  private scaleXZ = 1;
  private radius = 0.55;
  private strikeTimer = 0;
  private kurtaMat: THREE.MeshStandardMaterial;
  private vestMat: THREE.MeshStandardMaterial;
  private shadesGroup: THREE.Group;
  private kadaMesh: THREE.Mesh;
  private turbanGroup: THREE.Group;
  private disposables: Array<{ dispose: () => void }> = [];

  constructor(contactShadowMap: THREE.Texture) {
    this.group = new THREE.Group();
    this.visualRoot = new THREE.Group();
    this.group.add(this.visualRoot);

    const track = <T extends { dispose: () => void }>(d: T): T => {
      this.disposables.push(d);
      return d;
    };

    const skinMat = track(new THREE.MeshStandardMaterial({ color: 0xc98c63, roughness: 0.65 }));
    const kurtaMat = track(new THREE.MeshStandardMaterial({ color: 0xf4ead5, roughness: 0.84 }));
    const vestMat = track(new THREE.MeshStandardMaterial({ color: 0xc2542b, roughness: 0.72 }));
    this.kurtaMat = kurtaMat;
    this.vestMat = vestMat;
    const vestTrimMat = track(new THREE.MeshStandardMaterial({ color: 0xe3a849, roughness: 0.45 }));
    const pantMat = track(new THREE.MeshStandardMaterial({ color: 0x264459, roughness: 0.82 }));
    const hairMat = track(new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.86 }));
    const eyeWhiteMat = track(new THREE.MeshStandardMaterial({ color: 0xfaf7f0, roughness: 0.35 }));
    const eyeDarkMat = track(new THREE.MeshStandardMaterial({ color: 0x19120e, roughness: 0.25 }));
    const shoeMat = track(new THREE.MeshStandardMaterial({ color: 0x422818, roughness: 0.58 }));
    const soleMat = track(new THREE.MeshStandardMaterial({ color: 0xd9cbb4, roughness: 0.82 }));
    const bagMat = track(new THREE.MeshStandardMaterial({ color: 0x6f4122, roughness: 0.66 }));
    const brassMat = track(new THREE.MeshStandardMaterial({ color: 0xe5b449, roughness: 0.26, metalness: 0.82 }));

    // Hips root (~0.86m off ground)
    this.hips = new THREE.Group();
    this.hips.name = 'Hips';
    this.hips.position.set(0, 0.86, 0);

    const pelvis = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.19, 0.18, 12)), pantMat);
    pelvis.scale.set(1.12, 1, 0.74);
    pelvis.castShadow = true;
    this.hips.add(pelvis);

    // Chest + Flowing Kurta + Nehru Jacket + Pocket Square + Courier Satchel
    this.chest = new THREE.Group();
    this.chest.name = 'Chest';
    this.chest.position.set(0, 0.08, 0);

    const torsoMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.21, 0.18, 0.54, 14)), kurtaMat);
    torsoMesh.position.y = 0.27;
    torsoMesh.scale.set(1.16, 1, 0.75);
    torsoMesh.castShadow = true;

    // Flared kurta lower hem drape
    const kurtaSkirt = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.185, 0.215, 0.22, 14, 1, true)),
      kurtaMat,
    );
    kurtaSkirt.position.y = -0.02;
    kurtaSkirt.scale.set(1.15, 1, 0.76);

    const vest = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.19, 0.44, 14)), vestMat);
    vest.position.y = 0.25;
    vest.scale.set(1.16, 1, 0.78);
    vest.castShadow = true;

    // Mustard pocket square & collar trim on Nehru vest
    const pocketSquare = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.045, 0.02)), vestTrimMat);
    pocketSquare.position.set(-0.11, 0.37, -0.145);
    pocketSquare.rotation.z = 0.25;

    const collar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.098, 0.11, 0.09, 12)), kurtaMat);
    collar.position.y = 0.55;
    const collarRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.098, 0.012, 6, 14)), vestTrimMat);
    collarRim.rotation.x = Math.PI / 2;
    collarRim.position.y = 0.585;

    // Brass buttons down front of Nehru vest
    const btnGeo = track(new THREE.SphereGeometry(0.015, 6, 6));
    for (let b = 0; b < 4; b++) {
      const btn = new THREE.Mesh(btnGeo, brassMat);
      btn.position.set(0, 0.12 + b * 0.09, -0.158);
      this.chest.add(btn);
    }

    // Courier Satchel slung diagonally across hip/chest with flap & brass buckle
    const satchel = new THREE.Mesh(track(new THREE.BoxGeometry(0.145, 0.25, 0.29)), bagMat);
    satchel.position.set(0.22, 0.02, 0.04);
    satchel.rotation.z = 0.12;
    satchel.castShadow = true;
    const satchelFlap = new THREE.Mesh(track(new THREE.BoxGeometry(0.156, 0.12, 0.30)), bagMat);
    satchelFlap.position.set(0.228, 0.08, 0.04);
    satchelFlap.rotation.z = 0.12;
    const satchelBuckle = new THREE.Mesh(track(new THREE.BoxGeometry(0.025, 0.04, 0.05)), brassMat);
    satchelBuckle.position.set(0.305, 0.02, 0.04);
    const strap = new THREE.Mesh(track(new THREE.BoxGeometry(0.47, 0.045, 0.24)), bagMat);
    strap.position.set(0.02, 0.3, 0);
    strap.rotation.z = -0.68;

    this.chest.add(torsoMesh, kurtaSkirt, vest, pocketSquare, collar, collarRim, satchel, satchelFlap, satchelBuckle, strap);

    // Neck + Detailed Stylized Head + Hair + Ears + Expressive Face
    this.headGroup = new THREE.Group();
    this.headGroup.name = 'Head';
    this.headGroup.position.set(0, 0.58, 0);

    const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.072, 0.1, 10)), skinMat);
    neck.position.y = 0.02;
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.152, 18, 14)), skinMat);
    head.position.y = 0.16;
    head.scale.set(0.95, 1.07, 1.0);
    head.castShadow = true;

    const hair = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.162, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58)),
      hairMat,
    );
    hair.position.set(0, 0.185, 0.014);
    hair.rotation.x = 0.16;
    // Styled side-swept front hair crest
    const hairCrest = new THREE.Mesh(track(new THREE.SphereGeometry(0.095, 10, 8)), hairMat);
    hairCrest.scale.set(1.25, 0.6, 0.9);
    hairCrest.position.set(0.02, 0.295, -0.07);

    // Ears
    const earGeo = track(new THREE.SphereGeometry(0.032, 8, 6));
    for (const ex of [-0.145, 0.145]) {
      const ear = new THREE.Mesh(earGeo, skinMat);
      ear.scale.set(0.55, 1.15, 0.85);
      ear.position.set(ex, 0.155, 0.01);
      this.headGroup.add(ear);
    }

    // Expressive eyes, pupils, eyebrows & mustache
    const scleraGeo = track(new THREE.SphereGeometry(0.022, 8, 8));
    const pupilGeo = track(new THREE.SphereGeometry(0.013, 8, 8));
    const browGeo = track(new THREE.BoxGeometry(0.044, 0.012, 0.016));
    for (const ex of [-0.048, 0.048]) {
      const sclera = new THREE.Mesh(scleraGeo, eyeWhiteMat);
      sclera.scale.set(1.0, 0.82, 0.6);
      sclera.position.set(ex, 0.18, -0.138);
      const pupil = new THREE.Mesh(pupilGeo, eyeDarkMat);
      pupil.position.set(ex, 0.18, -0.149);
      const brow = new THREE.Mesh(browGeo, hairMat);
      brow.position.set(ex, 0.212, -0.142);
      brow.rotation.z = ex < 0 ? 0.08 : -0.08;
      this.headGroup.add(sclera, pupil, brow);
    }

    const nose = new THREE.Mesh(track(new THREE.ConeGeometry(0.022, 0.055, 6)), skinMat);
    nose.rotation.x = -Math.PI * 0.4;
    nose.position.set(0, 0.152, -0.155);

    const mustache = new THREE.Mesh(track(new THREE.BoxGeometry(0.075, 0.015, 0.016)), hairMat);
    mustache.position.set(0, 0.118, -0.146);

    // Optional Wardrobe Accessories (Aviator Shades & Braj Pagdi)
    this.shadesGroup = new THREE.Group();
    const shadeMat = track(new THREE.MeshStandardMaterial({ color: 0x121318, roughness: 0.18, metalness: 0.6 }));
    const sL = new THREE.Mesh(track(new THREE.BoxGeometry(0.052, 0.028, 0.018)), shadeMat);
    sL.position.set(-0.048, 0.18, -0.154);
    const sR = new THREE.Mesh(track(new THREE.BoxGeometry(0.052, 0.028, 0.018)), shadeMat);
    sR.position.set(0.048, 0.18, -0.154);
    const sBridge = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.008, 0.016)), brassMat);
    sBridge.position.set(0, 0.184, -0.156);
    this.shadesGroup.add(sL, sR, sBridge);
    this.shadesGroup.visible = false;

    this.turbanGroup = new THREE.Group();
    const turbanMat = track(new THREE.MeshStandardMaterial({ color: 0xd9532f, roughness: 0.75 }));
    const pagdiRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.158, 0.058, 8, 18)), turbanMat);
    pagdiRing.rotation.x = Math.PI / 2;
    pagdiRing.position.set(0, 0.255, 0);
    const pagdiCrown = new THREE.Mesh(track(new THREE.SphereGeometry(0.148, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)), turbanMat);
    pagdiCrown.position.set(0, 0.26, 0);
    this.turbanGroup.add(pagdiRing, pagdiCrown);
    this.turbanGroup.visible = false;

    this.headGroup.add(neck, head, hair, hairCrest, nose, mustache, this.shadesGroup, this.turbanGroup);
    this.chest.add(this.headGroup);

    // Articulated Arms (UpperArm + ForeArm + Hand + Wristwatch)
    const uArmGeo = track(new THREE.CapsuleGeometry(0.058, 0.21, 5, 8));
    uArmGeo.translate(0, -0.13, 0);
    const fArmGeo = track(new THREE.CapsuleGeometry(0.046, 0.20, 5, 8));
    fArmGeo.translate(0, -0.13, 0);
    const handGeo = track(new THREE.SphereGeometry(0.052, 8, 8));
    handGeo.translate(0, -0.27, 0);

    const shoulderCapGeo = track(new THREE.SphereGeometry(0.066, 10, 8));
    const lCap = new THREE.Mesh(shoulderCapGeo, kurtaMat);
    lCap.position.set(-0.238, 0.455, 0);
    const rCap = new THREE.Mesh(shoulderCapGeo, kurtaMat);
    rCap.position.set(0.238, 0.455, 0);
    this.chest.add(lCap, rCap);

    this.leftUpperArm = new THREE.Group();
    this.leftUpperArm.name = 'LeftUpperArm';
    this.leftUpperArm.position.set(-0.244, 0.455, 0);
    this.leftForeArm = new THREE.Group();
    this.leftForeArm.name = 'LeftForeArm';
    this.leftForeArm.position.set(0, -0.26, 0);
    const watchBand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.051, 0.051, 0.026, 10)), shoeMat);
    watchBand.position.y = -0.21;
    const watchDial = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.02, 0.015, 8)), brassMat);
    watchDial.rotation.z = Math.PI / 2;
    watchDial.position.set(-0.045, -0.21, 0);
    this.leftForeArm.add(new THREE.Mesh(fArmGeo, skinMat), new THREE.Mesh(handGeo, skinMat), watchBand, watchDial);
    this.leftUpperArm.add(new THREE.Mesh(uArmGeo, kurtaMat), this.leftForeArm);

    this.rightUpperArm = new THREE.Group();
    this.rightUpperArm.name = 'RightUpperArm';
    this.rightUpperArm.position.set(0.244, 0.455, 0);
    this.rightForeArm = new THREE.Group();
    this.rightForeArm.name = 'RightForeArm';
    this.rightForeArm.position.set(0, -0.26, 0);
    this.kadaMesh = new THREE.Mesh(track(new THREE.TorusGeometry(0.05, 0.012, 8, 14)), brassMat);
    this.kadaMesh.rotation.x = Math.PI / 2;
    this.kadaMesh.position.set(0, -0.22, 0);
    this.kadaMesh.visible = false;
    this.rightForeArm.add(new THREE.Mesh(fArmGeo, skinMat), new THREE.Mesh(handGeo, skinMat), this.kadaMesh);
    this.rightUpperArm.add(new THREE.Mesh(uArmGeo, kurtaMat), this.rightForeArm);

    this.chest.add(this.leftUpperArm, this.rightUpperArm);
    this.hips.add(this.chest);

    // Articulated Legs (Thigh + Shin + Detailed Shoe with Sole)
    const thighGeo = track(new THREE.CapsuleGeometry(0.082, 0.28, 5, 10));
    thighGeo.translate(0, -0.19, 0);
    const shinGeo = track(new THREE.CapsuleGeometry(0.062, 0.28, 5, 10));
    shinGeo.translate(0, -0.19, 0);
    const shoeGeo = track(new THREE.BoxGeometry(0.145, 0.075, 0.25));
    shoeGeo.translate(0, -0.39, -0.045);
    const soleGeo = track(new THREE.BoxGeometry(0.15, 0.025, 0.26));
    soleGeo.translate(0, -0.432, -0.045);

    this.leftThigh = new THREE.Group();
    this.leftThigh.name = 'LeftThigh';
    this.leftThigh.position.set(-0.105, -0.04, 0);
    this.leftShin = new THREE.Group();
    this.leftShin.name = 'LeftShin';
    this.leftShin.position.set(0, -0.39, 0);
    const lThighMesh = new THREE.Mesh(thighGeo, pantMat);
    lThighMesh.castShadow = true;
    this.leftShin.add(new THREE.Mesh(shinGeo, pantMat), new THREE.Mesh(shoeGeo, shoeMat), new THREE.Mesh(soleGeo, soleMat));
    this.leftThigh.add(lThighMesh, this.leftShin);

    this.rightThigh = new THREE.Group();
    this.rightThigh.name = 'RightThigh';
    this.rightThigh.position.set(0.105, -0.04, 0);
    this.rightShin = new THREE.Group();
    this.rightShin.name = 'RightShin';
    this.rightShin.position.set(0, -0.39, 0);
    const rThighMesh = new THREE.Mesh(thighGeo, pantMat);
    rThighMesh.castShadow = true;
    this.rightShin.add(new THREE.Mesh(shinGeo, pantMat), new THREE.Mesh(shoeGeo, shoeMat), new THREE.Mesh(soleGeo, soleMat));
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
    this.locomotion = createInitialCharacterLocomotionState(yaw);
    this.locomotion.stamina = stamina;
    this.visualRoot.visible = true;
    this.contactShadow.visible = true;
    if (!this.usingExternalGlb) {
      this.hips.position.set(0, 0.86, 0);
      this.hips.rotation.set(0, 0, 0);
      this.chest.rotation.set(0, 0, 0);
      this.headGroup.rotation.set(0, 0, 0);
    }
    this.animWeights = { idle: 1, walk: 0, run: 0, jump: 0 };
    (Object.keys(this.actions) as AnimStateName[]).forEach((k) => {
      this.actions[k]?.setEffectiveWeight(k === 'idle' ? 1 : 0);
    });
    this.syncTransform();
  }

  public updateOnFoot(
    dt: number,
    input: PlayerMoveInput,
    obstacles: BoxObstacle[],
    onJump?: () => void,
    onFootstep?: () => void,
    waterSeason: SeasonalWaterLevel = 'normal',
    onLand?: (impactSpeed: number) => void,
  ): { distanceMoved: number; collided: boolean; waterBlocked?: boolean } {
    this.visualRoot.visible = true;
    this.contactShadow.visible = true;
    if (!this.usingExternalGlb) this.hips.visible = true;

    const wasGrounded = this.grounded;
    this.locomotion.grounded = this.grounded;
    this.locomotion.yaw = this.yaw;
    this.locomotion.stamina = this.stamina;
    this.locomotion.velX = this.velocity.x;
    this.locomotion.velY = this.velocity.y;
    this.locomotion.velZ = this.velocity.z;

    const uphillSlopeSin = computeTerrainSlopeSin(
      this.position.x,
      this.position.z,
      this.yaw,
      groundHeightAt,
    );

    const stepRes = stepCharacterLocomotion(this.locomotion, {
      dt,
      moveX: input.moveX,
      moveY: input.moveY,
      sprint: input.sprint,
      jumpJustPressed: input.jumpJustPressed,
      jumpHeld: input.jumpHeld ?? input.jumpJustPressed,
      cameraYaw: input.cameraYaw,
      uphillSlopeSin,
    });

    this.stamina = this.locomotion.stamina;
    this.yaw = this.locomotion.yaw;
    this.velocity.set(this.locomotion.velX, this.locomotion.velY, this.locomotion.velZ);

    if (stepRes.jumped) {
      this.grounded = false;
      this.scaleXZ = 0.85;
      this.scaleY = 1.17;
      onJump?.();
    }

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
      { prevX, prevZ, season: waterSeason },
    );
    this.position.x = col.x;
    this.position.z = col.z;

    const floorY = groundHeightAt(this.position.x, this.position.z);
    this.position.y += this.velocity.y * dt;

    // Ground landing + smooth downhill slope snap without jitter
    if (this.position.y <= floorY) {
      const impactSpeed = -this.velocity.y;
      if (!wasGrounded && impactSpeed > 3.2) {
        this.scaleXZ = 1.18;
        this.scaleY = 0.83;
        onLand?.(Math.min(2, impactSpeed / 8));
      }
      this.position.y = floorY;
      this.velocity.y = 0;
      this.grounded = true;
    } else if (wasGrounded && this.velocity.y <= 0 && this.position.y - floorY <= 0.24) {
      this.position.y = floorY;
      this.velocity.y = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
    }

    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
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

    if (!this.usingExternalGlb) {
      this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, 0, 10, dt);
      if (targetAnim === 'idle') {
        this.headGroup.rotation.y = Math.sin(performance.now() * 0.0011) * 0.14;
      } else {
        this.headGroup.rotation.y = THREE.MathUtils.damp(this.headGroup.rotation.y, 0, 10, dt);
      }
    }

    this.scaleXZ = THREE.MathUtils.damp(this.scaleXZ, 1, 14, dt);
    this.scaleY = THREE.MathUtils.damp(this.scaleY, 1, 14, dt);
    this.visualRoot.scale.set(this.scaleXZ, this.scaleY, this.scaleXZ);

    if (this.strikeTimer > 0) {
      this.strikeTimer = Math.max(0, this.strikeTimer - dt);
      if (!this.usingExternalGlb) {
        const swing = Math.sin((this.strikeTimer / 0.28) * Math.PI);
        this.rightUpperArm.rotation.x = -1.45 * swing;
        this.rightForeArm.rotation.x = -0.6 * swing;
      }
    }

    this.syncTransform();
    this.visualRoot.rotation.z = this.locomotion.bankAngle;
    return { distanceMoved: distStep, collided: col.collided, waterBlocked: col.waterBlocked };
  }

  public isAirborne(): boolean {
    return !this.grounded || this.position.y > groundHeightAt(this.position.x, this.position.z) + 0.18;
  }

  public triggerStrike(): void {
    this.strikeTimer = 0.28;
    this.stamina = Math.max(0, this.stamina - 7);
  }

  public applyWardrobe(outfitId: string, accessoryId: string): void {
    if (outfitId === 'festive_saffron') {
      this.kurtaMat.color.set('#f5b041');
      this.vestMat.color.set('#8c2f1b');
    } else if (outfitId === 'royal_indigo') {
      this.kurtaMat.color.set('#273c63');
      this.vestMat.color.set('#e5b449');
    } else {
      this.kurtaMat.color.set('#f4ead5');
      this.vestMat.color.set('#c2542b');
    }

    this.kadaMesh.visible = accessoryId === 'gold_kada';
    this.shadesGroup.visible = accessoryId === 'aviator_shades';
    this.turbanGroup.visible = accessoryId === 'braj_turban';
  }

  public syncVehicleSeatPose(
    seatWorldPos: THREE.Vector3,
    seatWorldQuat: THREE.Quaternion,
    posture: RiderPostureType,
    opts?: {
      pedalPhase?: number;
      steerAngle?: number;
      visible?: boolean;
    },
  ): void {
    const visible = opts?.visible ?? true;
    const pedalPhase = opts?.pedalPhase ?? 0;
    const steerAngle = opts?.steerAngle ?? 0;

    this.position.copy(seatWorldPos);
    const euler = new THREE.Euler().setFromQuaternion(seatWorldQuat, 'YXZ');
    this.yaw = euler.y;

    this.visualRoot.visible = visible;
    this.contactShadow.visible = false;
    this.visualRoot.scale.set(1, 1, 1);

    // Silence locomotion mixer weights while seated so manual rider posture holds cleanly
    (Object.keys(this.actions) as AnimStateName[]).forEach((k) => {
      this.animWeights[k] = 0;
      this.actions[k]?.setEffectiveWeight(0);
    });

    if (!this.usingExternalGlb && visible) {
      this.hips.position.set(0, 0, 0);
      this.hips.rotation.set(0, 0, 0);

      let chestX = -0.12;
      let leftThighX = 1.25;
      let rightThighX = 1.25;
      let leftShinX = -1.25;
      let rightShinX = -1.25;
      let legSplay = 0.14;
      let armX = 0.84;
      let foreArmX = 0.28;
      let armSplay = 0.14;

      switch (posture) {
        case 'motorcycle':
          chestX = -0.32;
          leftThighX = 0.88;
          rightThighX = 0.88;
          leftShinX = -1.18;
          rightShinX = -1.18;
          legSplay = 0.24;
          armX = 0.88;
          foreArmX = 0.42;
          armSplay = 0.16;
          break;
        case 'scooter':
          chestX = -0.12;
          leftThighX = 1.25;
          rightThighX = 1.25;
          leftShinX = -1.25;
          rightShinX = -1.25;
          legSplay = 0.14;
          armX = 0.84;
          foreArmX = 0.26;
          armSplay = 0.14;
          break;
        case 'bicycle': {
          const pedal = computePedalLimbAngles(pedalPhase);
          chestX = -0.34;
          leftThighX = pedal.leftThighX;
          rightThighX = pedal.rightThighX;
          leftShinX = pedal.leftShinX;
          rightShinX = pedal.rightShinX;
          legSplay = 0.13;
          armX = 0.82;
          foreArmX = 0.36;
          armSplay = 0.14;
          break;
        }
        case 'cycle_rickshaw': {
          const pedal = computePedalLimbAngles(pedalPhase);
          chestX = -0.24;
          leftThighX = pedal.leftThighX;
          rightThighX = pedal.rightThighX;
          leftShinX = pedal.leftShinX;
          rightShinX = pedal.rightShinX;
          legSplay = 0.14;
          armX = 0.84;
          foreArmX = 0.30;
          armSplay = 0.15;
          break;
        }
        case 'hand_cart':
          chestX = -0.10;
          leftThighX = 1.40;
          rightThighX = 1.40;
          leftShinX = -1.32;
          rightShinX = -1.32;
          legSplay = 0.14;
          armX = 0.82;
          foreArmX = 0.32;
          armSplay = 0.15;
          break;
        case 'rickshaw_cab':
          chestX = -0.10;
          leftThighX = 1.34;
          rightThighX = 1.34;
          leftShinX = -1.32;
          rightShinX = -1.32;
          legSplay = 0.15;
          armX = 0.84;
          foreArmX = 0.26;
          armSplay = 0.14;
          break;
        case 'car_driver':
          chestX = 0.06;
          leftThighX = 1.36;
          rightThighX = 1.36;
          leftShinX = -1.22;
          rightShinX = -1.22;
          legSplay = 0.14;
          armX = 0.88;
          foreArmX = 0.28;
          armSplay = 0.10;
          break;
        case 'boat_pilot':
          chestX = -0.08;
          leftThighX = 1.30;
          rightThighX = 1.30;
          leftShinX = -1.24;
          rightShinX = -1.24;
          legSplay = 0.16;
          armX = 0.78;
          foreArmX = 0.32;
          armSplay = 0.14;
          break;
        case 'aircraft_pilot':
          chestX = -0.04;
          leftThighX = 1.35;
          rightThighX = 1.35;
          leftShinX = -1.25;
          rightShinX = -1.25;
          legSplay = 0.14;
          armX = 0.80;
          foreArmX = 0.36;
          armSplay = 0.12;
          break;
      }

      const steerDiff = THREE.MathUtils.clamp(steerAngle, -0.45, 0.45) * 0.24;
      this.chest.rotation.set(chestX, steerDiff * 0.25, 0);
      this.headGroup.rotation.set(-chestX * 0.7, steerDiff * 0.45, 0);

      this.leftThigh.rotation.set(leftThighX, 0, -legSplay);
      this.rightThigh.rotation.set(rightThighX, 0, legSplay);
      this.leftShin.rotation.set(leftShinX, 0, 0);
      this.rightShin.rotation.set(rightShinX, 0, 0);

      this.leftUpperArm.rotation.set(armX + steerDiff, 0, armSplay);
      this.rightUpperArm.rotation.set(armX - steerDiff, 0, -armSplay);
      this.leftForeArm.rotation.set(foreArmX, 0, 0);
      this.rightForeArm.rotation.set(foreArmX, 0, 0);
    }

    this.group.position.copy(seatWorldPos);
    this.group.quaternion.copy(seatWorldQuat);
    this.visualRoot.rotation.set(0, 0, 0);
  }

  public syncTractorPose(tractorPos: THREE.Vector3, tractorYaw: number): void {
    const pos = new THREE.Vector3(
      tractorPos.x + Math.sin(tractorYaw) * 0.56,
      tractorPos.y + 1.4,
      tractorPos.z + Math.cos(tractorYaw) * 0.56,
    );
    const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, tractorYaw, 0));
    this.syncVehicleSeatPose(pos, quat, 'car_driver');
  }

  public syncMountedPose(bikePos: THREE.Vector3, bikeYaw: number, leanAngle: number): void {
    const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, bikeYaw, leanAngle, 'YXZ'));
    const offset = new THREE.Vector3(0, 0.945, 0.18).applyQuaternion(quat);
    this.syncVehicleSeatPose(bikePos.clone().add(offset), quat, 'motorcycle');
  }

  public syncFleetPose(
    vehiclePos: THREE.Vector3,
    vehicleYaw: number,
    pilotOffset: { y: number; z: number },
    hideInCabin: boolean,
  ): void {
    const offset = new THREE.Vector3(0, pilotOffset.y, pilotOffset.z).applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      vehicleYaw,
    );
    const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, vehicleYaw + Math.PI, 0));
    this.syncVehicleSeatPose(vehiclePos.clone().add(offset), quat, 'scooter', {
      visible: !hideInCabin,
    });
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

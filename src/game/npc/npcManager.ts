import * as THREE from 'three';
import type { CrowdDensity } from '../../config/gameConfig';
import { NPCS, WORLD_BOUNDS, type NpcDefinition } from '../../config/worldData';
import { groundHeightAt, type BoxObstacle } from '../physics/collisionMath';
import { getNpcDailyPace, stepNpcWaypoint } from './npcBehavior';
import { steerNpcToward } from './npcNavigation';
import {
  createInitialNpcRuntime,
  evaluatePlayerProximityReaction,
  inferNpcWorkRole,
  resolveScheduledNpcActivity,
  stepCitizenAmbientVariety,
  type NpcStateMachineRuntime,
} from './npcStateMachine';
import type {
  NpcActivityState,
  NpcExpressionType,
  NpcGestureType,
  NpcHeldProp,
  NpcLookTarget,
  NpcWorkRole,
  NpcWorkStepSpec,
  VehicleProximityPoint,
} from './npcTypes';
import { getWorkStepsForNpc, stepWorkRoutine } from './npcWorkActivities';

export interface NpcActor {
  def: NpcDefinition;
  role: NpcWorkRole;
  runtime: NpcStateMachineRuntime;
  currentWorkStep: NpcWorkStepSpec | null;
  group: THREE.Group;
  bodyPivot: THREE.Group;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftForearm: THREE.Object3D;
  rightForearm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  head: THREE.Object3D;
  browL: THREE.Mesh;
  browR: THREE.Mesh;
  eyeL: THREE.Mesh;
  eyeR: THREE.Mesh;
  pupilL: THREE.Mesh;
  pupilR: THREE.Mesh;
  mouthMesh: THREE.Mesh;
  markerRing: THREE.Mesh;
  props: Partial<Record<NpcHeldProp, THREE.Object3D>>;
  homeX: number;
  homeZ: number;
  pos: THREE.Vector3;
  yaw: number;
  walkPhase: number;
  patrolAngle: number;
  waypointIndex: number;
  blinkTimer: number;
  bossWaveRing?: THREE.Mesh;
}

export interface NpcWorkSfxEvent {
  npcId: string;
  kind: 'tea_simmer' | 'cup_clink' | 'scale_weigh' | 'cash_bell' | 'wrench_clank' | 'air_pump';
  gain: number;
}

export interface NpcDialogueVisualCue {
  npcId: string;
  gesture?: NpcGestureType;
  expression?: NpcExpressionType;
  lookTarget?: NpcLookTarget;
}

export interface NpcUpdateOptions {
  obstacles?: readonly BoxObstacle[];
  vehicles?: readonly VehicleProximityPoint[];
  playerSpeed?: number;
  recentCrashPos?: { x: number; z: number } | null;
  reputationXp?: number;
  crowdDensity?: CrowdDensity;
  dialogueCue?: NpcDialogueVisualCue | null;
  onWorkSfx?: (ev: NpcWorkSfxEvent) => void;
}

const _otherCoords: Array<{ id: string; x: number; z: number }> = [];

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

export class NpcManager {
  public root = new THREE.Group();
  public actors: NpcActor[] = [];
  private disposables: Array<{ dispose: () => void }> = [];
  private tapriSteamPuffs: THREE.Mesh[] = [];
  private kiranaCashDrawer?: THREE.Mesh;
  private customerScooterGroup?: THREE.Group;

  constructor(contactShadowMap: THREE.Texture) {
    const track = <T extends { dispose: () => void }>(d: T): T => {
      this.disposables.push(d);
      return d;
    };

    const skinMat = track(new THREE.MeshStandardMaterial({ color: 0xc2875e, roughness: 0.72 }));
    const hairMat = track(new THREE.MeshStandardMaterial({ color: 0x1d1916, roughness: 0.88 }));
    const eyeWhiteMat = track(new THREE.MeshStandardMaterial({ color: 0xf7f4ef, roughness: 0.35 }));
    const pupilMat = track(new THREE.MeshStandardMaterial({ color: 0x17120e, roughness: 0.25 }));
    const shoeMat = track(new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.85 }));
    const mouthMat = track(new THREE.MeshStandardMaterial({ color: 0x4f231a, roughness: 0.75 }));
    const metalMat = track(new THREE.MeshStandardMaterial({ color: 0xc9d0d6, roughness: 0.25, metalness: 0.82 }));
    const brassMat = track(new THREE.MeshStandardMaterial({ color: 0xdca73e, roughness: 0.3, metalness: 0.75 }));
    const clayMat = track(new THREE.MeshStandardMaterial({ color: 0xb55d37, roughness: 0.88 }));
    const teaLiquidMat = track(new THREE.MeshStandardMaterial({ color: 0x874f24, roughness: 0.35 }));
    const woodMat = track(new THREE.MeshStandardMaterial({ color: 0x6b4426, roughness: 0.82 }));
    const clothMat = track(new THREE.MeshStandardMaterial({ color: 0xf2d16b, roughness: 0.9 }));
    const riceMat = track(new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.88 }));
    const jholaMat = track(new THREE.MeshStandardMaterial({ color: 0x36694a, roughness: 0.86 }));
    const phoneBodyMat = track(new THREE.MeshStandardMaterial({ color: 0x1a1c22, roughness: 0.4 }));
    const phoneScreenMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x73d8ff,
        emissive: 0x2f8eb8,
        emissiveIntensity: 0.65,
        roughness: 0.2,
      }),
    );
    const pumpRedMat = track(new THREE.MeshStandardMaterial({ color: 0xc93b2b, roughness: 0.55 }));

    const shadowGeo = track(new THREE.CircleGeometry(0.54, 16));
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = track(
      new THREE.MeshBasicMaterial({
        map: contactShadowMap,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );

    // Sculpted stylized Indian human geometries (shared across NPCs for batching)
    const torsoGeo = track(new THREE.CylinderGeometry(0.21, 0.19, 0.54, 12));
    const pelvisGeo = track(new THREE.CylinderGeometry(0.18, 0.17, 0.16, 12));
    const kurtaSkirtGeo = track(new THREE.CylinderGeometry(0.19, 0.23, 0.24, 12, 1, true));
    const sareeSkirtGeo = track(new THREE.CylinderGeometry(0.18, 0.26, 0.74, 14));
    const palluSashGeo = track(new THREE.CylinderGeometry(0.218, 0.218, 0.52, 10, 1, true, -0.5, 1.3));
    const apronGeo = track(new THREE.CylinderGeometry(0.195, 0.215, 0.34, 12, 1, true, -0.9, 1.8));
    const collarGeo = track(new THREE.TorusGeometry(0.11, 0.025, 6, 14));

    const headGeo = track(new THREE.SphereGeometry(0.155, 14, 12));
    const earGeo = track(new THREE.SphereGeometry(0.035, 6, 6));
    const hairCapGeo = track(new THREE.SphereGeometry(0.162, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56));
    const bunGeo = track(new THREE.SphereGeometry(0.068, 10, 8));
    const eyeScleraGeo = track(new THREE.SphereGeometry(0.023, 8, 6));
    const pupilGeo = track(new THREE.SphereGeometry(0.013, 8, 6));
    const browGeo = track(new THREE.BoxGeometry(0.044, 0.011, 0.016));
    const noseGeo = track(new THREE.BoxGeometry(0.028, 0.042, 0.034));
    const mouthGeo = track(new THREE.SphereGeometry(0.028, 8, 6));

    const legGeo = track(new THREE.CapsuleGeometry(0.065, 0.48, 4, 8));
    legGeo.translate(0, -0.28, 0);
    const shoeGeo = track(new THREE.BoxGeometry(0.11, 0.075, 0.19));
    shoeGeo.translate(0, -0.66, 0.028);

    // Two-segment arm (upper + articulated forearm with hand)
    const upperArmGeo = track(new THREE.CapsuleGeometry(0.053, 0.17, 4, 8));
    upperArmGeo.translate(0, -0.11, 0);
    const forearmGeo = track(new THREE.CapsuleGeometry(0.046, 0.17, 4, 8));
    forearmGeo.translate(0, -0.1, 0);
    const handGeo = track(new THREE.SphereGeometry(0.048, 8, 8));
    handGeo.translate(0, -0.22, 0);

    // Prop geometries
    const kettleBodyGeo = track(new THREE.CylinderGeometry(0.09, 0.12, 0.18, 10));
    const kettleSpoutGeo = track(new THREE.CylinderGeometry(0.016, 0.026, 0.12, 6));
    const spoonGeo = track(new THREE.CylinderGeometry(0.011, 0.011, 0.28, 6));
    const kulhadGeo = track(new THREE.CylinderGeometry(0.048, 0.035, 0.09, 8));
    const kulhadTeaGeo = track(new THREE.CircleGeometry(0.042, 8));
    kulhadTeaGeo.rotateX(-Math.PI / 2);
    const packetGeo = track(new THREE.BoxGeometry(0.16, 0.2, 0.09));
    const bagGeo = track(new THREE.BoxGeometry(0.18, 0.24, 0.11));
    const scaleBarGeo = track(new THREE.BoxGeometry(0.32, 0.018, 0.018));
    const scalePanGeo = track(new THREE.CylinderGeometry(0.065, 0.045, 0.03, 8));
    const spannerGeo = track(new THREE.BoxGeometry(0.03, 0.24, 0.018));
    const pumpCylGeo = track(new THREE.CylinderGeometry(0.026, 0.028, 0.34, 8));
    const pumpHandleGeo = track(new THREE.BoxGeometry(0.14, 0.024, 0.024));
    const ragGeo = track(new THREE.BoxGeometry(0.13, 0.08, 0.04));
    const phoneGeo = track(new THREE.BoxGeometry(0.058, 0.11, 0.014));
    const basketGeo = track(new THREE.CylinderGeometry(0.14, 0.1, 0.11, 8));
    const marigoldMat = track(new THREE.MeshStandardMaterial({ color: 0xf49824, roughness: 0.72 }));

    const turbanRingGeo = track(new THREE.TorusGeometry(0.158, 0.062, 8, 18));
    const turbanCrownGeo = track(new THREE.SphereGeometry(0.148, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5));
    const markerGeo = track(new THREE.RingGeometry(0.65, 0.78, 24));
    markerGeo.rotateX(-Math.PI / 2);

    const buildPropMesh = (kind: NpcHeldProp): THREE.Group => {
      const p = new THREE.Group();
      p.visible = false;
      if (kind === 'kettle') {
        const body = new THREE.Mesh(kettleBodyGeo, metalMat);
        body.position.set(0, -0.02, 0.09);
        const spout = new THREE.Mesh(kettleSpoutGeo, metalMat);
        spout.rotation.x = Math.PI * 0.35;
        spout.position.set(0, 0.03, 0.2);
        p.add(body, spout);
      } else if (kind === 'spoon') {
        const stem = new THREE.Mesh(spoonGeo, metalMat);
        stem.rotation.x = Math.PI * 0.45;
        stem.position.set(0, -0.03, 0.12);
        p.add(stem);
      } else if (kind === 'kulhad') {
        const cup = new THREE.Mesh(kulhadGeo, clayMat);
        cup.position.set(0, 0.02, 0.05);
        const liquid = new THREE.Mesh(kulhadTeaGeo, teaLiquidMat);
        liquid.position.set(0, 0.062, 0.05);
        p.add(cup, liquid);
      } else if (kind === 'rice_packet') {
        const pack = new THREE.Mesh(packetGeo, riceMat);
        pack.position.set(0, 0.02, 0.09);
        p.add(pack);
      } else if (kind === 'grocery_bag') {
        const bag = new THREE.Mesh(bagGeo, jholaMat);
        bag.position.set(0, -0.1, 0.03);
        p.add(bag);
      } else if (kind === 'scale') {
        const bar = new THREE.Mesh(scaleBarGeo, brassMat);
        bar.position.set(0, 0.02, 0.1);
        const panL = new THREE.Mesh(scalePanGeo, brassMat);
        panL.position.set(-0.13, -0.08, 0.1);
        const panR = new THREE.Mesh(scalePanGeo, brassMat);
        panR.position.set(0.13, -0.08, 0.1);
        p.add(bar, panL, panR);
      } else if (kind === 'spanner') {
        const wrench = new THREE.Mesh(spannerGeo, metalMat);
        wrench.rotation.x = Math.PI * 0.48;
        wrench.position.set(0, 0, 0.11);
        p.add(wrench);
      } else if (kind === 'air_pump') {
        const cyl = new THREE.Mesh(pumpCylGeo, pumpRedMat);
        cyl.position.set(0, -0.14, 0.08);
        const h = new THREE.Mesh(pumpHandleGeo, woodMat);
        h.position.set(0, 0.03, 0.08);
        p.add(cyl, h);
      } else if (kind === 'cloth') {
        const rag = new THREE.Mesh(ragGeo, clothMat);
        rag.position.set(0, -0.01, 0.07);
        p.add(rag);
      } else if (kind === 'phone') {
        const frame = new THREE.Mesh(phoneGeo, phoneBodyMat);
        frame.position.set(0, 0.03, 0.05);
        frame.rotation.x = -0.35;
        const scr = new THREE.Mesh(phoneGeo, phoneScreenMat);
        scr.scale.set(0.84, 0.84, 0.4);
        scr.position.set(0, 0.032, 0.044);
        scr.rotation.x = -0.35;
        p.add(frame, scr);
      } else if (kind === 'flower_basket') {
        const bsk = new THREE.Mesh(basketGeo, woodMat);
        bsk.position.set(0, -0.03, 0.1);
        const fl = new THREE.Mesh(kulhadTeaGeo, marigoldMat);
        fl.scale.set(2.5, 1, 2.5);
        fl.position.set(0, 0.03, 0.1);
        p.add(bsk, fl);
      }
      return p;
    };

    for (let idx = 0; idx < NPCS.length; idx++) {
      const def = NPCS[idx];
      const role = inferNpcWorkRole(def);
      const runtime = createInitialNpcRuntime(def);
      const g = new THREE.Group();
      const bodyPivot = new THREE.Group();

      const topMat = track(
        new THREE.MeshStandardMaterial({
          color: def.outfitColor,
          roughness: 0.82,
          side: THREE.DoubleSide,
        }),
      );
      const botMat = track(
        new THREE.MeshStandardMaterial({
          color: def.secondaryColor,
          roughness: 0.8,
          side: THREE.DoubleSide,
        }),
      );

      // Torso & attire silhouette
      const torso = new THREE.Mesh(torsoGeo, topMat);
      torso.position.y = 1.14;
      torso.castShadow = true;

      const pelvis = new THREE.Mesh(pelvisGeo, botMat);
      pelvis.position.y = 0.82;
      bodyPivot.add(torso, pelvis);

      const collar = new THREE.Mesh(collarGeo, botMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 1.4, 0.01);
      bodyPivot.add(collar);

      if (def.isFemale) {
        const saree = new THREE.Mesh(sareeSkirtGeo, botMat);
        saree.position.y = 0.44;
        saree.castShadow = true;
        const pallu = new THREE.Mesh(palluSashGeo, botMat);
        pallu.position.set(0.01, 1.15, 0.01);
        pallu.rotation.z = 0.35;
        bodyPivot.add(saree, pallu);
      } else {
        const kurtaHem = new THREE.Mesh(kurtaSkirtGeo, topMat);
        kurtaHem.position.y = 0.77;
        bodyPivot.add(kurtaHem);
      }

      if (def.isShopkeeper || def.isMechanic) {
        const apron = new THREE.Mesh(apronGeo, botMat);
        apron.position.set(0, 0.84, 0.02);
        bodyPivot.add(apron);
      }

      // Sculpted expressive head with eyebrows + gaze pupils + mouth
      const head = new THREE.Group();
      head.position.y = 1.59;
      const cranium = new THREE.Mesh(headGeo, skinMat);
      cranium.scale.set(0.95, 1.04, 0.98);
      cranium.castShadow = true;
      head.add(cranium);

      const earL = new THREE.Mesh(earGeo, skinMat);
      earL.position.set(-0.15, -0.01, 0);
      const earR = new THREE.Mesh(earGeo, skinMat);
      earR.position.set(0.15, -0.01, 0);
      const nose = new THREE.Mesh(noseGeo, skinMat);
      nose.position.set(0, -0.02, 0.148);
      const mouthMesh = new THREE.Mesh(mouthGeo, mouthMat);
      mouthMesh.scale.set(1.15, 0.28, 0.55);
      mouthMesh.position.set(0, -0.062, 0.142);
      head.add(earL, earR, nose, mouthMesh);

      const eyeL = new THREE.Mesh(eyeScleraGeo, eyeWhiteMat);
      eyeL.position.set(-0.052, 0.015, 0.132);
      const eyeR = new THREE.Mesh(eyeScleraGeo, eyeWhiteMat);
      eyeR.position.set(0.052, 0.015, 0.132);
      const pupilL = new THREE.Mesh(pupilGeo, pupilMat);
      pupilL.position.set(-0.052, 0.015, 0.148);
      const pupilR = new THREE.Mesh(pupilGeo, pupilMat);
      pupilR.position.set(0.052, 0.015, 0.148);
      const browL = new THREE.Mesh(browGeo, hairMat);
      browL.position.set(-0.052, 0.048, 0.142);
      const browR = new THREE.Mesh(browGeo, hairMat);
      browR.position.set(0.052, 0.048, 0.142);
      head.add(eyeL, eyeR, pupilL, pupilR, browL, browR);

      if (def.hasGoldAccessories) {
        const goldMat = track(
          new THREE.MeshStandardMaterial({ color: 0xf4c44e, roughness: 0.22, metalness: 0.88 }),
        );
        const shadesMat = track(
          new THREE.MeshStandardMaterial({ color: 0x111216, roughness: 0.15, metalness: 0.5 }),
        );
        const shadeL = new THREE.Mesh(track(new THREE.BoxGeometry(0.055, 0.032, 0.02)), shadesMat);
        shadeL.position.set(-0.048, 0.018, 0.154);
        const shadeR = new THREE.Mesh(track(new THREE.BoxGeometry(0.055, 0.032, 0.02)), shadesMat);
        shadeR.position.set(0.048, 0.018, 0.154);
        const bridge = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.008, 0.015)), goldMat);
        bridge.position.set(0, 0.022, 0.156);
        head.add(shadeL, shadeR, bridge);

        const goldChain = new THREE.Mesh(track(new THREE.TorusGeometry(0.13, 0.018, 8, 16)), goldMat);
        goldChain.rotation.x = Math.PI / 2.2;
        goldChain.position.set(0, 1.36, 0.03);
        bodyPivot.add(goldChain);
      }

      if (def.hasTurban) {
        const turban = new THREE.Mesh(turbanRingGeo, botMat);
        turban.rotation.x = Math.PI / 2;
        turban.position.y = 0.08;
        turban.castShadow = true;
        const crown = new THREE.Mesh(turbanCrownGeo, botMat);
        crown.position.y = 0.085;
        head.add(turban, crown);
      } else {
        const hair = new THREE.Mesh(hairCapGeo, hairMat);
        hair.position.y = 0.022;
        head.add(hair);
        if (def.isFemale) {
          const bun = new THREE.Mesh(bunGeo, hairMat);
          bun.position.set(0, 0.01, -0.17);
          head.add(bun);
        }
      }
      bodyPivot.add(head);

      // Articulated 2-segment arms with forearm elbows & handheld props
      const leftArm = new THREE.Group();
      leftArm.position.set(-0.275, 1.35, 0);
      leftArm.add(new THREE.Mesh(upperArmGeo, topMat));
      const leftForearm = new THREE.Group();
      leftForearm.position.set(0, -0.22, 0);
      leftForearm.add(new THREE.Mesh(forearmGeo, skinMat), new THREE.Mesh(handGeo, skinMat));
      leftArm.add(leftForearm);

      const rightArm = new THREE.Group();
      rightArm.position.set(0.275, 1.35, 0);
      rightArm.add(new THREE.Mesh(upperArmGeo, topMat));
      const rightForearm = new THREE.Group();
      rightForearm.position.set(0, -0.22, 0);
      rightForearm.add(new THREE.Mesh(forearmGeo, skinMat), new THREE.Mesh(handGeo, skinMat));
      rightArm.add(rightForearm);

      const props: Partial<Record<NpcHeldProp, THREE.Object3D>> = {};
      const attachProp = (kind: NpcHeldProp, targetHand: THREE.Group) => {
        const m = buildPropMesh(kind);
        m.position.set(0, -0.22, 0);
        targetHand.add(m);
        props[kind] = m;
      };

      if (role === 'chaiwala') {
        attachProp('kettle', rightForearm);
        attachProp('spoon', rightForearm);
        attachProp('kulhad', leftForearm);
        attachProp('cloth', rightForearm);
      } else if (role === 'kirana') {
        attachProp('rice_packet', rightForearm);
        attachProp('scale', rightForearm);
        attachProp('grocery_bag', leftForearm);
        attachProp('cloth', rightForearm);
      } else if (role === 'mechanic') {
        attachProp('spanner', rightForearm);
        attachProp('air_pump', rightForearm);
        attachProp('cloth', rightForearm);
      } else if (role === 'vendor') {
        attachProp('flower_basket', rightForearm);
        attachProp('kulhad', rightForearm);
      } else {
        attachProp('phone', rightForearm);
        attachProp('kulhad', rightForearm);
        if (def.id.includes('shopper')) {
          attachProp('grocery_bag', leftForearm);
        }
      }

      bodyPivot.add(leftArm, rightArm);

      // Rounded legs + shoes attached to root group
      const leftLeg = new THREE.Group();
      leftLeg.position.set(-0.11, 0.78, 0);
      leftLeg.add(new THREE.Mesh(legGeo, botMat), new THREE.Mesh(shoeGeo, shoeMat));
      const rightLeg = new THREE.Group();
      rightLeg.position.set(0.11, 0.78, 0);
      rightLeg.add(new THREE.Mesh(legGeo, botMat), new THREE.Mesh(shoeGeo, shoeMat));

      if (def.isFemale) {
        leftLeg.scale.set(0.72, 1, 0.72);
        rightLeg.scale.set(0.72, 1, 0.72);
      }

      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      shadow.position.y = 0.015;

      const markerMat = track(
        new THREE.MeshBasicMaterial({
          color: 0xffc145,
          transparent: true,
          opacity: 0.58,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      const markerRing = new THREE.Mesh(markerGeo, markerMat);
      markerRing.position.y = 0.03;
      markerRing.visible = false;

      g.add(bodyPivot, leftLeg, rightLeg, shadow, markerRing);

      const y = groundHeightAt(def.x, def.z);
      g.position.set(def.x, y, def.z);
      g.rotation.y = def.yaw;
      this.root.add(g);

      let bossWaveRing: THREE.Mesh | undefined;
      if (def.id === 'bhau_singh') {
        g.scale.setScalar(1.12);
        const waveGeo = track(new THREE.RingGeometry(0.85, 1.05, 32));
        waveGeo.rotateX(-Math.PI / 2);
        const waveMat = track(
          new THREE.MeshBasicMaterial({
            color: 0xe84830,
            transparent: true,
            opacity: 0.72,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        bossWaveRing = new THREE.Mesh(waveGeo, waveMat);
        bossWaveRing.position.y = 0.06;
        bossWaveRing.visible = false;
        g.add(bossWaveRing);
      } else if (def.isVillain) {
        g.scale.setScalar(1.04);
      }

      const workSteps = getWorkStepsForNpc(def.id);
      this.actors.push({
        def,
        role,
        runtime,
        currentWorkStep: workSteps ? workSteps[0] : null,
        group: g,
        bodyPivot,
        leftArm,
        rightArm,
        leftForearm,
        rightForearm,
        leftLeg,
        rightLeg,
        head,
        browL,
        browR,
        eyeL,
        eyeR,
        pupilL,
        pupilR,
        mouthMesh,
        markerRing,
        props,
        homeX: def.x,
        homeZ: def.z,
        pos: new THREE.Vector3(def.x, y, def.z),
        yaw: def.yaw,
        walkPhase: idx * 0.9,
        patrolAngle: idx * 1.1,
        waypointIndex: 1,
        blinkTimer: (idx % 5) * 0.75,
        bossWaveRing,
      });
    }

    // Build Signature Interactive Workstations beside Tapri, Kirana & Garage
    this.buildWorkstations(track, woodMat, metalMat, brassMat, clayMat, pumpRedMat);
  }

  private buildWorkstations(
    track: <T extends { dispose: () => void }>(d: T) => T,
    woodMat: THREE.Material,
    metalMat: THREE.Material,
    brassMat: THREE.Material,
    clayMat: THREE.Material,
    paintMat: THREE.Material,
  ): void {
    // 1. Chacha Ram's Tapri Counter Stove & Boiling Patila (-5.8, y, 13.1)
    const tapriY = groundHeightAt(-5.8, 13.1);
    const tapriStation = new THREE.Group();
    tapriStation.position.set(-5.85, tapriY, 13.15);
    const stoveGeo = track(new THREE.BoxGeometry(0.68, 0.78, 0.56));
    const stove = new THREE.Mesh(stoveGeo, woodMat);
    stove.position.y = 0.39;
    const burnerGeo = track(new THREE.CylinderGeometry(0.18, 0.2, 0.06, 10));
    const burner = new THREE.Mesh(burnerGeo, metalMat);
    burner.position.set(0, 0.81, 0);
    const patilaGeo = track(new THREE.CylinderGeometry(0.16, 0.14, 0.18, 12));
    const patila = new THREE.Mesh(patilaGeo, metalMat);
    patila.position.set(0, 0.92, 0);
    const stackCupGeo = track(new THREE.CylinderGeometry(0.045, 0.032, 0.08, 8));
    for (let k = 0; k < 3; k++) {
      const c = new THREE.Mesh(stackCupGeo, clayMat);
      c.position.set(0.22, 0.82 + k * 0.055, 0.12);
      tapriStation.add(c);
    }
    const steamGeo = track(new THREE.SphereGeometry(0.07, 6, 5));
    const steamMat = track(
      new THREE.MeshBasicMaterial({ color: 0xf6efe5, transparent: true, opacity: 0.42, depthWrite: false }),
    );
    for (let s = 0; s < 3; s++) {
      const puff = new THREE.Mesh(steamGeo, steamMat);
      puff.position.set((s - 1) * 0.04, 1.05 + s * 0.14, 0);
      this.tapriSteamPuffs.push(puff);
      tapriStation.add(puff);
    }
    tapriStation.add(stove, burner, patila);
    this.root.add(tapriStation);

    // 2. Lala Gupta Kirana Weighing Table & Cash Drawer (Galla) (-18.1, y, -13.15)
    const kiranaY = groundHeightAt(-18.1, -13.15);
    const kiranaStation = new THREE.Group();
    kiranaStation.position.set(-18.1, kiranaY, -13.15);
    const tbl = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.78, 0.62)), woodMat);
    tbl.position.y = 0.39;
    const scalePole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.015, 0.02, 0.44, 8)), brassMat);
    scalePole.position.set(0.16, 1.0, 0);
    const scaleBeam = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.02, 0.02)), brassMat);
    scaleBeam.position.set(0.16, 1.2, 0);
    const cashDrawer = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.14, 0.28)), brassMat);
    cashDrawer.position.set(-0.22, 0.85, 0.02);
    this.kiranaCashDrawer = cashDrawer;
    kiranaStation.add(tbl, scalePole, scaleBeam, cashDrawer);
    this.root.add(kiranaStation);

    // 3. Mechanic Raju's Customer Scooter & Tool Stand at Garage Bay (38.3, y, -17.3)
    const mechY = groundHeightAt(38.3, -17.3);
    const scooter = new THREE.Group();
    scooter.position.set(38.3, mechY, -17.3);
    scooter.rotation.y = Math.PI * 0.18;
    const tireGeo = track(new THREE.TorusGeometry(0.24, 0.07, 8, 16));
    const darkMat = track(new THREE.MeshStandardMaterial({ color: 0x1b1e23, roughness: 0.9 }));
    const fw = new THREE.Mesh(tireGeo, darkMat);
    fw.rotation.y = Math.PI / 2;
    fw.position.set(0, 0.28, 0.56);
    const rw = new THREE.Mesh(tireGeo, darkMat);
    rw.rotation.y = Math.PI / 2;
    rw.position.set(0, 0.28, -0.52);
    const deck = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.26, 0.98)), paintMat);
    deck.position.set(0, 0.44, -0.05);
    const shield = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.58, 0.14)), paintMat);
    shield.position.set(0, 0.72, 0.46);
    const handle = new THREE.Mesh(track(new THREE.BoxGeometry(0.62, 0.06, 0.08)), metalMat);
    handle.position.set(0, 1.04, 0.42);
    scooter.add(fw, rw, deck, shield, handle);
    this.customerScooterGroup = scooter;
    this.root.add(scooter);
  }

  public getActorWorkSummary(npcId: string): { state: NpcActivityState; stepLabel?: string; hindiStepLabel?: string } | null {
    const actor = this.actors.find((a) => a.def.id === npcId);
    if (!actor) return null;
    return {
      state: actor.runtime.state,
      stepLabel: actor.currentWorkStep?.label,
      hindiStepLabel: actor.currentWorkStep?.hindiLabel,
    };
  }

  public triggerServiceOneShot(
    npcId: string,
    kind: 'serve_chai' | 'weigh_pack' | 'repair_bike',
    durationSec = 3.2,
  ): void {
    const actor = this.actors.find((a) => a.def.id === npcId);
    if (!actor) return;
    actor.runtime.oneShotServiceId = kind;
    actor.runtime.oneShotServiceTimer = durationSec;
  }

  private applyPropVisibility(actor: NpcActor, activeProp: NpcHeldProp): void {
    for (const [key, mesh] of Object.entries(actor.props)) {
      if (mesh) {
        mesh.visible = key === activeProp;
      }
    }
  }

  private applyFacialExpression(
    actor: NpcActor,
    expression: NpcExpressionType,
    isVoiceActive: boolean,
    mouthOpen: number,
    lookTarget: NpcLookTarget,
    dt: number,
    t: number,
  ): void {
    // Periodic natural blinking
    actor.blinkTimer += dt;
    const blinkCycle = actor.blinkTimer % 4.1;
    const isBlinking = blinkCycle > 3.96;
    const targetEyeScaleY = isBlinking ? 0.12 : expression === 'laughing' ? 0.55 : 1.0;
    actor.eyeL.scale.y = THREE.MathUtils.damp(actor.eyeL.scale.y, targetEyeScaleY, 24, dt);
    actor.eyeR.scale.y = THREE.MathUtils.damp(actor.eyeR.scale.y, targetEyeScaleY, 24, dt);

    // Subtle gaze shift in pupils
    let lookShiftX = 0;
    let lookShiftY = 0;
    if (lookTarget === 'work') lookShiftY = -0.005;
    else if (lookTarget === 'away') lookShiftX = Math.sin(t * 0.8 + actor.walkPhase) * 0.008;
    actor.pupilL.position.x = -0.052 + lookShiftX;
    actor.pupilR.position.x = 0.052 + lookShiftX;
    actor.pupilL.position.y = 0.015 + lookShiftY;
    actor.pupilR.position.y = 0.015 + lookShiftY;

    // Eyebrows & mouth shapes
    let browY = 0.048;
    let browTiltL = 0;
    let browTiltR = 0;
    let mouthWidth = 1.15;
    let mouthHeight = 0.28;

    if (expression === 'angry') {
      browY = 0.04;
      browTiltL = -0.32;
      browTiltR = 0.32;
      mouthWidth = 0.9;
      mouthHeight = 0.24;
    } else if (expression === 'happy' || expression === 'laughing') {
      browY = 0.055;
      browTiltL = 0.08;
      browTiltR = -0.08;
      mouthWidth = 1.38;
      mouthHeight = expression === 'laughing' ? 0.72 + Math.abs(Math.sin(t * 9)) * 0.32 : 0.36;
    } else if (expression === 'surprised') {
      browY = 0.06;
      mouthWidth = 0.75;
      mouthHeight = 0.78;
    } else if (expression === 'worried' || expression === 'sad') {
      browY = 0.047;
      browTiltL = 0.24;
      browTiltR = -0.24;
      mouthWidth = 0.95;
      mouthHeight = 0.22;
    } else if (expression === 'confused') {
      browY = 0.05;
      browTiltL = 0.22;
      browTiltR = -0.06;
      mouthWidth = 0.88;
    }

    actor.browL.position.y = THREE.MathUtils.damp(actor.browL.position.y, browY, 14, dt);
    actor.browR.position.y = THREE.MathUtils.damp(actor.browR.position.y, browY, 14, dt);
    actor.browL.rotation.z = THREE.MathUtils.damp(actor.browL.rotation.z, browTiltL, 14, dt);
    actor.browR.rotation.z = THREE.MathUtils.damp(actor.browR.rotation.z, browTiltR, 14, dt);

    const targetMouthY = isVoiceActive ? Math.max(mouthHeight, 0.28 + mouthOpen * 0.88) : mouthHeight;
    actor.mouthMesh.scale.x = THREE.MathUtils.damp(actor.mouthMesh.scale.x, mouthWidth, 16, dt);
    actor.mouthMesh.scale.y = THREE.MathUtils.damp(actor.mouthMesh.scale.y, targetMouthY, 18, dt);
  }

  private applyLimbPose(
    actor: NpcActor,
    params: {
      gesture: NpcGestureType;
      state: NpcActivityState;
      crouch: number;
      walkSwing: number;
      isMoving: boolean;
      isVoiceActive: boolean;
      dt: number;
      t: number;
      seed: number;
    },
  ): void {
    const { gesture, state, crouch, walkSwing, isMoving, isVoiceActive, dt, t, seed } = params;
    const damp = (cur: number, target: number, lambda = 12) => THREE.MathUtils.damp(cur, target, lambda, dt);

    let bodyY = -crouch * 0.28;
    let torsoLeanX = crouch * 0.34;
    let lLegX = isMoving ? walkSwing : 0;
    let rLegX = isMoving ? -walkSwing : 0;

    let lArmX = isMoving ? -walkSwing * 0.68 : 0;
    let rArmX = isMoving ? walkSwing * 0.68 : 0;
    let lArmZ = -0.05;
    let rArmZ = 0.05;
    let lForeX = isMoving ? -0.18 : -0.08;
    let rForeX = isMoving ? -0.18 : -0.08;
    let lForeZ = 0;
    let rForeZ = 0;

    if (state === 'sitting') {
      bodyY = -0.34;
      torsoLeanX = -0.05;
      lLegX = -1.35;
      rLegX = -1.35;
      lArmX = -0.25;
      rArmX = -0.25;
      lForeX = -0.5;
      rForeX = -0.5;
    }

    if (!isMoving) {
      if (gesture === 'namaste') {
        lArmX = -0.55;
        rArmX = -0.55;
        lArmZ = 0.28;
        rArmZ = -0.28;
        lForeX = -1.1;
        rForeX = -1.1;
        lForeZ = 0.35;
        rForeZ = -0.35;
      } else if (gesture === 'wave') {
        rArmX = -1.1;
        rArmZ = 0.48 + Math.sin(t * 7.5) * 0.25;
        rForeX = -1.2;
      } else if (gesture === 'thumbs_up') {
        rArmX = -0.62;
        rArmZ = 0.14;
        rForeX = -0.95;
      } else if (gesture === 'point') {
        rArmX = -1.18 + Math.sin(t * 3.0) * 0.06;
        rForeX = -0.12;
      } else if (gesture === 'arms_crossed') {
        lArmX = -0.36;
        rArmX = -0.36;
        lArmZ = 0.24;
        rArmZ = -0.24;
        lForeX = -1.22;
        rForeX = -1.22;
        lForeZ = 0.52;
        rForeZ = -0.52;
      } else if (gesture === 'hand_on_waist') {
        lArmX = -0.22;
        lArmZ = -0.32;
        lForeX = -0.95;
        lForeZ = 0.42;
      } else if (gesture === 'shrug') {
        lArmX = -0.35;
        rArmX = -0.35;
        lArmZ = -0.32;
        rArmZ = 0.32;
        lForeX = -0.85;
        rForeX = -0.85;
      } else if (gesture === 'open_palm') {
        rArmX = -0.52 + Math.sin(t * 4.2 + seed) * 0.14;
        rArmZ = 0.22;
        rForeX = -0.62;
        lArmX = -0.26;
        lForeX = -0.4;
      } else if (gesture === 'pour_tea') {
        rArmX = -0.78 + Math.sin(t * 4.5) * 0.12;
        rArmZ = -0.12;
        rForeX = -0.68;
        lArmX = -0.64;
        lArmZ = 0.16;
        lForeX = -0.82;
      } else if (gesture === 'stir_tea') {
        rArmX = -0.62 + Math.sin(t * 6.8) * 0.14;
        rArmZ = Math.cos(t * 6.8) * 0.16;
        rForeX = -0.72;
        lArmX = -0.22;
        lForeX = -0.4;
      } else if (gesture === 'weigh_scale') {
        rArmX = -0.85 + Math.sin(t * 3.4) * 0.08;
        rForeX = -0.6;
        lArmX = -0.42;
        lForeX = -0.65;
      } else if (gesture === 'pack_bag') {
        lArmX = -0.6 + Math.sin(t * 4.8) * 0.14;
        rArmX = -0.6 - Math.sin(t * 4.8) * 0.14;
        lForeX = -0.82;
        rForeX = -0.82;
      } else if (gesture === 'use_spanner') {
        rArmX = -0.76 + Math.sin(t * 7.2) * 0.22;
        rForeX = -0.58 + Math.cos(t * 7.2) * 0.18;
        lArmX = -0.48;
        lForeX = -0.5;
      } else if (gesture === 'pump_tyre') {
        const pumpOsc = Math.sin(t * 6.2) * 0.24;
        rArmX = -0.65 + pumpOsc;
        lArmX = -0.65 + pumpOsc;
        rForeX = -0.55 - pumpOsc * 0.5;
        lForeX = -0.55 - pumpOsc * 0.5;
        torsoLeanX += Math.max(0, pumpOsc * 0.35);
      } else if (gesture === 'talk_cycle') {
        const amp = isVoiceActive ? 1.0 : 0.45;
        rArmX = -0.42 + Math.sin(t * 5.2 + seed) * 0.22 * amp;
        rForeX = -0.65 + Math.cos(t * 4.4) * 0.15 * amp;
        lArmX = -0.22 + Math.cos(t * 3.9 + seed) * 0.14 * amp;
        lForeX = -0.45;
      }

      if (state === 'using_phone') {
        rArmX = -0.62;
        rArmZ = -0.18;
        rForeX = -1.12;
      } else if (state === 'drinking') {
        rArmX = -0.78;
        rArmZ = -0.16;
        rForeX = -1.25 + Math.sin(t * 1.4) * 0.18;
      }
    }

    actor.bodyPivot.position.y = damp(actor.bodyPivot.position.y, bodyY, 10);
    actor.bodyPivot.rotation.x = damp(actor.bodyPivot.rotation.x, torsoLeanX, 10);
    actor.leftLeg.rotation.x = damp(actor.leftLeg.rotation.x, lLegX, 14);
    actor.rightLeg.rotation.x = damp(actor.rightLeg.rotation.x, rLegX, 14);
    actor.leftArm.rotation.x = damp(actor.leftArm.rotation.x, lArmX);
    actor.rightArm.rotation.x = damp(actor.rightArm.rotation.x, rArmX);
    actor.leftArm.rotation.z = damp(actor.leftArm.rotation.z, lArmZ);
    actor.rightArm.rotation.z = damp(actor.rightArm.rotation.z, rArmZ);
    actor.leftForearm.rotation.x = damp(actor.leftForearm.rotation.x, lForeX);
    actor.rightForearm.rotation.x = damp(actor.rightForearm.rotation.x, rForeX);
    actor.leftForearm.rotation.z = damp(actor.leftForearm.rotation.z, lForeZ);
    actor.rightForearm.rotation.z = damp(actor.rightForearm.rotation.z, rForeZ);
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    activeTargetNpcId?: string,
    talkingNpcId?: string,
    worldTimeHours = 10,
    voiceCue?: { npcId: string | null; isSpeaking: boolean; mouthOpen: number },
    combatCue?: {
      active: boolean;
      enemyId: string | null;
      shockwaveActive: boolean;
      shockwaveRadius: number;
      defeated: boolean;
    },
    hornActive = false,
    options?: NpcUpdateOptions,
  ): void {
    const t = performance.now() * 0.001;
    const pace = getNpcDailyPace(worldTimeHours);
    const crowdDensity: CrowdDensity = options?.crowdDensity ?? 'high';
    const maxDrawDist = crowdDensity === 'low' ? 78 : crowdDensity === 'medium' ? 105 : 135;
    const fullDetailDist = crowdDensity === 'low' ? 26 : 38;
    const obstacles = options?.obstacles ?? [];
    const vehicles = options?.vehicles ?? [];
    const playerSpeed = options?.playerSpeed ?? 0;
    const reputationXp = options?.reputationXp ?? 0;
    const recentCrashPos = options?.recentCrashPos ?? null;

    // Gentle tapri boiling steam motion
    for (let s = 0; s < this.tapriSteamPuffs.length; s++) {
      const puff = this.tapriSteamPuffs[s];
      const phase = (t * 0.75 + s * 0.33) % 1;
      puff.position.y = 1.02 + phase * 0.42;
      puff.scale.setScalar(0.6 + phase * 0.8);
    }

    // Kirana cash drawer subtle open animation when Lala Gupta is in cash_drawer step
    if (this.kiranaCashDrawer) {
      const gupta = this.actors.find((a) => a.def.id === 'lala_gupta');
      const drawerOpen =
        gupta?.currentWorkStep?.id === 'cash_drawer' ||
        gupta?.runtime.oneShotServiceId === 'weigh_pack';
      this.kiranaCashDrawer.position.z = THREE.MathUtils.damp(
        this.kiranaCashDrawer.position.z,
        drawerOpen ? 0.16 : 0.02,
        10,
        dt,
      );
    }

    // Build shared pedestrian list once per frame
    _otherCoords.length = 0;
    for (let i = 0; i < this.actors.length; i++) {
      const act = this.actors[i];
      if (act.group.visible) {
        _otherCoords.push({ id: act.def.id, x: act.pos.x, z: act.pos.z });
      }
    }

    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      const distToPlayer = Math.hypot(playerPos.x - a.pos.x, playerPos.z - a.pos.z);
      const isQuestTarget = a.def.id === activeTargetNpcId;
      const isTalking = talkingNpcId === a.def.id;

      // Respect crowd density filter for optional ambient citizens
      const isAmbientOnly =
        a.def.id.startsWith('walker_') ||
        a.def.id.startsWith('bench_') ||
        a.def.id.startsWith('bazaar_shopper_') ||
        a.def.id.startsWith('bus_waiter_') ||
        a.def.id === 'tapri_customer_brijesh';

      const schedule = resolveScheduledNpcActivity(a.def, a.role, worldTimeHours, i);
      if (
        !isQuestTarget &&
        !isTalking &&
        (distToPlayer > maxDrawDist ||
          (crowdDensity === 'low' && isAmbientOnly && i % 2 === 0) ||
          (!schedule.crowdActiveAtNight && isAmbientOnly && worldTimeHours >= 22))
      ) {
        a.group.visible = false;
        continue;
      }

      a.group.visible = true;
      const isNearDetail = isQuestTarget || isTalking || distToPlayer <= fullDetailDist;
      const isVoiceActive = Boolean(voiceCue?.isSpeaking && voiceCue.npcId === a.def.id && isTalking);

      a.markerRing.visible = isQuestTarget;
      if (isQuestTarget) {
        const s = 1 + Math.sin(t * 4) * 0.1;
        a.markerRing.scale.set(s, s, 1);
      }

      if (a.runtime.reactionCooldown > 0) {
        a.runtime.reactionCooldown = Math.max(0, a.runtime.reactionCooldown - dt);
      }
      if (a.runtime.oneShotServiceTimer > 0) {
        a.runtime.oneShotServiceTimer = Math.max(0, a.runtime.oneShotServiceTimer - dt);
        if (a.runtime.oneShotServiceTimer <= 0) {
          a.runtime.oneShotServiceId = 'none';
        }
      }
      if (distToPlayer > 7.5) {
        a.runtime.greetedRecently = false;
      }

      // Update work step cycle for Chacha Ram, Lala Gupta & Mechanic Raju
      const workSteps = getWorkStepsForNpc(a.def.id);
      if (workSteps) {
        const res = stepWorkRoutine(workSteps, a.runtime.workStepIndex, a.runtime.workStepElapsed, dt);
        a.runtime.workStepIndex = res.stepIndex;
        a.runtime.workStepElapsed = res.elapsed;
        a.currentWorkStep = res.currentStep;

        if (
          res.enteredNewStep &&
          res.currentStep.sfxKind &&
          distToPlayer < 22 &&
          !isTalking &&
          options?.onWorkSfx
        ) {
          options.onWorkSfx({
            npcId: a.def.id,
            kind: res.currentStep.sfxKind,
            gain: Math.max(0.08, 1 - distToPlayer / 22),
          });
        }
      }

      // Evaluate player proximity / horn / sprint / crash reactions
      const recentCrashNearby = Boolean(
        recentCrashPos && Math.hypot(a.pos.x - recentCrashPos.x, a.pos.z - recentCrashPos.z) < 15,
      );
      const mustFinish = Boolean(a.currentWorkStep?.mustFinishBeforeInterrupt);
      const reaction = evaluatePlayerProximityReaction({
        npcId: a.def.id,
        role: a.role,
        npcX: a.pos.x,
        npcZ: a.pos.z,
        playerX: playerPos.x,
        playerZ: playerPos.z,
        playerSpeed,
        hornActive,
        recentCrashNearby,
        reputationXp,
        isTalkingToMe: isTalking,
        isVoiceActive,
        mustFinishWorkStep: mustFinish,
        reactionCooldown: a.runtime.reactionCooldown,
        greetedRecently: a.runtime.greetedRecently,
      });

      let desiredState: NpcActivityState = schedule.activity;
      let desiredGesture: NpcGestureType = schedule.gesture;
      let desiredExpression: NpcExpressionType = schedule.expression;
      let desiredProp: NpcHeldProp = schedule.prop;
      let desiredLook: NpcLookTarget = 'away';
      let crouchAmount = 0;
      let isMoving = false;
      let walkSwing = 0;

      // Apply service one-shot override (buying chai / weighing groceries / repairing bike)
      if (a.runtime.oneShotServiceId !== 'none') {
        if (a.runtime.oneShotServiceId === 'serve_chai') {
          desiredState = 'working';
          desiredGesture = a.runtime.oneShotServiceTimer > 1.6 ? 'pour_tea' : 'open_palm';
          desiredExpression = 'happy';
          desiredProp = a.runtime.oneShotServiceTimer > 1.6 ? 'kettle' : 'kulhad';
          desiredLook = 'player';
        } else if (a.runtime.oneShotServiceId === 'weigh_pack') {
          desiredState = 'working';
          desiredGesture = a.runtime.oneShotServiceTimer > 1.5 ? 'weigh_scale' : 'pack_bag';
          desiredExpression = 'happy';
          desiredProp = a.runtime.oneShotServiceTimer > 1.5 ? 'scale' : 'grocery_bag';
          desiredLook = 'work';
        } else if (a.runtime.oneShotServiceId === 'repair_bike') {
          desiredState = 'working';
          desiredGesture = a.runtime.oneShotServiceTimer > 1.5 ? 'use_spanner' : 'pump_tyre';
          desiredExpression = 'happy';
          desiredProp = a.runtime.oneShotServiceTimer > 1.5 ? 'spanner' : 'air_pump';
          crouchAmount = 0.52;
          desiredLook = 'vehicle';
        }
      } else if (workSteps && a.currentWorkStep) {
        desiredState = a.currentWorkStep.activity;
        desiredGesture = a.currentWorkStep.gesture;
        desiredExpression = a.currentWorkStep.expression;
        desiredProp = a.currentWorkStep.prop;
        desiredLook = a.currentWorkStep.lookTarget;
        crouchAmount = a.currentWorkStep.crouchAmount ?? 0;
      } else if (a.role === 'citizen' && a.def.behavior === 'idle' && !a.def.id.includes('bench')) {
        stepCitizenAmbientVariety(a.runtime, dt, i + 1);
        desiredState = a.runtime.state;
        desiredGesture = a.runtime.microGesture;
        desiredExpression = a.runtime.expression;
        desiredProp = a.runtime.heldProp;
      }

      if (reaction && reaction.overrideState) {
        if (reaction.reason === 'horn' || reaction.reason === 'sprint_dodge' || reaction.reason === 'crash_shock') {
          a.runtime.reactionCooldown = 3.2;
          a.runtime.evadeX = reaction.evadeX;
          a.runtime.evadeZ = reaction.evadeZ;
        } else if (reaction.reason === 'approach_greet' || reaction.reason === 'respect_greet') {
          a.runtime.greetedRecently = true;
          a.runtime.reactionCooldown = 6.0;
        }

        desiredState = reaction.overrideState;
        if (!isTalking || a.runtime.oneShotServiceId === 'none') {
          desiredGesture = reaction.gesture ?? desiredGesture;
          desiredExpression = reaction.expression ?? desiredExpression;
        }
        desiredLook = reaction.lookTarget ?? 'player';

        // During dialogue, honor current DialogueLine / Choice gesture cue cleanly
        if (isTalking && options?.dialogueCue && options.dialogueCue.npcId === a.def.id) {
          if (a.runtime.oneShotServiceId === 'none') {
            desiredGesture = options.dialogueCue.gesture ?? desiredGesture;
            desiredExpression = options.dialogueCue.expression ?? desiredExpression;
            desiredLook = options.dialogueCue.lookTarget ?? 'player';
          }
          // Subtle natural glance back toward kettle/work mid-conversation every few seconds
          if (workSteps && Math.sin(t * 0.75) > 0.75) {
            desiredLook = 'work';
          }
        }
      }

      a.runtime.state = desiredState;
      a.runtime.microGesture = desiredGesture;
      a.runtime.expression = desiredExpression;
      a.runtime.lookTarget = desiredLook;
      a.runtime.heldProp = desiredProp;

      // Facing / Navigation Movement
      if (isTalking || desiredState === 'greeting' || desiredState === 'scared' || desiredState === 'reacting') {
        const targetYaw = Math.atan2(-(playerPos.x - a.pos.x), -(playerPos.z - a.pos.z));
        a.yaw = dampAngle(a.yaw, targetYaw, 8, dt);

        if (
          (desiredState === 'scared' || desiredState === 'reacting' || desiredState === 'running') &&
          (Math.abs(a.runtime.evadeX) > 0.05 || Math.abs(a.runtime.evadeZ) > 0.05)
        ) {
          const evadeStep = steerNpcToward({
            x: a.pos.x,
            z: a.pos.z,
            targetX: a.pos.x + a.runtime.evadeX,
            targetZ: a.pos.z + a.runtime.evadeZ,
            speed: desiredState === 'running' ? 3.2 : 2.1,
            dt,
            npcId: a.def.id,
            worldHalfSize: WORLD_BOUNDS.playableHalfSize,
            context: { obstacles, vehicles, otherNpcs: _otherCoords },
          });
          a.pos.x = evadeStep.x;
          a.pos.z = evadeStep.z;
          a.pos.y = groundHeightAt(a.pos.x, a.pos.z);
          a.runtime.evadeX *= Math.exp(-3.5 * dt);
          a.runtime.evadeZ *= Math.exp(-3.5 * dt);
          if (evadeStep.movedDist > 0.01) {
            isMoving = true;
            a.walkPhase += evadeStep.movedDist * 3.4;
            walkSwing = Math.sin(a.walkPhase) * 0.45;
          }
        }
      } else if (
        (desiredState === 'walking' || desiredState === 'returning_home') &&
        a.def.waypoints &&
        a.def.waypoints.length >= 2
      ) {
        const rawStep = stepNpcWaypoint(
          a.pos.x,
          a.pos.z,
          a.def.waypoints,
          a.waypointIndex,
          1.45 * pace,
          dt,
        );
        const steered = steerNpcToward({
          x: a.pos.x,
          z: a.pos.z,
          targetX: rawStep.x,
          targetZ: rawStep.z,
          speed: 1.5 * pace,
          dt,
          npcId: a.def.id,
          worldHalfSize: WORLD_BOUNDS.playableHalfSize,
          context: { obstacles, vehicles, otherNpcs: _otherCoords },
        });
        a.waypointIndex = rawStep.waypointIndex;
        a.pos.x = steered.x;
        a.pos.z = steered.z;
        a.pos.y = groundHeightAt(a.pos.x, a.pos.z);

        if (steered.movedDist > 0.002) {
          isMoving = true;
          const targetYaw = Math.atan2(-steered.dx, -steered.dz);
          a.yaw = dampAngle(a.yaw, targetYaw, 7, dt);
          a.walkPhase += steered.movedDist * 3.1;
          walkSwing = Math.sin(a.walkPhase) * 0.48;
        }
      } else if (a.def.behavior === 'walking' && a.def.patrolRadius) {
        a.patrolAngle += dt * 0.32 * pace;
        const tx = a.homeX + Math.cos(a.patrolAngle) * a.def.patrolRadius;
        const tz = a.homeZ + Math.sin(a.patrolAngle) * a.def.patrolRadius;
        const steered = steerNpcToward({
          x: a.pos.x,
          z: a.pos.z,
          targetX: tx,
          targetZ: tz,
          speed: 1.45 * pace,
          dt,
          npcId: a.def.id,
          worldHalfSize: WORLD_BOUNDS.playableHalfSize,
          context: { obstacles, vehicles, otherNpcs: _otherCoords },
        });
        a.pos.x = steered.x;
        a.pos.z = steered.z;
        a.pos.y = groundHeightAt(a.pos.x, a.pos.z);
        if (steered.movedDist > 0.002) {
          isMoving = true;
          a.yaw = dampAngle(a.yaw, Math.atan2(-steered.dx, -steered.dz), 7, dt);
          a.walkPhase += steered.movedDist * 3.0;
          walkSwing = Math.sin(a.walkPhase) * 0.46;
        }
      } else {
        a.yaw = dampAngle(a.yaw, a.def.yaw, 5, dt);
      }

      // Boss shockwave & combat animation
      if (a.bossWaveRing) {
        if (combatCue?.active && combatCue.enemyId === a.def.id && combatCue.shockwaveActive) {
          a.bossWaveRing.visible = true;
          a.bossWaveRing.scale.setScalar(Math.max(0.8, combatCue.shockwaveRadius));
        } else {
          a.bossWaveRing.visible = false;
        }
      }

      if (combatCue?.active && combatCue.enemyId === a.def.id) {
        desiredExpression = 'angry';
        a.rightArm.rotation.x = -0.85 + Math.sin(t * 7.5) * 0.35;
        a.leftArm.rotation.x = -0.55 + Math.cos(t * 6.5) * 0.25;
        this.applyPropVisibility(a, 'none');
      } else if (isNearDetail) {
        this.applyPropVisibility(a, desiredProp);
        this.applyFacialExpression(
          a,
          desiredExpression,
          isVoiceActive,
          voiceCue?.mouthOpen ?? 0.35,
          desiredLook,
          dt,
          t,
        );
        this.applyLimbPose(a, {
          gesture: desiredGesture,
          state: desiredState,
          crouch: crouchAmount,
          walkSwing,
          isMoving,
          isVoiceActive,
          dt,
          t,
          seed: i * 1.1,
        });

        // Natural head tilt & look direction
        let headYaw = 0;
        let headPitch = 0;
        if (desiredLook === 'work') headPitch = 0.2;
        else if (desiredLook === 'vehicle') {
          headYaw = -0.22;
          headPitch = 0.14;
        } else if (desiredLook === 'away') {
          headYaw = Math.sin(t * 0.65 + i) * 0.22;
        } else if (desiredLook === 'player' && isVoiceActive) {
          headPitch = Math.sin(t * 4.2) * 0.06;
        }
        a.head.rotation.y = THREE.MathUtils.damp(a.head.rotation.y, headYaw, 9, dt);
        a.head.rotation.x = THREE.MathUtils.damp(a.head.rotation.x, headPitch, 9, dt);
        a.head.rotation.z = THREE.MathUtils.damp(
          a.head.rotation.z,
          isVoiceActive ? Math.sin(t * 2.1) * 0.045 : 0,
          8,
          dt,
        );
      } else {
        // Distant simplified LOD
        this.applyPropVisibility(a, 'none');
        a.leftLeg.rotation.x = isMoving ? walkSwing : 0;
        a.rightLeg.rotation.x = isMoving ? -walkSwing : 0;
        a.leftArm.rotation.x = isMoving ? -walkSwing * 0.6 : 0;
        a.rightArm.rotation.x = isMoving ? walkSwing * 0.6 : 0;
      }

      a.group.position.copy(a.pos);
      a.group.rotation.y = a.yaw;
    }
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}

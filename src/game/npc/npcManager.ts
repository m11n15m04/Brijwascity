import * as THREE from 'three';
import { NPCS, type NpcDefinition } from '../../config/worldData';
import { groundHeightAt } from '../physics/collisionMath';
import { getNpcDailyPace, stepNpcWaypoint } from './npcBehavior';

export interface NpcActor {
  def: NpcDefinition;
  group: THREE.Group;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  head: THREE.Object3D;
  mouthMesh: THREE.Mesh;
  markerRing: THREE.Mesh;
  homeX: number;
  homeZ: number;
  pos: THREE.Vector3;
  yaw: number;
  walkPhase: number;
  patrolAngle: number;
  waypointIndex: number;
  bossWaveRing?: THREE.Mesh;
}

export class NpcManager {
  public root = new THREE.Group();
  public actors: NpcActor[] = [];
  private disposables: Array<{ dispose: () => void }> = [];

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
    const noseGeo = track(new THREE.BoxGeometry(0.028, 0.042, 0.034));
    const mouthGeo = track(new THREE.SphereGeometry(0.028, 8, 6));
    const mouthMat = track(new THREE.MeshStandardMaterial({ color: 0x4f231a, roughness: 0.75 }));

    const legGeo = track(new THREE.CapsuleGeometry(0.065, 0.48, 4, 8));
    legGeo.translate(0, -0.28, 0);
    const shoeGeo = track(new THREE.BoxGeometry(0.11, 0.075, 0.19));
    shoeGeo.translate(0, -0.66, 0.028);

    const armGeo = track(new THREE.CapsuleGeometry(0.056, 0.38, 4, 8));
    armGeo.translate(0, -0.2, 0);
    const handGeo = track(new THREE.SphereGeometry(0.052, 8, 8));
    handGeo.translate(0, -0.45, 0);

    const turbanRingGeo = track(new THREE.TorusGeometry(0.158, 0.062, 8, 18));
    const turbanCrownGeo = track(new THREE.SphereGeometry(0.148, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5));
    const markerGeo = track(new THREE.RingGeometry(0.65, 0.78, 24));
    markerGeo.rotateX(-Math.PI / 2);

    for (let idx = 0; idx < NPCS.length; idx++) {
      const def = NPCS[idx];
      const g = new THREE.Group();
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
      g.add(torso, pelvis);

      const collar = new THREE.Mesh(collarGeo, botMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 1.4, 0.01);
      g.add(collar);

      if (def.isFemale) {
        const saree = new THREE.Mesh(sareeSkirtGeo, botMat);
        saree.position.y = 0.44;
        saree.castShadow = true;
        const pallu = new THREE.Mesh(palluSashGeo, botMat);
        pallu.position.set(0.01, 1.15, 0.01);
        pallu.rotation.z = 0.35;
        g.add(saree, pallu);
      } else {
        const kurtaHem = new THREE.Mesh(kurtaSkirtGeo, topMat);
        kurtaHem.position.y = 0.77;
        g.add(kurtaHem);
      }

      if (def.isShopkeeper || def.isMechanic) {
        const apron = new THREE.Mesh(apronGeo, botMat);
        apron.position.set(0, 0.84, 0.02);
        g.add(apron);
      }

      // Sculpted expressive head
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
      head.add(eyeL, eyeR, pupilL, pupilR);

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
        g.add(goldChain);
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

      // Rounded legs + shoes
      const leftLeg = new THREE.Group();
      leftLeg.position.set(-0.11, 0.78, 0);
      leftLeg.add(new THREE.Mesh(legGeo, botMat), new THREE.Mesh(shoeGeo, shoeMat));
      const rightLeg = new THREE.Group();
      rightLeg.position.set(0.11, 0.78, 0);
      rightLeg.add(new THREE.Mesh(legGeo, botMat), new THREE.Mesh(shoeGeo, shoeMat));

      if (def.isFemale) {
        // Taper leg visibility under saree skirt while keeping natural stride
        leftLeg.scale.set(0.72, 1, 0.72);
        rightLeg.scale.set(0.72, 1, 0.72);
      }

      // Rounded arms + skin hands
      const leftArm = new THREE.Group();
      leftArm.position.set(-0.275, 1.35, 0);
      leftArm.add(new THREE.Mesh(armGeo, topMat), new THREE.Mesh(handGeo, skinMat));
      const rightArm = new THREE.Group();
      rightArm.position.set(0.275, 1.35, 0);
      rightArm.add(new THREE.Mesh(armGeo, topMat), new THREE.Mesh(handGeo, skinMat));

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

      g.add(head, leftLeg, rightLeg, leftArm, rightArm, shadow, markerRing);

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

      this.actors.push({
        def,
        group: g,
        leftArm,
        rightArm,
        leftLeg,
        rightLeg,
        head,
        mouthMesh,
        markerRing,
        homeX: def.x,
        homeZ: def.z,
        pos: new THREE.Vector3(def.x, y, def.z),
        yaw: def.yaw,
        walkPhase: idx * 0.9,
        patrolAngle: idx * 1.1,
        waypointIndex: 1,
        bossWaveRing,
      });
    }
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
  ): void {
    const t = performance.now() * 0.001;
    const pace = getNpcDailyPace(worldTimeHours);

    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      const distToPlayer = Math.hypot(playerPos.x - a.pos.x, playerPos.z - a.pos.z);
      const isQuestTarget = a.def.id === activeTargetNpcId;
      const isTalking = talkingNpcId === a.def.id;

      // Distance culling for performance across the 4-region Braj world
      if (!isQuestTarget && !isTalking && distToPlayer > 185) {
        a.group.visible = false;
        continue;
      }
      a.group.visible = true;
      if (!isQuestTarget && !isTalking && distToPlayer > 125) {
        continue;
      }

      const isVoiceActive = Boolean(
        voiceCue?.isSpeaking && voiceCue.npcId === a.def.id && isTalking,
      );

      // Highlight active mission NPC
      a.markerRing.visible = isQuestTarget;
      if (isQuestTarget) {
        const s = 1 + Math.sin(t * 4) * 0.1;
        a.markerRing.scale.set(s, s, 1);
      }

      // Smooth phoneme/syllable mouth lip-sync or return gently to neutral
      const targetMouthY = isVoiceActive ? 0.28 + (voiceCue?.mouthOpen ?? 0.4) * 0.85 : 0.28;
      a.mouthMesh.scale.y = THREE.MathUtils.damp(a.mouthMesh.scale.y, targetMouthY, 18, dt);

      const startledByHorn = hornActive && distToPlayer < 11.5 && a.def.id !== 'bhau';
      if (
        talkingNpcId === a.def.id ||
        startledByHorn ||
        (distToPlayer < 4.2 && a.def.behavior !== 'walking')
      ) {
        // Face player politely when talking, startled by horn, or near
        const targetYaw = Math.atan2(-(playerPos.x - a.pos.x), -(playerPos.z - a.pos.z));
        let diff = targetYaw - a.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        a.yaw += diff * (1 - Math.exp(-8 * dt));
        a.leftLeg.rotation.x = THREE.MathUtils.damp(a.leftLeg.rotation.x, 0, 10, dt);
        a.rightLeg.rotation.x = THREE.MathUtils.damp(a.rightLeg.rotation.x, 0, 10, dt);
        if (talkingNpcId === a.def.id) {
          a.rightArm.rotation.x = isVoiceActive
            ? -0.44 + Math.sin(t * 5.8) * 0.22
            : THREE.MathUtils.damp(a.rightArm.rotation.x, -0.14, 8, dt);
          a.leftArm.rotation.x = isVoiceActive
            ? -0.22 + Math.cos(t * 4.2) * 0.14
            : THREE.MathUtils.damp(a.leftArm.rotation.x, -0.06, 8, dt);
          a.head.rotation.x = isVoiceActive ? Math.sin(t * 4.4) * 0.065 : THREE.MathUtils.damp(a.head.rotation.x, 0, 8, dt);
          a.head.rotation.z = isVoiceActive ? Math.sin(t * 2.1) * 0.045 : THREE.MathUtils.damp(a.head.rotation.z, 0, 8, dt);
          a.head.rotation.y = THREE.MathUtils.damp(a.head.rotation.y, 0, 8, dt);
        } else {
          a.rightArm.rotation.x = THREE.MathUtils.damp(a.rightArm.rotation.x, 0, 10, dt);
          a.leftArm.rotation.x = THREE.MathUtils.damp(a.leftArm.rotation.x, 0, 10, dt);
          a.head.rotation.x = THREE.MathUtils.damp(a.head.rotation.x, 0, 8, dt);
          a.head.rotation.z = THREE.MathUtils.damp(a.head.rotation.z, 0, 8, dt);
          a.head.rotation.y = THREE.MathUtils.damp(a.head.rotation.y, 0, 8, dt);
        }
      } else if (a.def.behavior === 'walking' && a.def.waypoints && a.def.waypoints.length >= 2) {
        // Multi-waypoint sidewalk stroll modulated by time of day
        const step = stepNpcWaypoint(
          a.pos.x,
          a.pos.z,
          a.def.waypoints,
          a.waypointIndex,
          1.45 * pace,
          dt,
        );
        a.waypointIndex = step.waypointIndex;
        a.pos.x = step.x;
        a.pos.z = step.z;
        a.pos.y = groundHeightAt(a.pos.x, a.pos.z);

        if (step.moveDist > 0.001) {
          const targetYaw = Math.atan2(-step.dx, -step.dz);
          let diff = targetYaw - a.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          a.yaw += diff * (1 - Math.exp(-7 * dt));

          a.walkPhase += step.moveDist * 3.1;
          const sw = Math.sin(a.walkPhase) * 0.48;
          a.leftLeg.rotation.x = sw;
          a.rightLeg.rotation.x = -sw;
          a.leftArm.rotation.x = -sw * 0.68;
          a.rightArm.rotation.x = sw * 0.68;
          a.head.rotation.y = Math.sin(t * 0.9 + i) * 0.08;
        }
      } else if (a.def.behavior === 'walking' && a.def.patrolRadius) {
        // Gentle patrol loop around home
        a.patrolAngle += dt * 0.32 * pace;
        const tx = a.homeX + Math.cos(a.patrolAngle) * a.def.patrolRadius;
        const tz = a.homeZ + Math.sin(a.patrolAngle) * a.def.patrolRadius;
        const dx = tx - a.pos.x;
        const dz = tz - a.pos.z;
        const stepLen = Math.hypot(dx, dz);
        if (stepLen > 0.05) {
          const move = Math.min(stepLen, 1.5 * pace * dt);
          a.pos.x += (dx / stepLen) * move;
          a.pos.z += (dz / stepLen) * move;
          a.pos.y = groundHeightAt(a.pos.x, a.pos.z);
          a.yaw = Math.atan2(-dx, -dz);
          a.walkPhase += move * 3.0;
          const sw = Math.sin(a.walkPhase) * 0.46;
          a.leftLeg.rotation.x = sw;
          a.rightLeg.rotation.x = -sw;
          a.leftArm.rotation.x = -sw * 0.68;
          a.rightArm.rotation.x = sw * 0.68;
        }
      } else if (a.def.behavior === 'talking') {
        // Natural alternating conversational hand gestures & head nods
        let diff = a.def.yaw - a.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        a.yaw += diff * (1 - Math.exp(-5 * dt));

        const activeSpeaker = Math.sin(t * 0.9 + i * 2.2) > 0;
        a.rightArm.rotation.x = activeSpeaker ? -0.38 + Math.sin(t * 5.2 + i) * 0.2 : -0.05;
        a.leftArm.rotation.x = activeSpeaker ? -0.18 + Math.cos(t * 4.1 + i) * 0.14 : -0.04;
        a.head.rotation.y = Math.sin(t * 1.4 + i) * 0.12;
        a.leftLeg.rotation.x = THREE.MathUtils.damp(a.leftLeg.rotation.x, 0, 8, dt);
        a.rightLeg.rotation.x = THREE.MathUtils.damp(a.rightLeg.rotation.x, 0, 8, dt);
      } else if (a.def.behavior === 'working') {
        a.rightArm.rotation.x = -0.35 + Math.sin(t * 2.4 + i) * 0.25;
        a.leftArm.rotation.x = -0.2 + Math.cos(t * 2.0 + i) * 0.15;
        a.head.rotation.y = Math.sin(t * 0.8 + i) * 0.18;
      } else {
        // Idle / standing subtle motion
        a.head.rotation.y = Math.sin(t * 0.6 + i * 1.3) * 0.22;
        a.leftArm.rotation.x = Math.sin(t * 1.1 + i) * 0.04;
        a.rightArm.rotation.x = -Math.sin(t * 1.1 + i) * 0.04;
      }

      if (a.bossWaveRing) {
        if (combatCue?.active && combatCue.enemyId === a.def.id && combatCue.shockwaveActive) {
          a.bossWaveRing.visible = true;
          a.bossWaveRing.scale.setScalar(Math.max(0.8, combatCue.shockwaveRadius));
        } else {
          a.bossWaveRing.visible = false;
        }
      }

      if (combatCue?.active && combatCue.enemyId === a.def.id) {
        // Stylized boss / enforcer combat stance & menacing arm motion
        a.rightArm.rotation.x = -0.85 + Math.sin(t * 7.5) * 0.35;
        a.leftArm.rotation.x = -0.55 + Math.cos(t * 6.5) * 0.25;
      }

      a.group.position.copy(a.pos);
      a.group.rotation.y = a.yaw;
    }
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}

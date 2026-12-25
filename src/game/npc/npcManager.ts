import * as THREE from 'three';
import { NPCS, type NpcDefinition } from '../../config/worldData';
import { groundHeightAt } from '../physics/collisionMath';

export interface NpcActor {
  def: NpcDefinition;
  group: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  head: THREE.Mesh;
  markerRing: THREE.Mesh;
  homeX: number;
  homeZ: number;
  pos: THREE.Vector3;
  yaw: number;
  walkPhase: number;
  patrolAngle: number;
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
    const shadowGeo = track(new THREE.CircleGeometry(0.55, 16));
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = track(
      new THREE.MeshBasicMaterial({
        map: contactShadowMap,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );

    const torsoGeo = track(new THREE.BoxGeometry(0.48, 0.65, 0.26));
    const headGeo = track(new THREE.SphereGeometry(0.16, 12, 10));
    const limbGeo = track(new THREE.BoxGeometry(0.15, 0.62, 0.16));
    limbGeo.translate(0, -0.31, 0);
    const armGeo = track(new THREE.BoxGeometry(0.13, 0.52, 0.14));
    armGeo.translate(0, -0.24, 0);
    const turbanGeo = track(new THREE.TorusGeometry(0.16, 0.075, 8, 16));
    const markerGeo = track(new THREE.RingGeometry(0.65, 0.78, 24));
    markerGeo.rotateX(-Math.PI / 2);

    for (const def of NPCS) {
      const g = new THREE.Group();
      const topMat = track(new THREE.MeshStandardMaterial({ color: def.outfitColor, roughness: 0.84 }));
      const botMat = track(new THREE.MeshStandardMaterial({ color: def.secondaryColor, roughness: 0.82 }));

      const torso = new THREE.Mesh(torsoGeo, topMat);
      torso.position.y = 1.1;
      torso.castShadow = true;

      const head = new THREE.Mesh(headGeo, skinMat);
      head.position.y = 1.58;
      head.castShadow = true;

      if (def.hasTurban) {
        const turban = new THREE.Mesh(turbanGeo, botMat);
        turban.rotation.x = Math.PI / 2;
        turban.position.y = 0.08;
        head.add(turban);
      } else {
        const hair = new THREE.Mesh(
          track(new THREE.SphereGeometry(0.166, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)),
          hairMat,
        );
        hair.position.y = 0.02;
        head.add(hair);
      }

      const leftLeg = new THREE.Mesh(limbGeo, botMat);
      leftLeg.position.set(-0.12, 0.78, 0);
      const rightLeg = new THREE.Mesh(limbGeo, botMat);
      rightLeg.position.set(0.12, 0.78, 0);

      const leftArm = new THREE.Mesh(armGeo, topMat);
      leftArm.position.set(-0.32, 1.36, 0);
      const rightArm = new THREE.Mesh(armGeo, topMat);
      rightArm.position.set(0.32, 1.36, 0);

      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      shadow.position.y = 0.015;

      const markerMat = track(
        new THREE.MeshBasicMaterial({
          color: 0xffc145,
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      const markerRing = new THREE.Mesh(markerGeo, markerMat);
      markerRing.position.y = 0.03;
      markerRing.visible = false;

      g.add(torso, head, leftLeg, rightLeg, leftArm, rightArm, shadow, markerRing);

      const y = groundHeightAt(def.x, def.z);
      g.position.set(def.x, y, def.z);
      g.rotation.y = def.yaw;
      this.root.add(g);

      this.actors.push({
        def,
        group: g,
        leftArm,
        rightArm,
        leftLeg,
        rightLeg,
        head,
        markerRing,
        homeX: def.x,
        homeZ: def.z,
        pos: new THREE.Vector3(def.x, y, def.z),
        yaw: def.yaw,
        walkPhase: Math.random() * Math.PI * 2,
        patrolAngle: Math.random() * Math.PI * 2,
      });
    }
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    activeTargetNpcId?: string,
    talkingNpcId?: string,
  ): void {
    const t = performance.now() * 0.001;
    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      const distToPlayer = Math.hypot(playerPos.x - a.pos.x, playerPos.z - a.pos.z);

      // Highlight active mission NPC
      const isQuestTarget = a.def.id === activeTargetNpcId;
      a.markerRing.visible = isQuestTarget;
      if (isQuestTarget) {
        const s = 1 + Math.sin(t * 4) * 0.1;
        a.markerRing.scale.set(s, s, 1);
      }

      if (talkingNpcId === a.def.id || (distToPlayer < 4.5 && a.def.behavior !== 'walking')) {
        // Face player politely when talking or near
        const targetYaw = Math.atan2(-(playerPos.x - a.pos.x), -(playerPos.z - a.pos.z));
        let diff = targetYaw - a.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        a.yaw += diff * (1 - Math.exp(-8 * dt));
        a.leftLeg.rotation.x = THREE.MathUtils.damp(a.leftLeg.rotation.x, 0, 10, dt);
        a.rightLeg.rotation.x = THREE.MathUtils.damp(a.rightLeg.rotation.x, 0, 10, dt);
        a.rightArm.rotation.x =
          talkingNpcId === a.def.id ? -0.4 + Math.sin(t * 6) * 0.2 : 0;
        a.leftArm.rotation.x = THREE.MathUtils.damp(a.leftArm.rotation.x, 0, 10, dt);
      } else if (a.def.behavior === 'walking' && a.def.patrolRadius) {
        // Gentle patrol loop around home
        a.patrolAngle += dt * 0.32;
        const tx = a.homeX + Math.cos(a.patrolAngle) * a.def.patrolRadius;
        const tz = a.homeZ + Math.sin(a.patrolAngle) * a.def.patrolRadius;
        const dx = tx - a.pos.x;
        const dz = tz - a.pos.z;
        const stepLen = Math.hypot(dx, dz);
        if (stepLen > 0.05) {
          const move = Math.min(stepLen, 1.55 * dt);
          a.pos.x += (dx / stepLen) * move;
          a.pos.z += (dz / stepLen) * move;
          a.pos.y = groundHeightAt(a.pos.x, a.pos.z);
          a.yaw = Math.atan2(-dx, -dz);
          a.walkPhase += move * 3.0;
          const sw = Math.sin(a.walkPhase) * 0.48;
          a.leftLeg.rotation.x = sw;
          a.rightLeg.rotation.x = -sw;
          a.leftArm.rotation.x = -sw * 0.7;
          a.rightArm.rotation.x = sw * 0.7;
        }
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

      a.group.position.copy(a.pos);
      a.group.rotation.y = a.yaw;
    }
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}

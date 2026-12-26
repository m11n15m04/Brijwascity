import * as THREE from 'three';
import type { SeasonalWaterLevel } from '../../config/gameConfig';
import { TRACTOR_SPAWN, WORLD_BOUNDS } from '../../config/worldData';
import {
  groundHeightAt,
  resolveCircleObstacles,
  type BoxObstacle,
} from '../physics/collisionMath';
import { getVehicleSeatConfig } from './vehicleSeating';

export interface TractorInput {
  throttle: number;
  steer: number;
}

export class TractorController {
  public group = new THREE.Group();
  public riderSeat: THREE.Object3D;
  public rearLeftWheel: THREE.Group;
  public rearRightWheel: THREE.Group;
  public frontLeftWheel: THREE.Group;
  public frontRightWheel: THREE.Group;

  public position = new THREE.Vector3(TRACTOR_SPAWN.x, TRACTOR_SPAWN.y, TRACTOR_SPAWN.z);
  public yaw = TRACTOR_SPAWN.yaw;
  public forwardSpeed = 0;
  public steerAngle = 0;
  private radius = 1.3;
  private wheelSpin = 0;
  private disposables: Array<{ dispose: () => void }> = [];

  constructor(contactShadowMap: THREE.Texture) {
    const seatCfg = getVehicleSeatConfig('swaraj_tractor');
    this.riderSeat = new THREE.Object3D();
    this.riderSeat.name = 'RiderSeat';
    this.riderSeat.position.set(seatCfg.localPos.x, seatCfg.localPos.y, seatCfg.localPos.z);
    this.riderSeat.rotation.y = seatCfg.localYaw;
    this.group.add(this.riderSeat);
    const track = <T extends { dispose: () => void }>(d: T): T => {
      this.disposables.push(d);
      return d;
    };

    const greenBodyMat = track(
      new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.42, metalness: 0.28 }),
    );
    const yellowRimMat = track(
      new THREE.MeshStandardMaterial({ color: 0xe6b543, roughness: 0.35, metalness: 0.35 }),
    );
    const rubberMat = track(new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.9 }));
    const ironMat = track(
      new THREE.MeshStandardMaterial({ color: 0x2a2e33, roughness: 0.55, metalness: 0.72 }),
    );
    const seatMat = track(new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.78 }));

    // Chassis + Engine Hood
    const chassis = new THREE.Mesh(track(new THREE.BoxGeometry(1.15, 0.42, 2.35)), ironMat);
    chassis.position.set(0, 0.72, 0);
    chassis.castShadow = true;

    const hood = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.62, 1.32)), greenBodyMat);
    hood.position.set(0, 1.18, -0.48);
    hood.castShadow = true;

    const grille = new THREE.Mesh(track(new THREE.BoxGeometry(0.86, 0.54, 0.08)), yellowRimMat);
    grille.position.set(0, 1.18, -1.14);

    // Exhaust Stack
    const exhaust = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.065, 0.92, 10)), ironMat);
    exhaust.position.set(0.32, 1.72, -0.68);
    exhaust.castShadow = true;

    // Driver Seat & Steering Column
    const seat = new THREE.Mesh(track(new THREE.BoxGeometry(0.54, 0.14, 0.48)), seatMat);
    seat.position.set(0, 1.24, 0.58);
    const backrest = new THREE.Mesh(track(new THREE.BoxGeometry(0.54, 0.36, 0.12)), seatMat);
    backrest.position.set(0, 1.44, 0.78);
    const wheelStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.04, 0.52, 8)), ironMat);
    wheelStem.position.set(0, 1.38, 0.12);
    wheelStem.rotation.x = 0.45;
    const steeringWheel = new THREE.Mesh(track(new THREE.TorusGeometry(0.18, 0.025, 8, 16)), ironMat);
    steeringWheel.position.set(0, 1.56, 0.24);
    steeringWheel.rotation.x = 1.15;

    // Rear Fenders
    const fenderGeo = track(new THREE.BoxGeometry(0.34, 0.12, 1.05));
    const fenderL = new THREE.Mesh(fenderGeo, greenBodyMat);
    fenderL.position.set(-0.78, 1.28, 0.62);
    const fenderR = new THREE.Mesh(fenderGeo, greenBodyMat);
    fenderR.position.set(0.78, 1.28, 0.62);

    this.group.add(chassis, hood, grille, exhaust, seat, backrest, wheelStem, steeringWheel, fenderL, fenderR);

    const makeWheel = (radius: number, width: number) => {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(track(new THREE.CylinderGeometry(radius, radius, width, 18)), rubberMat);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      const rim = new THREE.Mesh(
        track(new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width + 0.03, 14)),
        yellowRimMat,
      );
      rim.rotation.z = Math.PI / 2;
      wg.add(tire, rim);
      return wg;
    };

    this.rearLeftWheel = makeWheel(0.62, 0.34);
    this.rearLeftWheel.position.set(-0.82, 0.62, 0.66);
    this.rearRightWheel = makeWheel(0.62, 0.34);
    this.rearRightWheel.position.set(0.82, 0.62, 0.66);
    this.frontLeftWheel = makeWheel(0.38, 0.22);
    this.frontLeftWheel.position.set(-0.68, 0.38, -0.84);
    this.frontRightWheel = makeWheel(0.38, 0.22);
    this.frontRightWheel.position.set(0.68, 0.38, -0.84);

    this.group.add(this.rearLeftWheel, this.rearRightWheel, this.frontLeftWheel, this.frontRightWheel);

    const shadowGeo = track(new THREE.PlaneGeometry(2.4, 3.2));
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = track(
      new THREE.MeshBasicMaterial({
        map: contactShadowMap,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      }),
    );
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.y = 0.02;
    this.group.add(shadow);

    this.syncTransform();
  }

  public setState(pos: { x: number; y: number; z: number }, yaw: number): void {
    this.position.set(pos.x, pos.y, pos.z);
    this.yaw = yaw;
    this.forwardSpeed = 0;
    this.steerAngle = 0;
    this.syncTransform();
  }

  public getRiderSeatWorldPose(outPos: THREE.Vector3, outQuat: THREE.Quaternion): {
    steerAngle: number;
  } {
    this.group.updateMatrixWorld(true);
    this.riderSeat.getWorldPosition(outPos);
    this.riderSeat.getWorldQuaternion(outQuat);
    return { steerAngle: this.steerAngle };
  }

  public update(
    dt: number,
    input: TractorInput,
    isDriven: boolean,
    obstacles: BoxObstacle[],
    waterSeason: SeasonalWaterLevel = 'normal',
  ): { distanceMoved: number; speedKmh: number; waterBlocked?: boolean } {
    const maxFwd = 13.5; // ~48 km/h sturdy village tractor
    const maxRev = -5.5;

    if (isDriven && Math.abs(input.throttle) > 0.05) {
      const targetSpeed = input.throttle > 0 ? maxFwd * input.throttle : -maxRev * input.throttle;
      this.forwardSpeed = THREE.MathUtils.lerp(this.forwardSpeed, targetSpeed, 1 - Math.exp(-3.2 * dt));
    } else {
      this.forwardSpeed = THREE.MathUtils.lerp(this.forwardSpeed, 0, 1 - Math.exp(-4.0 * dt));
    }

    if (isDriven && Math.abs(this.forwardSpeed) > 0.25 && Math.abs(input.steer) > 0.02) {
      const dir = this.forwardSpeed >= 0 ? 1 : -1;
      this.yaw -= input.steer * 1.45 * dir * dt;
    }

    const prevX = this.position.x;
    const prevZ = this.position.z;
    const nextX = this.position.x - Math.sin(this.yaw) * this.forwardSpeed * dt;
    const nextZ = this.position.z - Math.cos(this.yaw) * this.forwardSpeed * dt;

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
    if (col.collided) {
      this.forwardSpeed *= 0.25;
    }
    this.position.y = groundHeightAt(this.position.x, this.position.z);

    const distMoved = Math.hypot(this.position.x - prevX, this.position.z - prevZ);
    this.wheelSpin += (this.forwardSpeed / 0.52) * dt;
    this.rearLeftWheel.rotation.x = -this.wheelSpin;
    this.rearRightWheel.rotation.x = -this.wheelSpin;
    this.frontLeftWheel.rotation.x = -this.wheelSpin * 1.5;
    this.frontRightWheel.rotation.x = -this.wheelSpin * 1.5;
    this.steerAngle = isDriven ? -input.steer * 0.35 : 0;
    this.frontLeftWheel.rotation.y = this.steerAngle;
    this.frontRightWheel.rotation.y = this.steerAngle;

    this.syncTransform();
    return {
      distanceMoved: distMoved,
      speedKmh: Math.round(Math.abs(this.forwardSpeed) * 3.6),
      waterBlocked: col.waterBlocked,
    };
  }

  public syncTransform(): void {
    this.group.position.copy(this.position);
    this.group.rotation.set(0, this.yaw, 0);
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}

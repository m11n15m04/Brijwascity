import * as THREE from 'three';
import type { SeasonalWaterLevel } from '../../config/gameConfig';
import { MOTORCYCLE_SPAWN, WORLD_BOUNDS } from '../../config/worldData';
import {
  groundHeightAt,
  resolveCircleObstacles,
  type BoxObstacle,
} from '../physics/collisionMath';
import {
  computeTerrainSlopeSin,
  createInitialMotorcyclePhysicsState,
  stepMotorcyclePhysics,
  type MotorcycleGear,
  type MotorcyclePhysicsState,
} from './motorcyclePhysics';
import { getVehicleSeatConfig } from './vehicleSeating';

export interface BikeInput {
  throttle: number; // -1 (brake/reverse) .. +1 (accelerate)
  steer: number; // -1 (left) .. +1 (right)
  handbrake?: boolean;
}

export class MotorcycleController {
  public group: THREE.Group;
  public chassisGroup: THREE.Group;
  public riderSeat: THREE.Object3D;
  public frontWheel: THREE.Group;
  public rearWheel: THREE.Group;
  public handlebarGroup: THREE.Group;
  private sideStand: THREE.Mesh;
  private headlightMat: THREE.MeshStandardMaterial;
  private tailLightMat: THREE.MeshStandardMaterial;
  private headlightBeam: THREE.Mesh;
  private tankMat: THREE.MeshPhysicalMaterial;

  public position = new THREE.Vector3(MOTORCYCLE_SPAWN.x, MOTORCYCLE_SPAWN.y, MOTORCYCLE_SPAWN.z);
  public yaw = MOTORCYCLE_SPAWN.yaw;
  public forwardSpeed = 0; // m/s
  public leanAngle = 0;
  public pitchAngle = 0;
  public suspensionOffset = 0;
  public rpm = 1100;
  public gear: MotorcycleGear = 1;
  private physics: MotorcyclePhysicsState = createInitialMotorcyclePhysicsState(MOTORCYCLE_SPAWN.yaw);
  private prevGroundY = MOTORCYCLE_SPAWN.y;
  private idleVibPhase = 0;
  private wheelSpin = 0;
  private radius = 0.85;
  private disposables: Array<{ dispose: () => void }> = [];

  constructor(contactShadowMap: THREE.Texture, speedoDialMap?: THREE.Texture) {
    this.group = new THREE.Group();
    this.chassisGroup = new THREE.Group();
    this.group.add(this.chassisGroup);

    const baseSeatCfg = getVehicleSeatConfig('rajdoot_350');
    this.riderSeat = new THREE.Object3D();
    this.riderSeat.name = 'RiderSeat';
    this.riderSeat.position.set(
      baseSeatCfg.localPos.x,
      baseSeatCfg.localPos.y,
      baseSeatCfg.localPos.z,
    );
    this.riderSeat.rotation.y = baseSeatCfg.localYaw;
    this.chassisGroup.add(this.riderSeat);

    const track = <T extends { dispose: () => void }>(d: T): T => {
      this.disposables.push(d);
      return d;
    };

    const rubberMat = track(new THREE.MeshStandardMaterial({ color: 0x181a1c, roughness: 0.88 }));
    const chromeMat = track(
      new THREE.MeshStandardMaterial({ color: 0xdce1e8, roughness: 0.14, metalness: 0.94 }),
    );
    const engineMat = track(
      new THREE.MeshStandardMaterial({ color: 0x454c54, roughness: 0.38, metalness: 0.82 }),
    );
    const frameMat = track(
      new THREE.MeshStandardMaterial({ color: 0x202429, roughness: 0.48, metalness: 0.65 }),
    );
    const seatMat = track(new THREE.MeshStandardMaterial({ color: 0x3f2416, roughness: 0.7 }));
    const brassBadgeMat = track(
      new THREE.MeshStandardMaterial({ color: 0xe8b948, roughness: 0.24, metalness: 0.86 }),
    );
    const stripeMat = track(
      new THREE.MeshStandardMaterial({ color: 0xf7e6c4, roughness: 0.32, metalness: 0.25 }),
    );
    const caliperMat = track(
      new THREE.MeshStandardMaterial({ color: 0xc92c22, roughness: 0.32, metalness: 0.5 }),
    );
    this.tankMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xa62a20,
        roughness: 0.22,
        metalness: 0.46,
        clearcoat: 0.9,
        clearcoatRoughness: 0.12,
      }),
    );
    this.headlightMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfff5d6,
        emissive: 0xffd275,
        emissiveIntensity: 0.4,
        roughness: 0.12,
      }),
    );

    // Spoked Wheel Builder (with Disc Rotor & Valve Stem / Rim Stripes)
    const spokeGeo = track(new THREE.CylinderGeometry(0.008, 0.008, 0.46, 5));
    const tireGeo = track(new THREE.TorusGeometry(0.32, 0.088, 12, 26));
    const rimGeo = track(new THREE.TorusGeometry(0.245, 0.024, 8, 24));
    const hubGeo = track(new THREE.CylinderGeometry(0.075, 0.075, 0.16, 12));

    const makeWheel = (hasDiscBrake: boolean) => {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, rubberMat);
      tire.rotation.y = Math.PI / 2;
      tire.castShadow = true;

      const rim = new THREE.Mesh(rimGeo, chromeMat);
      rim.rotation.y = Math.PI / 2;

      const hub = new THREE.Mesh(hubGeo, engineMat);
      hub.rotation.z = Math.PI / 2;

      // 8 radial crossed spokes
      for (let i = 0; i < 8; i++) {
        const spoke = new THREE.Mesh(spokeGeo, chromeMat);
        spoke.rotation.x = (i / 8) * Math.PI;
        spoke.position.x = i % 2 === 0 ? 0.02 : -0.02;
        wg.add(spoke);
      }

      if (hasDiscBrake) {
        const rotor = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.15, 0.15, 0.015, 18)),
          chromeMat,
        );
        rotor.rotation.z = Math.PI / 2;
        rotor.position.x = -0.068;
        const caliper = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.045, 0.085, 0.065)),
          caliperMat,
        );
        caliper.position.set(-0.07, 0.12, 0.09);
        wg.add(rotor, caliper);
      }

      wg.add(tire, rim, hub);
      return wg;
    };

    this.frontWheel = makeWheel(true);
    this.frontWheel.position.set(0, 0.39, -0.8);
    this.rearWheel = makeWheel(false);
    this.rearWheel.position.set(0, 0.39, 0.74);
    this.chassisGroup.add(this.frontWheel, this.rearWheel);

    // Tubular Steel Frame, Swingarm, & Rear Classic Sari Guard
    const backbone = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.036, 1.18, 8)), frameMat);
    backbone.rotation.x = Math.PI / 2;
    backbone.position.set(0, 0.74, -0.08);
    const downTube = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.03, 0.56, 8)), frameMat);
    downTube.position.set(0, 0.54, -0.42);
    downTube.rotation.x = 0.42;

    const swingarmL = new THREE.Mesh(track(new THREE.BoxGeometry(0.035, 0.045, 0.62)), frameMat);
    swingarmL.position.set(-0.12, 0.41, 0.44);
    const swingarmR = new THREE.Mesh(track(new THREE.BoxGeometry(0.035, 0.045, 0.62)), frameMat);
    swingarmR.position.set(0.12, 0.41, 0.44);

    // Classic Indian chrome Sari Guard over left rear wheel
    const sariGuardFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.015, 0.24, 0.44)), chromeMat);
    sariGuardFrame.position.set(-0.16, 0.55, 0.68);
    for (let s = -1; s <= 1; s++) {
      const bar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.008, 0.42, 6)), frameMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(-0.165, 0.55 + s * 0.06, 0.68);
      this.chassisGroup.add(bar);
    }

    // Folding Side Stand
    const standGeo = track(new THREE.CylinderGeometry(0.014, 0.018, 0.34, 6));
    standGeo.translate(0, -0.17, 0);
    this.sideStand = new THREE.Mesh(standGeo, frameMat);
    this.sideStand.position.set(-0.14, 0.34, 0.14);
    this.sideStand.rotation.z = 0.38;

    // Twin Coil-Over Rear Suspension Shocks
    const shockBodyGeo = track(new THREE.CylinderGeometry(0.028, 0.028, 0.38, 8));
    const shockSpringGeo = track(new THREE.TorusGeometry(0.036, 0.009, 6, 12));
    for (const sx of [-0.145, 0.145]) {
      const shock = new THREE.Group();
      shock.position.set(sx, 0.58, 0.61);
      shock.rotation.x = 0.34;
      shock.add(new THREE.Mesh(shockBodyGeo, engineMat));
      for (let c = -3; c <= 3; c++) {
        const ring = new THREE.Mesh(shockSpringGeo, chromeMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = c * 0.038;
        shock.add(ring);
      }
      this.chassisGroup.add(shock);
    }

    // Air-Cooled Single-Cylinder Finned Engine + Crankcase + Kickstart
    const crankcase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.16, 0.34, 14)), engineMat);
    crankcase.rotation.z = Math.PI / 2;
    crankcase.position.set(0, 0.39, 0.05);
    crankcase.castShadow = true;

    const cylCore = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.25, 0.2)), engineMat);
    cylCore.position.set(0, 0.57, -0.02);
    const finGeo = track(new THREE.BoxGeometry(0.25, 0.014, 0.26));
    for (let f = 0; f < 6; f++) {
      const fin = new THREE.Mesh(finGeo, chromeMat);
      fin.position.set(0, 0.48 + f * 0.036, -0.02);
      this.chassisGroup.add(fin);
    }
    const kickstart = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.18, 0.04)), chromeMat);
    kickstart.position.set(0.19, 0.34, 0.14);
    kickstart.rotation.x = 0.45;

    // Swept TubeGeometry Chrome Exhaust + Megaphone Muffler
    const exhaustCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.1, 0.56, -0.12),
      new THREE.Vector3(0.2, 0.44, -0.25),
      new THREE.Vector3(0.22, 0.27, 0.06),
      new THREE.Vector3(0.22, 0.28, 0.52),
    ]);
    const headerPipe = new THREE.Mesh(
      track(new THREE.TubeGeometry(exhaustCurve, 18, 0.028, 8, false)),
      chromeMat,
    );
    const muffler = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.048, 0.036, 0.62, 12)),
      chromeMat,
    );
    muffler.rotation.x = Math.PI / 2;
    muffler.position.set(0.22, 0.30, 0.72);

    // Sculpted Teardrop Fuel Tank + Monza Cap + Cream Pinstripes + Knee Pads + Brass Emblem
    const tankPts = [
      new THREE.Vector2(0.001, -0.32),
      new THREE.Vector2(0.14, -0.26),
      new THREE.Vector2(0.20, -0.05),
      new THREE.Vector2(0.17, 0.18),
      new THREE.Vector2(0.11, 0.30),
      new THREE.Vector2(0.001, 0.33),
    ];
    const tankGeo = track(new THREE.LatheGeometry(tankPts, 18));
    tankGeo.rotateX(Math.PI / 2);
    tankGeo.scale(1.0, 0.72, 1.0);
    const tank = new THREE.Mesh(tankGeo, this.tankMat);
    tank.position.set(0, 0.87, -0.22);
    tank.rotation.x = 0.08;
    tank.castShadow = true;

    const fuelCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.042, 0.046, 0.03, 12)), chromeMat);
    fuelCap.position.set(0, 0.99, -0.24);
    const kneePadGeo = track(new THREE.BoxGeometry(0.025, 0.09, 0.2));
    for (const kx of [-0.18, 0.18]) {
      const pad = new THREE.Mesh(kneePadGeo, rubberMat);
      pad.position.set(kx, 0.85, -0.15);
      const badge = new THREE.Mesh(track(new THREE.BoxGeometry(0.018, 0.028, 0.16)), brassBadgeMat);
      badge.position.set(kx * 1.05, 0.90, -0.24);
      const pinstripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.01, 0.016, 0.34)), stripeMat);
      pinstripe.position.set(kx * 0.98, 0.935, -0.22);
      pinstripe.rotation.x = 0.08;
      this.chassisGroup.add(pad, badge, pinstripe);
    }

    // Ribbed Dual Leather Seat + Rear Grab Rail
    const seatBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.3, 0.11, 0.66)), seatMat);
    seatBase.position.set(0, 0.80, 0.34);
    const pillionBump = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.06, 0.26)), seatMat);
    pillionBump.position.set(0, 0.85, 0.52);
    const grabRail = new THREE.Mesh(track(new THREE.TorusGeometry(0.14, 0.016, 6, 14, Math.PI)), chromeMat);
    grabRail.rotation.x = Math.PI / 2;
    grabRail.position.set(0, 0.82, 0.66);

    // Rear Fender, Tail Light & UP-85 License Plate
    const rearFender = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.06, 0.5)), this.tankMat);
    rearFender.position.set(0, 0.72, 0.76);
    rearFender.rotation.x = -0.38;
    this.tailLightMat = track(
      new THREE.MeshStandardMaterial({ color: 0xcc2222, emissive: 0xff2222, emissiveIntensity: 0.75 }),
    );
    const tailLight = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.11, 0.075, 0.075)),
      this.tailLightMat,
    );
    tailLight.position.set(0, 0.74, 0.96);
    const plate = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.22, 0.11, 0.02)),
      track(new THREE.MeshStandardMaterial({ color: 0xf4c430, roughness: 0.5 })),
    );
    plate.position.set(0, 0.62, 0.98);
    plate.rotation.x = -0.2;

    // Steering Handlebar + Telescopic Fork + Levers + Mirrors + Analog Speedo + Headlamp + Beam
    this.handlebarGroup = new THREE.Group();
    this.handlebarGroup.position.set(0, 0.86, -0.56);

    const forkUpperGeo = track(new THREE.CylinderGeometry(0.028, 0.028, 0.68, 10));
    const gaiterGeo = track(new THREE.CylinderGeometry(0.036, 0.036, 0.16, 10));
    for (const fx of [-0.11, 0.11]) {
      const fork = new THREE.Mesh(forkUpperGeo, chromeMat);
      fork.position.set(fx, -0.23, -0.11);
      fork.rotation.x = 0.34;
      const gaiter = new THREE.Mesh(gaiterGeo, rubberMat);
      gaiter.position.set(fx, -0.24, -0.115);
      gaiter.rotation.x = 0.34;
      this.handlebarGroup.add(fork, gaiter);
    }

    // Front Fender attached to Steering Fork
    const frontFender = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.045, 0.42)), this.tankMat);
    frontFender.position.set(0, -0.28, -0.24);
    frontFender.rotation.x = 0.25;

    const bar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, 0.78, 8)), chromeMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.16, 0.04);

    const gripGeo = track(new THREE.CylinderGeometry(0.029, 0.029, 0.13, 8));
    const leverGeo = track(new THREE.BoxGeometry(0.11, 0.014, 0.022));
    const mirrorStemGeo = track(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6));
    const mirrorHeadGeo = track(new THREE.BoxGeometry(0.09, 0.055, 0.02));
    for (const gx of [-0.34, 0.34]) {
      const grip = new THREE.Mesh(gripGeo, rubberMat);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(gx, 0.16, 0.04);
      const lever = new THREE.Mesh(leverGeo, chromeMat);
      lever.position.set(gx * 0.85, 0.155, -0.015);
      lever.rotation.y = Math.sign(gx) * 0.18;
      const mStem = new THREE.Mesh(mirrorStemGeo, chromeMat);
      mStem.position.set(gx * 0.75, 0.25, 0.03);
      mStem.rotation.z = -Math.sign(gx) * 0.25;
      const mHead = new THREE.Mesh(mirrorHeadGeo, chromeMat);
      mHead.position.set(gx * 0.85, 0.34, 0.03);
      this.handlebarGroup.add(grip, lever, mStem, mHead);
    }

    // Round Analog Speedometer Pod + Painted Dial Texture
    const speedo = new THREE.Mesh(track(new THREE.CylinderGeometry(0.054, 0.048, 0.045, 14)), chromeMat);
    speedo.position.set(0, 0.18, -0.05);
    speedo.rotation.x = -0.5;
    const dialMat = speedoDialMap
      ? track(new THREE.MeshBasicMaterial({ map: speedoDialMap }))
      : track(new THREE.MeshBasicMaterial({ color: 0x22262c }));
    const dialFace = new THREE.Mesh(track(new THREE.CircleGeometry(0.046, 14)), dialMat);
    dialFace.position.set(0, 0.203, -0.042);
    dialFace.rotation.x = -Math.PI / 2 - 0.5;

    // Chrome Headlamp + Lens + Night Light Beam Cone
    const headlampHousing = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.125, 0.095, 0.18, 14)),
      chromeMat,
    );
    headlampHousing.rotation.x = Math.PI / 2;
    headlampHousing.position.set(0, 0.04, -0.17);
    const headlampLens = new THREE.Mesh(track(new THREE.CircleGeometry(0.105, 14)), this.headlightMat);
    headlampLens.rotation.y = Math.PI;
    headlampLens.position.set(0, 0.04, -0.262);

    const beamGeo = track(new THREE.ConeGeometry(1.15, 5.5, 16, 1, true));
    beamGeo.translate(0, -2.75, 0);
    beamGeo.rotateX(Math.PI / 2);
    const beamMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xffe49e,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.headlightBeam = new THREE.Mesh(beamGeo, beamMat);
    this.headlightBeam.position.set(0, 0.02, -0.28);
    this.headlightBeam.visible = false;

    this.handlebarGroup.add(
      frontFender,
      bar,
      speedo,
      dialFace,
      headlampHousing,
      headlampLens,
      this.headlightBeam,
    );

    this.chassisGroup.add(
      backbone,
      downTube,
      swingarmL,
      swingarmR,
      sariGuardFrame,
      this.sideStand,
      crankcase,
      cylCore,
      kickstart,
      headerPipe,
      muffler,
      tank,
      fuelCap,
      seatBase,
      pillionBump,
      grabRail,
      rearFender,
      tailLight,
      plate,
      this.handlebarGroup,
    );

    // Contact shadow
    const shadowGeo = track(new THREE.PlaneGeometry(1.15, 2.3));
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = track(
      new THREE.MeshBasicMaterial({
        map: contactShadowMap,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      }),
    );
    const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    contactShadow.position.y = 0.015;
    this.group.add(contactShadow);

    this.syncTransform();
  }

  public applyCustomization(upgrades: string[], activeVehicleId: string): void {
    const seatCfg = getVehicleSeatConfig(activeVehicleId);
    this.riderSeat.position.set(seatCfg.localPos.x, seatCfg.localPos.y, seatCfg.localPos.z);
    this.riderSeat.rotation.y = seatCfg.localYaw;

    if (activeVehicleId === 'chambal_cruiser') {
      this.tankMat.color.setHex(0x1b4d3e);
    } else if (upgrades.includes('bike_paint_saffron')) {
      this.tankMat.color.setHex(0xe8731a);
    } else {
      this.tankMat.color.setHex(0xa62a20);
    }
  }

  public getRiderSeatWorldPose(outPos: THREE.Vector3, outQuat: THREE.Quaternion): {
    steerAngle: number;
  } {
    this.group.updateMatrixWorld(true);
    this.riderSeat.getWorldPosition(outPos);
    this.riderSeat.getWorldQuaternion(outQuat);
    return { steerAngle: this.physics.steerAngle };
  }

  public setState(pos: { x: number; y: number; z: number }, yaw: number): void {
    this.position.set(pos.x, pos.y, pos.z);
    this.yaw = yaw;
    this.forwardSpeed = 0;
    this.leanAngle = 0;
    this.pitchAngle = 0;
    this.suspensionOffset = 0;
    this.rpm = 1100;
    this.gear = 1;
    this.physics = createInitialMotorcyclePhysicsState(yaw);
    this.prevGroundY = pos.y;
    this.syncTransform();
  }

  public update(
    dt: number,
    input: BikeInput,
    isRidden: boolean,
    isNight: boolean,
    upgrades: string[],
    activeVehicleId: string,
    obstacles: BoxObstacle[],
    onCrash?: (speed: number) => void,
    waterSeason: SeasonalWaterLevel = 'normal',
  ): {
    distanceMoved: number;
    speedKmh: number;
    rpm: number;
    rpmNorm: number;
    gear: MotorcycleGear;
    gearChanged: 'up' | 'down' | null;
    isBraking: boolean;
    isDrifting: boolean;
    skidIntensity: number;
    throttleLoad: number;
    collided: boolean;
    waterBlocked?: boolean;
  } {
    this.headlightMat.emissiveIntensity = isRidden || isNight ? 1.9 : 0.28;
    this.headlightBeam.visible = isNight && isRidden;
    // Tuck side stand up while riding, deploy when parked
    this.sideStand.rotation.x = THREE.MathUtils.damp(this.sideStand.rotation.x, isRidden ? 1.35 : 0.05, 10, dt);

    const hasTune = upgrades.includes('engine_tune');
    this.physics.yaw = this.yaw;
    this.physics.forwardSpeed = this.forwardSpeed;

    const slopeSin = computeTerrainSlopeSin(
      this.position.x,
      this.position.z,
      this.yaw,
      groundHeightAt,
    );
    const groundDeltaY = this.position.y - this.prevGroundY;
    this.prevGroundY = this.position.y;

    const physRes = stepMotorcyclePhysics(this.physics, {
      dt,
      throttle: input.throttle,
      steer: input.steer,
      handbrake: Boolean(input.handbrake),
      isRidden,
      activeVehicleId,
      hasEngineTune: hasTune,
      terrainSlopeSin: slopeSin,
      groundDeltaY,
    });

    this.forwardSpeed = this.physics.forwardSpeed;
    this.yaw = this.physics.yaw;
    this.leanAngle = this.physics.leanAngle;
    this.pitchAngle = this.physics.pitchAngle;
    this.suspensionOffset = this.physics.suspensionOffset;
    this.rpm = physRes.rpm;
    this.gear = physRes.gear;

    this.handlebarGroup.rotation.y = this.physics.steerAngle;
    this.tailLightMat.emissiveIntensity = physRes.isBraking ? 2.8 : isNight || isRidden ? 0.85 : 0.35;

    const prevX = this.position.x;
    const prevZ = this.position.z;

    const moveHeading = this.yaw + this.physics.driftSlip * 0.65;
    const dirX = -Math.sin(moveHeading);
    const dirZ = -Math.cos(moveHeading);
    const nextX = this.position.x + dirX * this.forwardSpeed * dt;
    const nextZ = this.position.z + dirZ * this.forwardSpeed * dt;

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
    this.position.y = groundHeightAt(this.position.x, this.position.z);

    if (col.collided && Math.abs(this.forwardSpeed) > 4.5) {
      onCrash?.(Math.abs(this.forwardSpeed));
      this.physics.suspensionVelocity -= Math.min(1.6, Math.abs(this.forwardSpeed) * 0.12);
      this.forwardSpeed *= -0.25;
      this.physics.forwardSpeed = this.forwardSpeed;
    } else if (col.collided) {
      this.forwardSpeed *= 0.4;
      this.physics.forwardSpeed = this.forwardSpeed;
    }

    const distMoved = Math.hypot(this.position.x - prevX, this.position.z - prevZ);
    const sign = this.forwardSpeed >= 0 ? -1 : 1;
    this.wheelSpin += (distMoved / 0.36) * sign;
    this.frontWheel.rotation.x = this.wheelSpin;
    this.rearWheel.rotation.x = this.wheelSpin;

    // Subtle idle cylinder thump vibration when mounted
    if (isRidden) {
      this.idleVibPhase += dt * (24 + physRes.rpmNorm * 34);
    }

    this.syncTransform(isRidden);
    return {
      distanceMoved: distMoved,
      speedKmh: physRes.speedKmh,
      rpm: physRes.rpm,
      rpmNorm: physRes.rpmNorm,
      gear: physRes.gear,
      gearChanged: physRes.gearChanged,
      isBraking: physRes.isBraking,
      isDrifting: physRes.isDrifting,
      skidIntensity: physRes.skidIntensity,
      throttleLoad: physRes.throttleLoad,
      collided: col.collided,
      waterBlocked: col.waterBlocked,
    };
  }

  public syncTransform(isRidden = false): void {
    this.group.position.copy(this.position);
    this.group.rotation.set(0, this.yaw, 0);
    const idleBuzz = isRidden ? Math.sin(this.idleVibPhase) * 0.004 : 0;
    this.chassisGroup.position.y = this.suspensionOffset + idleBuzz;
    this.chassisGroup.rotation.set(this.pitchAngle, 0, this.leanAngle);
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}

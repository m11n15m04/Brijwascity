import * as THREE from 'three';
import type { SeasonalWaterLevel } from '../../config/gameConfig';
import {
  resolveCircleObstacles,
  type BoxObstacle,
} from '../physics/collisionMath';
import {
  BRAJ_WORLD_BOUNDS,
  getWaterDepthAt,
  getWaterSurfaceY,
  groundHeightAt,
  yamunaCenterX,
} from '../world/brajTerrain';
import {
  FLEET_VEHICLE_SPECS,
  type VehicleSpec,
} from './vehicleCatalog';
import { getVehicleSeatConfig } from './vehicleSeating';

export interface FleetInput {
  throttle: number; // -1..1
  steer: number; // -1..1
  ascend: boolean;
  descend: boolean;
}

export interface FleetActor {
  spec: VehicleSpec;
  group: THREE.Group;
  riderSeat: THREE.Object3D;
  position: THREE.Vector3;
  yaw: number;
  speedMs: number;
  steerAngle: number;
  pedalPhase: number;
  altitudeAboveGround: number;
  energyPct: number;
  healthPct: number;
  wheels: THREE.Object3D[];
  spinners: THREE.Object3D[]; // pedals, propellers, rotors
  paintMeshes: THREE.Mesh[];
  paintMat: THREE.MeshStandardMaterial;
  headlight?: THREE.Mesh;
  pilotOffset: { y: number; z: number };
}

function buildFleetMesh(
  spec: VehicleSpec,
  contactShadowMap: THREE.Texture,
): {
  group: THREE.Group;
  riderSeat: THREE.Object3D;
  wheels: THREE.Object3D[];
  spinners: THREE.Object3D[];
  paintMeshes: THREE.Mesh[];
  paintMat: THREE.MeshStandardMaterial;
  pilotOffset: { y: number; z: number };
} {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const spinners: THREE.Object3D[] = [];
  const paintMeshes: THREE.Mesh[] = [];

  const paintMat = new THREE.MeshStandardMaterial({
    color: spec.defaultColor,
    roughness: 0.35,
    metalness: 0.28,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    roughness: 0.45,
    metalness: 0.22,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1d1f24,
    roughness: 0.78,
    metalness: 0.15,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd9dde2,
    roughness: 0.25,
    metalness: 0.85,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x8bc9e0,
    roughness: 0.12,
    metalness: 0.25,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x7c4f2b,
    roughness: 0.82,
  });
  const cushionMat = new THREE.MeshStandardMaterial({
    color: 0x3b2418,
    roughness: 0.76,
  });

  const addWheel = (x: number, y: number, z: number, r: number, w: number) => {
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(x, y, z);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 12), darkMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.52, r * 0.52, w + 0.02, 10), chromeMat);
    hub.rotation.z = Math.PI / 2;
    wheelGroup.add(tire, hub);
    group.add(wheelGroup);
    wheels.push(wheelGroup);
  };

  const seatCfg = getVehicleSeatConfig(spec.id);
  let pilotOffset = { y: seatCfg.localPos.y, z: seatCfg.localPos.z };

  if (spec.id === 'desi_bicycle') {
    addWheel(0, 0.34, 0.55, 0.34, 0.07);
    addWheel(0, 0.34, -0.55, 0.34, 0.07);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.02), paintMat);
    frame.position.set(0, 0.56, 0);
    const seatPost = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.56, 8), chromeMat);
    seatPost.position.set(0, 0.60, -0.18);
    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.66, 0.07), paintMat);
    fork.position.set(0, 0.68, 0.43);
    fork.rotation.x = -0.22;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.045, 0.055), chromeMat);
    bar.position.set(0, 1.04, 0.34);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.24), darkMat);
    seat.position.set(0, 0.86, -0.18);
    const crank = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.06, 0.06), chromeMat);
    crank.position.set(0, 0.34, 0.02);
    spinners.push(crank);
    paintMeshes.push(frame, fork);
    group.add(frame, seatPost, fork, bar, seat, crank);
  } else if (spec.id === 'braj_scooty' || spec.id === 'chetan_scooter') {
    addWheel(0, 0.26, 0.62, 0.26, 0.12);
    addWheel(0, 0.26, -0.62, 0.26, 0.12);
    const rearBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.78), paintMat);
    rearBody.position.set(0, 0.48, -0.36);
    const floorboard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.58), darkMat);
    floorboard.position.set(0, 0.24, 0.18);
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.22), paintMat);
    apron.position.set(0, 0.66, 0.50);
    apron.rotation.x = -0.18;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.64), darkMat);
    seat.position.set(0, 0.74, -0.22);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.07, 0.12), accentMat);
    handle.position.set(0, 1.04, 0.36);
    paintMeshes.push(rearBody, apron);
    group.add(rearBody, floorboard, apron, seat, handle);
    if (spec.id === 'chetan_scooter') {
      const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 10), darkMat);
      spare.rotation.z = Math.PI / 2;
      spare.position.set(0.26, 0.48, -0.42);
      group.add(spare);
    }
  } else if (spec.id === 'heritage_hand_rickshaw') {
    addWheel(0, 0.26, 0.90, 0.26, 0.12);
    addWheel(-0.62, 0.26, -0.68, 0.26, 0.12);
    addWheel(0.62, 0.26, -0.68, 0.26, 0.12);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.08, 1.84), woodMat);
    deck.position.set(0, 0.28, -0.04);
    deck.castShadow = true;
    const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.68, 0.12), woodMat);
    frontPost.position.set(0, 0.64, 0.72);
    const tiller = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.055, 0.06), chromeMat);
    tiller.position.set(0, 1.04, 0.39);
    const tillerStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8), chromeMat);
    tillerStem.position.set(0, 0.86, 0.56);
    tillerStem.rotation.x = 0.78;
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.14, 0.52), cushionMat);
    bench.position.set(0, 0.71, -0.08);
    const benchBase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.38, 0.46), woodMat);
    benchBase.position.set(0, 0.49, -0.08);
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.44, 0.12), cushionMat);
    backrest.position.set(0, 0.96, -0.34);
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 1.38), woodMat);
    railL.position.set(-0.58, 0.52, -0.18);
    const railR = railL.clone();
    railR.position.x = 0.58;
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.16, 10), accentMat);
    lantern.position.set(0, 0.86, 0.86);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.10, 1.72), accentMat);
    roof.position.set(0, 2.02, -0.18);
    group.add(deck, frontPost, tiller, tillerStem, bench, benchBase, backrest, railL, railR, lantern, roof);
    for (const sx of [-0.56, 0.56]) {
      for (const sz of [-0.90, 0.48]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.68, 6), chromeMat);
        post.position.set(sx, 1.15, sz);
        group.add(post);
      }
    }
  } else if (spec.id === 'cycle_rickshaw') {
    addWheel(0, 0.28, 0.92, 0.28, 0.09);
    addWheel(-0.62, 0.28, -0.66, 0.28, 0.10);
    addWheel(0.62, 0.28, -0.66, 0.28, 0.10);
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.48), paintMat);
    spine.position.set(0, 0.54, 0.14);
    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.08), paintMat);
    fork.position.set(0, 0.68, 0.80);
    fork.rotation.x = -0.22;
    const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.045, 0.06), chromeMat);
    handleBar.position.set(0, 1.04, 0.60);
    const saddlePost = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.34, 8), chromeMat);
    saddlePost.position.set(0, 0.68, 0.14);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.26), darkMat);
    saddle.position.set(0, 0.82, 0.14);
    const crank = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.06, 0.06), chromeMat);
    crank.position.set(0, 0.32, 0.26);
    spinners.push(crank);
    // Rear covered passenger carriage (behind cyclist at z < -0.15)
    const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.92), woodMat);
    rearDeck.position.set(0, 0.34, -0.58);
    const rearSeat = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.16, 0.46), cushionMat);
    rearSeat.position.set(0, 0.68, -0.62);
    const rearBack = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.48, 0.14), paintMat);
    rearBack.position.set(0, 0.94, -0.88);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.10, 0.96), accentMat);
    canopy.position.set(0, 2.02, -0.56);
    paintMeshes.push(spine, fork, rearBack);
    group.add(spine, fork, handleBar, saddlePost, saddle, crank, rearDeck, rearSeat, rearBack, canopy);
    for (const sx of [-0.54, 0.54]) {
      for (const sz of [-0.94, -0.20]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.62, 6), chromeMat);
        post.position.set(sx, 1.18, sz);
        group.add(post);
      }
    }
  } else if (spec.category === 'three_wheeler') {
    // e_rickshaw & auto_rickshaw: open side cockpit + front handlebar/windshield + rear passenger cabin
    addWheel(0, 0.26, 0.92, 0.26, 0.14);
    addWheel(-0.62, 0.26, -0.68, 0.26, 0.14);
    addWheel(0.62, 0.26, -0.68, 0.26, 0.14);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.08, 1.88), darkMat);
    floor.position.set(0, 0.24, 0.02);
    const rearBody = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.56, 0.96), paintMat);
    rearBody.position.set(0, 0.56, -0.54);
    rearBody.castShadow = true;
    const frontCowl = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.72, 0.34), paintMat);
    frontCowl.position.set(0, 0.64, 0.80);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.72, 0.06), glassMat);
    glass.position.set(0, 1.38, 0.72);
    const driverSeat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.42), cushionMat);
    driverSeat.position.set(0, 0.72, 0.22);
    const driverBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.34), darkMat);
    driverBase.position.set(0, 0.47, 0.22);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.05, 0.06), chromeMat);
    handle.position.set(0, 1.04, 0.58);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.16, 0.50), cushionMat);
    bench.position.set(0, 0.74, -0.62);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.10, 1.78), accentMat);
    roof.position.set(0, 2.02, -0.14);
    paintMeshes.push(rearBody, frontCowl);
    group.add(floor, rearBody, frontCowl, glass, driverSeat, driverBase, handle, bench, roof);
    for (const sx of [-0.58, 0.58]) {
      for (const sz of [-0.95, 0.58]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.56, 6), chromeMat);
        post.position.set(sx, 1.22, sz);
        group.add(post);
      }
    }
  } else if (spec.category === 'four_wheeler') {
    const isSuv = spec.id === 'giriraj_suv';
    const isVan = spec.id === 'chota_haathi_van';
    const isSedan = spec.id === 'ambassador_sedan';
    const wheelR = isSuv ? 0.42 : 0.33;
    const trackX = isSuv ? 0.92 : 0.82;
    const wheelbaseZ = isSedan ? 1.38 : 1.18;
    addWheel(-trackX, wheelR, wheelbaseZ, wheelR, 0.22);
    addWheel(trackX, wheelR, wheelbaseZ, wheelR, 0.22);
    addWheel(-trackX, wheelR, -wheelbaseZ, wheelR, 0.22);
    addWheel(trackX, wheelR, -wheelbaseZ, wheelR, 0.22);

    const lowerLen = isSedan ? 4.1 : isSuv ? 4.0 : isVan ? 3.7 : 3.4;
    const lowerW = isSuv ? 1.88 : 1.68;
    const lowerH = isSuv ? 0.48 : 0.42;
    const lowerY = wheelR + 0.12;

    if (isVan) {
      // Open-cab Mini Delivery Van with transparent windshield, interior RHD driver seat & cargo bed
      const chassisBase = new THREE.Mesh(new THREE.BoxGeometry(lowerW, 0.16, lowerLen), darkMat);
      chassisBase.position.set(0, lowerY - 0.08, 0);
      const frontNose = new THREE.Mesh(new THREE.BoxGeometry(lowerW - 0.08, 0.58, 0.46), paintMat);
      frontNose.position.set(0, lowerY + 0.28, 1.48);
      const cabRearWall = new THREE.Mesh(new THREE.BoxGeometry(lowerW - 0.1, 1.24, 0.12), paintMat);
      cabRearWall.position.set(0, lowerY + 0.86, 0.44);
      const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(lowerW - 0.1, 0.08, 1.22), paintMat);
      cabRoof.position.set(0, 1.98, 1.0);
      const windshield = new THREE.Mesh(new THREE.BoxGeometry(lowerW - 0.2, 0.68, 0.06), glassMat);
      windshield.position.set(0, 1.48, 1.56);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.44), cushionMat);
      seat.position.set(-0.34, 0.74, 0.88);
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 8, 14), darkMat);
      wheel.position.set(-0.34, 1.02, 1.24);
      wheel.rotation.x = 0.75;
      for (const sx of [-lowerW / 2 + 0.08, lowerW / 2 - 0.08]) {
        const doorLow = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.44, 1.05), paintMat);
        doorLow.position.set(sx, lowerY + 0.22, 0.95);
        const pillarF = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 0.09), paintMat);
        pillarF.position.set(sx, 1.40, 1.54);
        paintMeshes.push(doorLow, pillarF);
        group.add(doorLow, pillarF);
      }
      const cargoFloor = new THREE.Mesh(new THREE.BoxGeometry(lowerW, 0.18, 2.05), paintMat);
      cargoFloor.position.set(0, lowerY + 0.12, -0.78);
      const cargoSideL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.55, 2.0), accentMat);
      cargoSideL.position.set(-lowerW / 2 + 0.06, lowerY + 0.46, -0.78);
      const cargoSideR = cargoSideL.clone();
      cargoSideR.position.x = lowerW / 2 - 0.06;
      const canMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.75, roughness: 0.3 });
      for (let c = 0; c < 3; c++) {
        const can = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.54, 10), canMat);
        can.position.set((c - 1) * 0.45, lowerY + 0.48, -0.8);
        group.add(can);
      }
      paintMeshes.push(frontNose, cabRearWall, cabRoof, cargoFloor);
      group.add(chassisBase, frontNose, cabRearWall, cabRoof, windshield, seat, wheel, cargoFloor, cargoSideL, cargoSideR);
    } else {
      // Hollow open-interior glass cabin so seated RHD driver is visible without clipping
      const floor = new THREE.Mesh(new THREE.BoxGeometry(lowerW, 0.14, lowerLen), darkMat);
      floor.position.set(0, lowerY - 0.04, 0);
      const hoodLen = isSedan ? 1.15 : isSuv ? 1.08 : 0.95;
      const hood = new THREE.Mesh(new THREE.BoxGeometry(lowerW - 0.06, lowerH, hoodLen), paintMat);
      hood.position.set(0, lowerY + lowerH * 0.35, lowerLen / 2 - hoodLen / 2);
      hood.castShadow = true;
      const trunkLen = isSedan ? 1.02 : 0.52;
      const trunk = new THREE.Mesh(new THREE.BoxGeometry(lowerW - 0.06, lowerH, trunkLen), paintMat);
      trunk.position.set(0, lowerY + lowerH * 0.35, -lowerLen / 2 + trunkLen / 2);
      trunk.castShadow = true;

      const midZ = isSedan ? -0.14 : -0.1;
      const midLen = lowerLen - hoodLen - trunkLen + 0.1;
      for (const sx of [-lowerW / 2 + 0.07, lowerW / 2 - 0.07]) {
        const sideSill = new THREE.Mesh(new THREE.BoxGeometry(0.12, lowerH, midLen), paintMat);
        sideSill.position.set(sx, lowerY + lowerH * 0.35, midZ);
        paintMeshes.push(sideSill);
        group.add(sideSill);
      }

      const roofY = isSuv ? 2.02 : 1.84;
      const cabLen = isSuv ? 2.35 : 1.92;
      const cabZ = isSedan ? -0.22 : -0.16;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(lowerW - 0.18, 0.08, cabLen), paintMat);
      roof.position.set(0, roofY, cabZ);
      roof.castShadow = true;

      // 4 slim pillars + transparent windows
      const beltTop = lowerY + lowerH * 0.85;
      const pillarH = roofY - beltTop;
      const pillarY = beltTop + pillarH * 0.5;
      for (const sx of [-lowerW / 2 + 0.12, lowerW / 2 - 0.12]) {
        for (const sz of [cabZ - cabLen / 2 + 0.08, cabZ + cabLen / 2 - 0.08]) {
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, pillarH, 0.09), paintMat);
          pillar.position.set(sx, pillarY, sz);
          paintMeshes.push(pillar);
          group.add(pillar);
        }
      }
      const windshield = new THREE.Mesh(new THREE.BoxGeometry(lowerW - 0.28, pillarH * 0.92, 0.05), glassMat);
      windshield.position.set(0, pillarY, cabZ + cabLen / 2 - 0.05);
      const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(lowerW - 0.28, pillarH * 0.9, 0.05), glassMat);
      rearGlass.position.set(0, pillarY, cabZ - cabLen / 2 + 0.05);

      // Visible RHD driver seat + backrest + dashboard + steering wheel
      const seatTop = seatCfg.localPos.y - 0.09;
      const seatX = seatCfg.localPos.x;
      const seatZ = seatCfg.localPos.z;
      const driverSeat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.10, 0.44), cushionMat);
      driverSeat.position.set(seatX, seatTop - 0.05, seatZ);
      const driverBack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.48, 0.10), cushionMat);
      driverBack.position.set(seatX, seatTop + 0.22, seatZ - 0.22);
      const dash = new THREE.Mesh(new THREE.BoxGeometry(lowerW - 0.26, 0.24, 0.26), darkMat);
      dash.position.set(0, beltTop - 0.02, cabZ + cabLen / 2 - 0.20);
      const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 8, 14), darkMat);
      steeringWheel.position.set(seatX, seatTop + 0.26, seatZ + 0.36);
      steeringWheel.rotation.x = 0.65;

      paintMeshes.push(hood, trunk, roof);
      group.add(floor, hood, trunk, roof, windshield, rearGlass, driverSeat, driverBack, dash, steeringWheel);

      if (isSuv) {
        const rack = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.07, 1.58), darkMat);
        rack.position.set(0, roofY + 0.07, cabZ - 0.06);
        const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.2, 12), darkMat);
        spare.rotation.x = Math.PI / 2;
        spare.position.set(0, lowerY + 0.25, -lowerLen / 2 - 0.12);
        group.add(rack, spare);
      }
    }

    // Headlights
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfff5cc,
      emissive: 0xffd275,
      emissiveIntensity: 0.6,
    });
    for (const sx of [-lowerW * 0.34, lowerW * 0.34]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.08), lampMat);
      hl.position.set(sx, lowerY + 0.16, lowerLen / 2 + 0.02);
      group.add(hl);
    }
  } else if (spec.category === 'water') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.62, 5.2), woodMat);
    hull.position.set(0, 0.22, 0);
    hull.castShadow = true;
    const prow = new THREE.Mesh(new THREE.ConeGeometry(1.12, 1.5, 4), woodMat);
    prow.rotation.x = Math.PI / 2;
    prow.rotation.y = Math.PI / 4;
    prow.position.set(0, 0.28, 3.25);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.14, 5.28), paintMat);
    trim.position.set(0, 0.56, 0);
    const helmBench = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 0.48), cushionMat);
    helmBench.position.set(0, 0.61, -1.35);
    const canopyTop = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 2.4), accentMat);
    canopyTop.position.set(0, 2.02, -0.35);
    for (const sx of [-0.88, 0.88]) {
      for (const sz of [-1.4, 0.7]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.44, 6), woodMat);
        post.position.set(sx, 1.28, sz);
        group.add(post);
      }
    }
    paintMeshes.push(trim);
    group.add(hull, prow, trim, helmBench, canopyTop);
  } else if (spec.id === 'pushpak_airplane') {
    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.42, 5.8, 12), paintMat);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.position.set(0, 1.02, 0);
    fuselage.castShadow = true;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.14, 1.35), paintMat);
    wing.position.set(0, 1.98, 0.45);
    wing.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(8.64, 0.16, 0.24), accentMat);
    stripe.position.set(0, 1.99, 0.1);
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.2, 0.95), accentMat);
    tailFin.position.set(0, 1.75, -2.5);
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.1, 0.65), paintMat);
    hStab.position.set(0, 1.32, -2.55);
    const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.76, 1.4), glassMat);
    cabinGlass.position.set(0, 1.56, 0.55);
    const pilotSeat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.44), cushionMat);
    pilotSeat.position.set(0, 0.98, 0.45);
    const prop = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.06), darkMat);
    prop.position.set(0, 1.02, 3.02);
    spinners.push(prop);
    addWheel(-0.92, 0.26, 0.8, 0.26, 0.14);
    addWheel(0.92, 0.26, 0.8, 0.26, 0.14);
    addWheel(0, 0.22, 2.35, 0.22, 0.12);
    paintMeshes.push(fuselage, wing, hStab);
    group.add(fuselage, wing, stripe, tailFin, hStab, cabinGlass, pilotSeat, prop);
  } else if (spec.id === 'braj_helicopter') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.15, 2.4), paintMat);
    hull.position.set(0, 1.05, -0.35);
    hull.castShadow = true;
    const floorDeck = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.14, 1.4), darkMat);
    floorDeck.position.set(0, 0.62, 0.92);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.52, 1.32, 1.15), glassMat);
    glass.position.set(0, 1.44, 1.18);
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.10, 1.25), paintMat);
    roofCap.position.set(0, 2.12, 1.12);
    const pilotSeat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.44), cushionMat);
    pilotSeat.position.set(0, 0.90, 0.75);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 3.4), paintMat);
    boom.position.set(0, 1.22, -2.75);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.55, 8), darkMat);
    mast.position.set(0, 2.28, -0.05);
    const rotorHub = new THREE.Group();
    rotorHub.position.set(0, 2.55, -0.05);
    const bladeA = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.06, 0.24), darkMat);
    const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 7.2), darkMat);
    const tipA = new THREE.Mesh(new THREE.BoxGeometry(7.3, 0.07, 0.24), accentMat);
    rotorHub.add(bladeA, bladeB, tipA);
    spinners.push(rotorHub);
    for (const sx of [-0.88, 0.88]) {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.1, 6), chromeMat);
      skid.rotation.x = Math.PI / 2;
      skid.position.set(sx, 0.12, 0.15);
      const strut1 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 6), chromeMat);
      strut1.position.set(sx, 0.46, 0.9);
      const strut2 = strut1.clone();
      strut2.position.z = -0.7;
      group.add(skid, strut1, strut2);
    }
    paintMeshes.push(hull, roofCap, boom);
    group.add(hull, floorDeck, glass, roofCap, pilotSeat, boom, mast, rotorHub);
  }

  // Soft contact shadow blob
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.category === 'air' ? 5.6 : 3.2, spec.category === 'air' ? 5.6 : 4.2),
    new THREE.MeshBasicMaterial({
      map: contactShadowMap,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  group.add(shadowPlane);

  const riderSeat = new THREE.Object3D();
  riderSeat.name = 'RiderSeat';
  riderSeat.position.set(seatCfg.localPos.x, seatCfg.localPos.y, seatCfg.localPos.z);
  riderSeat.rotation.y = seatCfg.localYaw;
  group.add(riderSeat);

  return { group, riderSeat, wheels, spinners, paintMeshes, paintMat, pilotOffset };
}

export class FleetController {
  public root = new THREE.Group();
  public actors: FleetActor[] = [];
  private activeActorId: string | null = null;

  constructor(contactShadowMap: THREE.Texture, waterSeason: SeasonalWaterLevel = 'normal') {
    for (const spec of FLEET_VEHICLE_SPECS) {
      const meshData = buildFleetMesh(spec, contactShadowMap);
      const startY =
        spec.category === 'water'
          ? getWaterSurfaceY(waterSeason) + 0.08
          : groundHeightAt(spec.defaultSpawn.x, spec.defaultSpawn.z);

      meshData.group.position.set(spec.defaultSpawn.x, startY, spec.defaultSpawn.z);
      meshData.group.rotation.y = spec.defaultSpawn.yaw;
      this.root.add(meshData.group);

      this.actors.push({
        spec,
        group: meshData.group,
        riderSeat: meshData.riderSeat,
        position: new THREE.Vector3(spec.defaultSpawn.x, startY, spec.defaultSpawn.z),
        yaw: spec.defaultSpawn.yaw,
        speedMs: 0,
        steerAngle: 0,
        pedalPhase: 0,
        altitudeAboveGround: 0,
        energyPct: 100,
        healthPct: 100,
        wheels: meshData.wheels,
        spinners: meshData.spinners,
        paintMeshes: meshData.paintMeshes,
        paintMat: meshData.paintMat,
        pilotOffset: meshData.pilotOffset,
      });
    }
  }

  public getActor(id: string | null): FleetActor | undefined {
    if (!id) return undefined;
    return this.actors.find((a) => a.spec.id === id);
  }

  public setActiveVehicle(id: string | null): void {
    this.activeActorId = id;
  }

  public applyCustomizations(
    colors: Record<string, string>,
    healthMap: Record<string, number>,
    energyMap: Record<string, number>,
  ): void {
    for (const a of this.actors) {
      const customColor = colors[a.spec.id];
      if (customColor) {
        a.paintMat.color.set(customColor);
      } else {
        a.paintMat.color.set(a.spec.defaultColor);
      }
      if (typeof healthMap[a.spec.id] === 'number') {
        a.healthPct = healthMap[a.spec.id];
      }
      if (typeof energyMap[a.spec.id] === 'number') {
        a.energyPct = energyMap[a.spec.id];
      }
    }
  }

  public getRiderSeatWorldPose(
    actor: FleetActor,
    outPos: THREE.Vector3,
    outQuat: THREE.Quaternion,
  ): {
    posture: ReturnType<typeof getVehicleSeatConfig>['posture'];
    pedalPhase: number;
    steerAngle: number;
  } {
    actor.group.updateMatrixWorld(true);
    actor.riderSeat.getWorldPosition(outPos);
    actor.riderSeat.getWorldQuaternion(outQuat);
    const cfg = getVehicleSeatConfig(actor.spec.id);
    return {
      posture: cfg.posture,
      pedalPhase: actor.pedalPhase,
      steerAngle: actor.steerAngle,
    };
  }

  public summonVehicleNearPlayer(
    vehicleId: string,
    px: number,
    pz: number,
    pyaw: number,
    waterSeason: SeasonalWaterLevel = 'normal',
  ): FleetActor | undefined {
    const actor = this.getActor(vehicleId);
    if (!actor) return undefined;

    let sx = px - Math.sin(pyaw) * 3.1;
    let sz = pz - Math.cos(pyaw) * 3.1;

    if (actor.spec.category === 'water') {
      // Summon boat into nearest Yamuna channel point near player's Z
      sx = yamunaCenterX(pz);
      sz = pz;
    }

    const sy =
      actor.spec.category === 'water'
        ? getWaterSurfaceY(waterSeason) + 0.08
        : groundHeightAt(sx, sz);

    actor.position.set(sx, sy, sz);
    actor.yaw = pyaw + Math.PI;
    actor.speedMs = 0;
    actor.steerAngle = 0;
    actor.altitudeAboveGround = 0;
    actor.group.position.copy(actor.position);
    actor.group.rotation.set(0, actor.yaw, 0);
    actor.group.visible = true;
    return actor;
  }

  public update(
    dt: number,
    elapsedSec: number,
    input: FleetInput,
    playerPos: THREE.Vector3,
    obstacles: BoxObstacle[],
    waterSeason: SeasonalWaterLevel,
    onCollisionImpact?: (impactSpeed: number) => void,
  ): { speedKmh: number; distanceMoved: number; altitude: number; energyPct: number } {
    let activeSpeedKmh = 0;
    let activeDistMoved = 0;
    let activeAltitude = 0;
    let activeEnergyPct = 100;

    for (const actor of this.actors) {
      const isActive = actor.spec.id === this.activeActorId;
      const distToPlayer = Math.hypot(
        actor.position.x - playerPos.x,
        actor.position.z - playerPos.z,
      );

      // Distance cull far parked vehicles for smooth FPS
      const maxVisDist = actor.spec.category === 'air' ? 290 : 220;
      actor.group.visible = isActive || distToPlayer <= maxVisDist;

      if (!isActive) {
        // Gentle idle bob for boats
        if (actor.spec.category === 'water' && actor.group.visible) {
          const waterY = getWaterSurfaceY(waterSeason);
          actor.position.y = waterY + 0.08 + Math.sin(elapsedSec * 2.1 + actor.position.z) * 0.05;
          actor.group.position.copy(actor.position);
          actor.group.rotation.z = Math.sin(elapsedSec * 1.7) * 0.025;
        }
        continue;
      }

      const maxMs = actor.spec.maxSpeedKmh / 3.6;
      const hasMotor = actor.spec.energyType !== 'manual';
      const energyLimbMult = hasMotor && actor.energyPct <= 1 ? 0.35 : 1;

      if (actor.spec.id === 'braj_helicopter') {
        // Helicopter vertical lift + directional hover flight
        if (input.ascend) {
          actor.altitudeAboveGround = Math.min(72, actor.altitudeAboveGround + dt * 13);
        } else if (input.descend) {
          actor.altitudeAboveGround = Math.max(0, actor.altitudeAboveGround - dt * 13);
        }
        const airborne = actor.altitudeAboveGround > 0.4;
        const targetSpeed = airborne ? input.throttle * maxMs * energyLimbMult : 0;
        actor.speedMs = THREE.MathUtils.lerp(actor.speedMs, targetSpeed, Math.min(1, dt * 3.5));
        actor.yaw -= input.steer * actor.spec.turnRate * dt;

        const nx = actor.position.x + Math.sin(actor.yaw) * actor.speedMs * dt;
        const nz = actor.position.z + Math.cos(actor.yaw) * actor.speedMs * dt;
        actor.position.x = THREE.MathUtils.clamp(nx, -600, 600);
        actor.position.z = THREE.MathUtils.clamp(nz, -600, 600);
        const groundY = Math.max(getWaterSurfaceY(waterSeason), groundHeightAt(actor.position.x, actor.position.z));
        actor.position.y = groundY + actor.altitudeAboveGround;

        actor.group.position.copy(actor.position);
        const pitch = THREE.MathUtils.clamp((actor.speedMs / maxMs) * 0.22, -0.14, 0.22);
        const roll = airborne ? -input.steer * 0.16 : 0;
        actor.group.rotation.set(pitch, actor.yaw, roll);

        // Always spin helicopter rotor smoothly while boarded
        for (const s of actor.spinners) {
          s.rotation.y += dt * (airborne ? 22 : 12);
        }
        activeDistMoved = Math.abs(actor.speedMs) * dt;
      } else if (actor.spec.id === 'pushpak_airplane') {
        // Fixed-wing airplane: runway roll -> takeoff lift above 14 m/s -> banking turns
        const targetSpeed = input.throttle > 0
          ? input.throttle * maxMs * energyLimbMult
          : input.throttle < 0
            ? Math.max(-4, actor.speedMs - actor.spec.accel * dt)
            : Math.max(0, actor.speedMs - dt * 5.5);

        if (input.throttle > 0) {
          actor.speedMs = THREE.MathUtils.lerp(actor.speedMs, targetSpeed, Math.min(1, dt * 1.8));
        } else {
          actor.speedMs = targetSpeed;
        }

        const canFly = actor.speedMs >= 13.5;
        if (canFly && input.ascend) {
          actor.altitudeAboveGround = Math.min(76, actor.altitudeAboveGround + dt * 12);
        } else if (input.descend) {
          actor.altitudeAboveGround = Math.max(0, actor.altitudeAboveGround - dt * 13);
        } else if (actor.altitudeAboveGround > 0 && actor.speedMs < 11) {
          actor.altitudeAboveGround = Math.max(0, actor.altitudeAboveGround - dt * 8.5);
        }

        actor.yaw -= input.steer * actor.spec.turnRate * (actor.altitudeAboveGround > 0.5 ? 1.15 : 0.7) * dt;
        const prevX = actor.position.x;
        const prevZ = actor.position.z;
        const nx = prevX + Math.sin(actor.yaw) * actor.speedMs * dt;
        const nz = prevZ + Math.cos(actor.yaw) * actor.speedMs * dt;

        if (actor.altitudeAboveGround < 3.5) {
          const res = resolveCircleObstacles(
            nx,
            nz,
            1.8,
            obstacles,
            BRAJ_WORLD_BOUNDS.playableHalfSize,
            { prevX, prevZ, season: waterSeason },
          );
          actor.position.x = res.x;
          actor.position.z = res.z;
        } else {
          actor.position.x = THREE.MathUtils.clamp(nx, -605, 605);
          actor.position.z = THREE.MathUtils.clamp(nz, -605, 605);
        }

        const groundY = Math.max(getWaterSurfaceY(waterSeason), groundHeightAt(actor.position.x, actor.position.z));
        actor.position.y = groundY + actor.altitudeAboveGround;
        actor.group.position.copy(actor.position);

        const nosePitch = input.ascend && canFly ? -0.18 : input.descend && actor.altitudeAboveGround > 0 ? 0.16 : 0;
        const bank = actor.altitudeAboveGround > 0.8 ? -input.steer * 0.28 : 0;
        actor.group.rotation.set(nosePitch, actor.yaw, bank);

        for (const s of actor.spinners) {
          s.rotation.z += dt * (8 + Math.abs(actor.speedMs) * 1.4);
        }
        activeDistMoved = Math.abs(actor.speedMs) * dt;
      } else if (actor.spec.category === 'water') {
        // Buoyant Wooden Ferry Boat: confined to navigable water channels
        const target = input.throttle * maxMs;
        actor.speedMs = THREE.MathUtils.lerp(actor.speedMs, target, Math.min(1, dt * 2.5));
        actor.yaw -= input.steer * actor.spec.turnRate * dt;

        const nx = actor.position.x + Math.sin(actor.yaw) * actor.speedMs * dt;
        const nz = actor.position.z + Math.cos(actor.yaw) * actor.speedMs * dt;
        const waterDepth = getWaterDepthAt(nx, nz, waterSeason);

        if (waterDepth > 0.22) {
          actor.position.x = THREE.MathUtils.clamp(nx, -595, 595);
          actor.position.z = THREE.MathUtils.clamp(nz, -595, 595);
        } else {
          actor.speedMs *= 0.2;
        }
        const waterY = getWaterSurfaceY(waterSeason);
        actor.position.y = waterY + 0.08 + Math.sin(elapsedSec * 2.6) * 0.05;
        actor.group.position.copy(actor.position);
        actor.group.rotation.set(
          -actor.speedMs * 0.015,
          actor.yaw,
          Math.sin(elapsedSec * 2.1) * 0.035 - input.steer * 0.08,
        );
        activeDistMoved = Math.abs(actor.speedMs) * dt;
      } else {
        // Land vehicles: Bicycle, Scooty, Scooter, Rickshaws, Hatchback, Sedan, SUV, Van
        const prevX = actor.position.x;
        const prevZ = actor.position.z;
        const hCurr = groundHeightAt(prevX, prevZ);
        const hAhead = groundHeightAt(
          prevX + Math.sin(actor.yaw) * 1.4,
          prevZ + Math.cos(actor.yaw) * 1.4,
        );
        const slope = Math.abs(hAhead - hCurr) / 1.4;
        const slopePenalty =
          slope > 0.18
            ? THREE.MathUtils.clamp(actor.spec.offroadGrip + 0.12 - slope * 0.45, 0.38, 1)
            : 1;

        const targetSpeed =
          input.throttle > 0
            ? input.throttle * maxMs * slopePenalty * energyLimbMult
            : input.throttle < 0
              ? input.throttle * maxMs * 0.45
              : 0;

        const accelRate = input.throttle !== 0 ? actor.spec.accel : 9;
        actor.speedMs = THREE.MathUtils.lerp(
          actor.speedMs,
          targetSpeed,
          Math.min(1, dt * (accelRate / 5.5)),
        );
        if (Math.abs(input.throttle) < 0.05 && Math.abs(actor.speedMs) < 0.15) {
          actor.speedMs = 0;
        }

        const steerWeight = Math.min(1, Math.abs(actor.speedMs) / 2.2 + 0.3);
        const steerSign = actor.speedMs < -0.5 ? -1 : 1;
        actor.yaw -= input.steer * actor.spec.turnRate * steerWeight * steerSign * dt;

        const nx = prevX + Math.sin(actor.yaw) * actor.speedMs * dt;
        const nz = prevZ + Math.cos(actor.yaw) * actor.speedMs * dt;
        const radius = actor.spec.category === 'two_wheeler' ? 0.85 : actor.spec.category === 'three_wheeler' ? 1.15 : 1.55;
        const resolved = resolveCircleObstacles(
          nx,
          nz,
          radius,
          obstacles,
          BRAJ_WORLD_BOUNDS.playableHalfSize,
          {
            prevX,
            prevZ,
            season: waterSeason,
          },
        );

        if (resolved.collided && Math.abs(actor.speedMs) > 6 && onCollisionImpact) {
          onCollisionImpact(Math.abs(actor.speedMs));
          actor.speedMs *= 0.35;
        }
        if (resolved.waterBlocked) {
          actor.speedMs *= 0.2;
        }

        actor.position.x = resolved.x;
        actor.position.z = resolved.z;
        actor.position.y = groundHeightAt(resolved.x, resolved.z);
        actor.group.position.copy(actor.position);

        const pitch = Math.atan2(
          groundHeightAt(resolved.x - Math.sin(actor.yaw) * 1.1, resolved.z - Math.cos(actor.yaw) * 1.1) -
            groundHeightAt(resolved.x + Math.sin(actor.yaw) * 1.1, resolved.z + Math.cos(actor.yaw) * 1.1),
          2.2,
        );
        const lean =
          actor.spec.category === 'two_wheeler'
            ? THREE.MathUtils.clamp(-input.steer * Math.min(1, Math.abs(actor.speedMs) / 10) * 0.24, -0.26, 0.26)
            : 0;
        actor.group.rotation.set(pitch, actor.yaw, lean);

        // Rotate wheels & pedals
        const wheelSpin = actor.speedMs * dt * 2.6;
        for (const w of actor.wheels) {
          w.rotation.x += wheelSpin;
        }
        for (const s of actor.spinners) {
          s.rotation.x += wheelSpin * 1.3;
        }
        activeDistMoved = Math.hypot(resolved.x - prevX, resolved.z - prevZ);
      }

      if (hasMotor && Math.abs(actor.speedMs) > 0.6) {
        actor.energyPct = Math.max(0, actor.energyPct - dt * 0.22);
      }

      actor.steerAngle = THREE.MathUtils.damp(actor.steerAngle, -input.steer * 0.35, 10, dt);
      if (actor.spec.id === 'desi_bicycle' || actor.spec.id === 'cycle_rickshaw') {
        const dirSign = actor.speedMs >= 0 ? 1 : -1;
        actor.pedalPhase += activeDistMoved * 4.2 * dirSign;
      }

      activeSpeedKmh = Math.round(Math.abs(actor.speedMs) * 3.6);
      activeAltitude = Math.max(0, Math.round(actor.altitudeAboveGround));
      activeEnergyPct = Math.round(actor.energyPct);
    }

    return {
      speedKmh: activeSpeedKmh,
      distanceMoved: activeDistMoved,
      altitude: activeAltitude,
      energyPct: activeEnergyPct,
    };
  }

  public dispose(): void {
    this.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material.dispose();
        }
      }
    });
  }
}

import * as THREE from 'three';
import type { GraphicsQuality, RegionId } from '../../config/gameConfig';
import { FUEL_AND_REST_POINTS, REGIONAL_BUILDINGS } from '../../config/brajRegionsData';
import type { BuildingCollider } from '../../config/worldData';
import type { AssetManager } from '../assets/AssetManager';
import type { DayNightSystem } from '../environment/dayNightSystem';
import {
  getRegionAt,
  GOKUL_AIRSTRIP,
  GOVARDHAN_HILL,
  groundHeightAt,
  KUSUM_SAROVAR_BASIN,
} from './brajTerrain';
import { createSignboardTexture } from './proceduralTextures';

export interface RegionChunk {
  id: RegionId;
  center: THREE.Vector2;
  highGroup: THREE.Group;
  landmarkProxyGroup: THREE.Group;
}

export interface BrajRegionsWorld {
  root: THREE.Group;
  updateStreaming: (playerX: number, playerZ: number, quality: GraphicsQuality) => void;
  updateWindsock: (elapsedSec: number) => void;
  dispose: () => void;
}

export function buildBrajRegionsWorld(
  assetManager: AssetManager,
  dayNight: DayNightSystem,
): BrajRegionsWorld {
  const root = new THREE.Group();
  const localDisposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    localDisposables.push(d);
    return d;
  };
  const getMat = <T extends THREE.Material>(k: string, f: () => T): T =>
    assetManager.getOrCreateMaterial(k, f);
  const getGeo = <T extends THREE.BufferGeometry>(k: string, f: () => T): T =>
    assetManager.getOrCreateGeometry(k, f);

  const chunks: Record<RegionId, RegionChunk> = {
    mathura: {
      id: 'mathura',
      center: new THREE.Vector2(0, 0),
      highGroup: new THREE.Group(),
      landmarkProxyGroup: new THREE.Group(),
    },
    vrindavan: {
      id: 'vrindavan',
      center: new THREE.Vector2(-35, -280),
      highGroup: new THREE.Group(),
      landmarkProxyGroup: new THREE.Group(),
    },
    gokul: {
      id: 'gokul',
      center: new THREE.Vector2(290, 20),
      highGroup: new THREE.Group(),
      landmarkProxyGroup: new THREE.Group(),
    },
    govardhan: {
      id: 'govardhan',
      center: new THREE.Vector2(-355, -20),
      highGroup: new THREE.Group(),
      landmarkProxyGroup: new THREE.Group(),
    },
  };

  Object.values(chunks).forEach((ch) => {
    root.add(ch.highGroup);
    root.add(ch.landmarkProxyGroup);
  });

  // Shared materials for regional architecture
  const marbleMat = getMat(
    'vrindavan_marble_mat',
    () => new THREE.MeshStandardMaterial({ color: 0xfbf6ec, roughness: 0.28, metalness: 0.08 }),
  );
  const goldTrimMat = getMat(
    'braj_gold_trim',
    () => new THREE.MeshStandardMaterial({ color: 0xe6b645, roughness: 0.22, metalness: 0.88 }),
  );
  const pinkSandstoneMat = getMat(
    'vrindavan_pink_stone',
    () => new THREE.MeshStandardMaterial({ color: 0xd98f70, roughness: 0.72, metalness: 0.05 }),
  );
  const redCrossMat = getMat(
    'hospital_cross_mat',
    () => new THREE.MeshStandardMaterial({ color: 0xd92d20, roughness: 0.4 }),
  );
  const glassShowroomMat = getMat(
    'showroom_glass_mat',
    () =>
      new THREE.MeshPhysicalMaterial({
        color: 0x89c4d9,
        roughness: 0.12,
        metalness: 0.35,
        transparent: true,
        opacity: 0.72,
      }),
  );
  const roofDarkMat = getMat(
    'regional_roof_dark',
    () => new THREE.MeshStandardMaterial({ color: 0x453a32, roughness: 0.8 }),
  );
  const windowWarmMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff0c2,
      emissive: 0xffb347,
      emissiveIntensity: 0.25,
      roughness: 0.3,
    }),
  );

  // Build each regional building into its matching region chunk
  const buildRegionalStructure = (b: BuildingCollider) => {
    const region = getRegionAt(b.x, b.z);
    const chunk = chunks[region];
    const g = new THREE.Group();
    const gy = groundHeightAt(b.x, b.z);

    // Base plinth
    const plinth = new THREE.Mesh(
      track(new THREE.BoxGeometry(b.width + 0.9, 0.45, b.depth + 0.9)),
      pinkSandstoneMat,
    );
    plinth.position.y = 0.225;
    plinth.receiveShadow = true;
    g.add(plinth);

    if (b.kind === 'marble_temple') {
      // Prem Mandir inspired luminous white marble multi-tier pavilion
      const lowerBody = new THREE.Mesh(
        track(new THREE.BoxGeometry(b.width, 7.2, b.depth)),
        marbleMat,
      );
      lowerBody.position.y = 3.9;
      lowerBody.castShadow = true;
      lowerBody.receiveShadow = true;

      const upperBody = new THREE.Mesh(
        track(new THREE.BoxGeometry(b.width * 0.72, 5.4, b.depth * 0.72)),
        marbleMat,
      );
      upperBody.position.y = 10.2;
      upperBody.castShadow = true;

      const mainDome = new THREE.Mesh(
        track(new THREE.ConeGeometry(4.2, 10.5, 12)),
        marbleMat,
      );
      mainDome.position.y = 18.0;
      const kalash = new THREE.Mesh(track(new THREE.SphereGeometry(0.9, 10, 8)), goldTrimMat);
      kalash.position.y = 23.5;

      // 4 corner ornamental chhatri spires
      for (const sx of [-b.width * 0.36, b.width * 0.36]) {
        for (const sz of [-b.depth * 0.36, b.depth * 0.36]) {
          const spire = new THREE.Mesh(track(new THREE.ConeGeometry(1.4, 4.4, 8)), marbleMat);
          spire.position.set(sx, 10.0, sz);
          const finial = new THREE.Mesh(track(new THREE.SphereGeometry(0.32, 6, 6)), goldTrimMat);
          finial.position.set(sx, 12.4, sz);
          g.add(spire, finial);
        }
      }
      const glowTrim = new THREE.Mesh(
        track(new THREE.BoxGeometry(b.width + 0.15, 0.35, b.depth + 0.15)),
        windowWarmMat,
      );
      glowTrim.position.y = 7.45;
      g.add(lowerBody, upperBody, mainDome, kalash, glowTrim);

      // Far proxy silhouette so Prem Mandir shines on the Vrindavan horizon
      const proxy = new THREE.Mesh(
        track(new THREE.ConeGeometry(6.5, 22, 8)),
        marbleMat,
      );
      proxy.position.set(b.x, gy + 11, b.z);
      chunk.landmarkProxyGroup.add(proxy);
    } else if (b.kind === 'temple') {
      const bodyH = Math.min(b.height * 0.45, 7.2);
      const body = new THREE.Mesh(
        track(new THREE.BoxGeometry(b.width, bodyH, b.depth)),
        new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.72 }),
      );
      body.position.y = bodyH * 0.5 + 0.45;
      body.castShadow = true;
      body.receiveShadow = true;

      const shikhara = new THREE.Mesh(
        track(new THREE.ConeGeometry(Math.min(b.width, b.depth) * 0.36, b.height - bodyH, 8)),
        pinkSandstoneMat,
      );
      shikhara.position.y = bodyH + (b.height - bodyH) * 0.5;
      shikhara.castShadow = true;

      const kalash = new THREE.Mesh(track(new THREE.SphereGeometry(0.65, 8, 6)), goldTrimMat);
      kalash.position.y = b.height + 0.45;

      const arch = new THREE.Mesh(
        track(new THREE.BoxGeometry(3.2, 3.6, 0.6)),
        goldTrimMat,
      );
      arch.position.set(0, 2.2, b.depth * 0.5 + 0.15);
      g.add(body, shikhara, kalash, arch);

      const proxy = new THREE.Mesh(
        track(new THREE.ConeGeometry(4.5, b.height, 6)),
        pinkSandstoneMat,
      );
      proxy.position.set(b.x, gy + b.height * 0.5, b.z);
      chunk.landmarkProxyGroup.add(proxy);
    } else if (b.kind === 'showroom') {
      const frame = new THREE.Mesh(
        track(new THREE.BoxGeometry(b.width, b.height, b.depth)),
        track(new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.45, metalness: 0.4 })),
      );
      frame.position.y = b.height * 0.5 + 0.45;
      frame.castShadow = true;
      const glassFront = new THREE.Mesh(
        track(new THREE.BoxGeometry(b.width * 0.88, b.height * 0.72, 0.3)),
        glassShowroomMat,
      );
      glassFront.position.set(0, b.height * 0.46, b.depth * 0.5 - 0.1);
      const roofFascia = new THREE.Mesh(
        track(new THREE.BoxGeometry(b.width + 1.2, 0.65, b.depth + 1.2)),
        goldTrimMat,
      );
      roofFascia.position.y = b.height + 0.55;
      g.add(frame, glassFront, roofFascia);
    } else if (b.kind === 'station' || b.kind === 'bus_station') {
      const wallMat = track(new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.76 }));
      const hall = new THREE.Mesh(
        track(new THREE.BoxGeometry(b.width, b.height * 0.68, b.depth)),
        wallMat,
      );
      hall.position.y = b.height * 0.34 + 0.45;
      hall.castShadow = true;
      const canopy = new THREE.Mesh(
        track(new THREE.BoxGeometry(b.width + 3.2, 0.45, b.depth + 4.5)),
        roofDarkMat,
      );
      canopy.position.y = b.height * 0.72;
      const clockTower = new THREE.Mesh(
        track(new THREE.BoxGeometry(4.2, b.height, 4.2)),
        wallMat,
      );
      clockTower.position.set(0, b.height * 0.5 + 0.45, 0);
      const dome = new THREE.Mesh(track(new THREE.SphereGeometry(2.1, 10, 8)), goldTrimMat);
      dome.position.set(0, b.height + 0.6, 0);
      g.add(hall, canopy, clockTower, dome);
    } else if (b.kind === 'hospital') {
      const wall = new THREE.Mesh(
        track(new THREE.BoxGeometry(b.width, b.height, b.depth)),
        track(new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.6 })),
      );
      wall.position.y = b.height * 0.5 + 0.45;
      wall.castShadow = true;
      const crossV = new THREE.Mesh(track(new THREE.BoxGeometry(0.9, 3.0, 0.35)), redCrossMat);
      crossV.position.set(0, b.height * 0.65, b.depth * 0.5 + 0.12);
      const crossH = new THREE.Mesh(track(new THREE.BoxGeometry(3.0, 0.9, 0.35)), redCrossMat);
      crossH.position.set(0, b.height * 0.65, b.depth * 0.5 + 0.12);
      g.add(wall, crossV, crossH);
    } else if (b.kind === 'hangar') {
      const wallMat = track(new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.45, metalness: 0.55 }));
      const shell = new THREE.Mesh(
        track(new THREE.CylinderGeometry(b.depth * 0.5, b.depth * 0.5, b.width, 14, 1, false, 0, Math.PI)),
        wallMat,
      );
      shell.rotation.z = Math.PI / 2;
      shell.position.y = 0.45;
      shell.scale.set(1, 1.35, 1);
      shell.castShadow = true;
      const tower = new THREE.Mesh(track(new THREE.BoxGeometry(3.5, 10.5, 3.5)), wallMat);
      tower.position.set(b.width * 0.45, 5.2, -b.depth * 0.3);
      const beacon = new THREE.Mesh(track(new THREE.SphereGeometry(0.5, 8, 6)), windowWarmMat);
      beacon.position.set(b.width * 0.45, 10.8, -b.depth * 0.3);
      g.add(shell, tower, beacon);
    } else {
      // Houses, Ashrams, Flower Markets, Schools, Dhabas, Petrol Stations, Farm Sheds
      const body = new THREE.Mesh(
        track(new THREE.BoxGeometry(b.width, b.height, b.depth)),
        track(new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.78 })),
      );
      body.position.y = b.height * 0.5 + 0.45;
      body.castShadow = true;
      body.receiveShadow = true;

      const cornice = new THREE.Mesh(
        track(new THREE.BoxGeometry(b.width + 0.7, 0.36, b.depth + 0.7)),
        track(new THREE.MeshStandardMaterial({ color: b.accentColor, roughness: 0.58 })),
      );
      cornice.position.y = b.height + 0.55;

      const awning = new THREE.Mesh(
        track(new THREE.BoxGeometry(b.width * 0.75, 0.16, 1.6)),
        track(new THREE.MeshStandardMaterial({ color: b.accentColor, roughness: 0.7 })),
      );
      awning.position.set(0, 3.0, b.depth * 0.5 + 0.75);
      awning.rotation.x = 0.25;

      const winBand = new THREE.Mesh(
        track(new THREE.BoxGeometry(b.width * 0.6, 0.9, b.depth + 0.12)),
        windowWarmMat,
      );
      winBand.position.y = Math.min(b.height * 0.6, 4.2);

      g.add(body, cornice, awning, winBand);
    }

    if (b.signText) {
      const signTex = track(
        createSignboardTexture(b.signText, b.accentColor, '#fff8e8', '#ffffff'),
      );
      const sign = new THREE.Mesh(
        track(new THREE.BoxGeometry(Math.min(b.width * 0.72, 7.2), 1.15, 0.18)),
        track(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.42 })),
      );
      sign.position.set(0, Math.min(b.height + 0.1, 5.1), b.depth * 0.5 + 0.26);
      g.add(sign);
    }

    g.position.set(b.x, gy, b.z);
    if (b.facing) g.rotation.y = b.facing;
    chunk.highGroup.add(g);
  };

  for (const b of REGIONAL_BUILDINGS) {
    buildRegionalStructure(b);
  }

  // 2. Special Regional Infrastructure: Railway Tracks, Govardhan Rocks, Gokul Airstrip & Cows, Helipad, Road Signs
  // Mathura Junction Rail Lines
  const railMat = getMat('rail_steel_mat', () => new THREE.MeshStandardMaterial({ color: 0x5c646d, metalness: 0.8, roughness: 0.3 }));
  const trackGroup = new THREE.Group();
  for (const rz of [136, 141]) {
    for (const offset of [-0.7, 0.7]) {
      const rail = new THREE.Mesh(track(new THREE.BoxGeometry(220, 0.14, 0.12)), railMat);
      rail.position.set(-120, 0.15, rz + offset);
      trackGroup.add(rail);
    }
  }
  chunks.mathura.highGroup.add(trackGroup);

  // Govardhan Giriraj Rocky Ridge Outcrops & Parikrama Stone Markers (LOD + Instanced Rocks!)
  const rockGeo = getGeo('govardhan_rock', () => new THREE.DodecahedronGeometry(2.6, 1));
  const rockMat = getMat(
    'govardhan_rock_mat',
    () => new THREE.MeshStandardMaterial({ color: 0x8b6c52, roughness: 0.92, metalness: 0.04 }),
  );
  const rockCount = 96;
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < rockCount; i++) {
    const angle = (i / rockCount) * Math.PI * 2 * 3.1;
    const rad = 18 + (i % 8) * 11.5;
    const rx = GOVARDHAN_HILL.centerX + Math.cos(angle) * rad * 0.9;
    const rz = GOVARDHAN_HILL.centerZ + Math.sin(angle) * rad * 1.02;
    const ry = groundHeightAt(rx, rz);
    dummy.position.set(rx, ry + 0.6, rz);
    const sc = 0.75 + (i % 5) * 0.35;
    dummy.scale.set(sc * 1.35, sc * 0.85, sc * 1.15);
    dummy.rotation.set((i % 3) * 0.3, angle, (i % 4) * 0.25);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
  }
  rockInst.instanceMatrix.needsUpdate = true;
  rockInst.computeBoundingSphere();
  chunks.govardhan.highGroup.add(rockInst);

  // Kusum Sarovar Sandstone Embankment Terrace Rim
  const rimMat = getMat('kusum_rim', () => new THREE.MeshStandardMaterial({ color: 0xc98a5e, roughness: 0.74 }));
  for (const [rx, rz, rw, rd] of [
    [KUSUM_SAROVAR_BASIN.centerX, KUSUM_SAROVAR_BASIN.centerZ - 23, 48, 3.2],
    [KUSUM_SAROVAR_BASIN.centerX, KUSUM_SAROVAR_BASIN.centerZ + 23, 48, 3.2],
    [KUSUM_SAROVAR_BASIN.centerX - 23, KUSUM_SAROVAR_BASIN.centerZ, 3.2, 48],
    [KUSUM_SAROVAR_BASIN.centerX + 23, KUSUM_SAROVAR_BASIN.centerZ, 3.2, 48],
  ]) {
    const wall = new THREE.Mesh(track(new THREE.BoxGeometry(rw, 1.4, rd)), rimMat);
    wall.position.set(rx, 0.2, rz);
    wall.receiveShadow = true;
    chunks.govardhan.highGroup.add(wall);
  }

  // Govardhan West Helipad (-240, 165)
  const makeHelipad = (hx: number, hz: number, targetChunk: RegionChunk) => {
    const gy = groundHeightAt(hx, hz);
    const pad = new THREE.Mesh(
      track(new THREE.CylinderGeometry(11, 11.6, 0.28, 24)),
      track(new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.84 })),
    );
    pad.position.set(hx, gy + 0.14, hz);
    pad.receiveShadow = true;
    const ring = new THREE.Mesh(
      track(new THREE.RingGeometry(8.5, 9.5, 24)),
      goldTrimMat,
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(hx, gy + 0.3, hz);
    const hLeft = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 0.08, 6.2)), goldTrimMat);
    hLeft.position.set(hx - 2.2, gy + 0.3, hz);
    const hRight = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 0.08, 6.2)), goldTrimMat);
    hRight.position.set(hx + 2.2, gy + 0.3, hz);
    const hMid = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 0.08, 1.1)), goldTrimMat);
    hMid.position.set(hx, gy + 0.3, hz);
    targetChunk.highGroup.add(pad, ring, hLeft, hRight, hMid);
  };
  makeHelipad(-240, 165, chunks.govardhan);
  makeHelipad(365, 198, chunks.gokul);

  // Gokul Airstrip Runway (430, 165) + Windsock
  const airstripY = groundHeightAt(GOKUL_AIRSTRIP.centerX, GOKUL_AIRSTRIP.centerZ);
  const runway = new THREE.Mesh(
    track(new THREE.BoxGeometry(GOKUL_AIRSTRIP.halfLenX * 2, 0.24, GOKUL_AIRSTRIP.halfWidthZ * 2)),
    track(new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.86 })),
  );
  runway.position.set(GOKUL_AIRSTRIP.centerX, airstripY + 0.12, GOKUL_AIRSTRIP.centerZ);
  runway.receiveShadow = true;
  chunks.gokul.highGroup.add(runway);

  const stripeMat = getMat('runway_stripe_mat', () => new THREE.MeshStandardMaterial({ color: 0xf4f0e4, roughness: 0.6 }));
  for (let sx = -76; sx <= 76; sx += 16) {
    const dash = new THREE.Mesh(track(new THREE.BoxGeometry(7.5, 0.05, 0.75)), stripeMat);
    dash.position.set(GOKUL_AIRSTRIP.centerX + sx, airstripY + 0.26, GOKUL_AIRSTRIP.centerZ);
    chunks.gokul.highGroup.add(dash);
  }
  const windsockPivot = new THREE.Group();
  const wsPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.1, 5.2, 8)), railMat);
  wsPole.position.y = 2.6;
  const wsCone = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.38, 1.8, 10)),
    track(new THREE.MeshStandardMaterial({ color: 0xf26422, roughness: 0.6 })),
  );
  wsCone.rotation.z = Math.PI / 2;
  wsCone.position.set(0.95, 5.0, 0);
  windsockPivot.add(wsPole, wsCone);
  windsockPivot.position.set(GOKUL_AIRSTRIP.centerX - 65, airstripY, GOKUL_AIRSTRIP.centerZ - 22);
  chunks.gokul.highGroup.add(windsockPivot);

  // Gokul Grazing Cows near Dairy Farm & Pasture
  const cowBodyMat = getMat('cow_white_mat', () => new THREE.MeshStandardMaterial({ color: 0xf5efe4, roughness: 0.82 }));
  const cowSpotMat = getMat('cow_spot_mat', () => new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.85 }));
  const cowCoords: Array<[number, number, number]> = [
    [222, 86, 0.4],
    [216, 92, -0.8],
    [244, 72, 1.2],
    [98, 14, 0.3], // Preserves Lost Cow near Yamuna East bank!
  ];
  for (const [cx, cz, cyaw] of cowCoords) {
    const cow = new THREE.Group();
    const torso = new THREE.Mesh(track(new THREE.BoxGeometry(0.75, 0.68, 1.35)), cowBodyMat);
    torso.position.y = 0.78;
    const head = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.42, 0.52)), cowSpotMat);
    head.position.set(0, 0.92, -0.82);
    for (const lx of [-0.25, 0.25]) {
      for (const lz of [-0.45, 0.45]) {
        const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.07, 0.56, 6)), cowBodyMat);
        leg.position.set(lx, 0.28, lz);
        cow.add(leg);
      }
    }
    cow.add(torso, head);
    cow.position.set(cx, groundHeightAt(cx, cz), cz);
    cow.rotation.y = cyaw;
    chunks[getRegionAt(cx, cz)].highGroup.add(cow);
  }

  // Regional Highway Direction Signboards & Fuel/Rest Pumps
  const signCoords: Array<{ x: number; z: number; rot: number; text: string; region: RegionId }> = [
    { x: -20, z: -68, rot: 0, text: '↑ VRINDAVAN 3 KM  |  ← GOVARDHAN 5 KM  |  GOKUL 4 KM →', region: 'mathura' },
    { x: 96, z: -50, rot: -Math.PI / 2, text: 'YAMUNA BRIDGE  →  GOKUL & AIRFIELD', region: 'mathura' },
    { x: -6, z: -175, rot: 0, text: 'WELCOME TO VRINDAVAN · BANKE BIHARI & PREM MANDIR', region: 'vrindavan' },
    { x: -208, z: -50, rot: Math.PI / 2, text: 'GOVARDHAN PARIKRAMA MARG · KUSUM SAROVAR', region: 'govardhan' },
    { x: 186, z: -50, rot: -Math.PI / 2, text: 'WELCOME TO GOKUL · DAIRY CO-OP & RAMAN RETI', region: 'gokul' },
  ];
  for (const sc of signCoords) {
    const sg = new THREE.Group();
    const tex = track(createSignboardTexture(sc.text, '#1c5a37', '#ffffff', '#e3a849'));
    const board = new THREE.Mesh(
      track(new THREE.BoxGeometry(5.6, 1.3, 0.16)),
      track(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 })),
    );
    board.position.y = 3.2;
    const p1 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.09, 3.6, 8)), railMat);
    p1.position.set(-2.1, 1.8, 0);
    const p2 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.09, 3.6, 8)), railMat);
    p2.position.set(2.1, 1.8, 0);
    sg.add(board, p1, p2);
    sg.position.set(sc.x, groundHeightAt(sc.x, sc.z), sc.z);
    sg.rotation.y = sc.rot;
    chunks[sc.region].highGroup.add(sg);
  }

  for (const pt of FUEL_AND_REST_POINTS) {
    if (pt.kind !== 'fuel') continue;
    const canopy = new THREE.Mesh(
      track(new THREE.BoxGeometry(7.2, 0.38, 4.5)),
      track(new THREE.MeshStandardMaterial({ color: 0x1f5ea8, roughness: 0.45 })),
    );
    const gy = groundHeightAt(pt.x, pt.z);
    canopy.position.set(pt.x, gy + 3.8, pt.z);
    chunks[pt.region].highGroup.add(canopy);
  }

  // 3. Instanced Regional Kadamba / Neem Trees with LOD-style streaming per chunk
  const trunkGeo = getGeo('braj_tree_trunk', () => new THREE.CylinderGeometry(0.24, 0.36, 3.4, 7));
  const crownGeo = getGeo('braj_tree_crown', () => new THREE.DodecahedronGeometry(2.1, 1));
  const trunkMat = getMat('braj_trunk_mat', () => new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.92 }));
  const crownMat = getMat('braj_crown_mat', () => new THREE.MeshStandardMaterial({ color: 0x457534, roughness: 0.86 }));

  const treeCoords: Array<[number, number]> = [];
  for (let i = 0; i < 140; i++) {
    const angle = i * 2.39996;
    const r = 165 + (i * 3.1);
    const tx = Math.cos(angle) * r;
    const tz = Math.sin(angle) * r;
    if (Math.abs(tx - GOKUL_AIRSTRIP.centerX) < 105 && Math.abs(tz - GOKUL_AIRSTRIP.centerZ) < 35) continue;
    if (Math.abs(tx - 134) < 34) continue; // Keep out of river channel
    treeCoords.push([tx, tz]);
  }
  const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const crownsInst = new THREE.InstancedMesh(crownGeo, crownMat, treeCoords.length);
  const tintColor = new THREE.Color();
  treeCoords.forEach(([tx, tz], idx) => {
    const gy = groundHeightAt(tx, tz);
    const sc = 0.85 + (idx % 4) * 0.16;
    dummy.position.set(tx, gy + 1.65 * sc, tz);
    dummy.rotation.set(0, idx * 0.9, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunksInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx, gy + 3.9 * sc, tz);
    dummy.scale.set(sc * 1.1, sc * 0.9, sc * 1.1);
    dummy.updateMatrix();
    crownsInst.setMatrixAt(idx, dummy.matrix);

    tintColor.setHSL(0.28 + (idx % 5) * 0.015, 0.44, 0.34 + (idx % 3) * 0.04);
    crownsInst.setColorAt(idx, tintColor);
  });
  trunksInst.instanceMatrix.needsUpdate = true;
  crownsInst.instanceMatrix.needsUpdate = true;
  if (crownsInst.instanceColor) crownsInst.instanceColor.needsUpdate = true;
  trunksInst.computeBoundingSphere();
  crownsInst.computeBoundingSphere();
  root.add(trunksInst, crownsInst);

  // World Streaming: load nearby region(s) at high detail and show landmark proxies at long range
  const updateStreaming = (playerX: number, playerZ: number, quality: GraphicsQuality) => {
    const highRadius = quality === 'high' ? 420 : quality === 'medium' ? 320 : 240;
    const activeRegion = getRegionAt(playerX, playerZ);
    for (const chunk of Object.values(chunks)) {
      const dist = Math.hypot(playerX - chunk.center.x, playerZ - chunk.center.y);
      const isNearby = chunk.id === activeRegion || dist <= highRadius;
      chunk.highGroup.visible = isNearby;
      chunk.landmarkProxyGroup.visible = !isNearby;
    }
  };

  return {
    root,
    updateStreaming,
    updateWindsock: (elapsedSec) => {
      wsCone.rotation.y = Math.sin(elapsedSec * 2.2) * 0.14;
    },
    dispose: () => {
      localDisposables.forEach((d) => d.dispose());
    },
  };
}

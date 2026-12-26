import * as THREE from 'three';
import type { GraphicsQuality, SeasonalWaterLevel } from '../../config/gameConfig';
import {
  CORE_BUILDINGS,
  CRATE_PICKUP_POS,
  PETROL_CLUE_POS,
  ROADS,
  WORLD_BOUNDS,
} from '../../config/worldData';
import type { AssetManager } from '../assets/AssetManager';
import type { DayNightSystem } from '../environment/dayNightSystem';
import { groundHeightAt } from '../physics/collisionMath';
import { buildBrajRegionsWorld } from './brajRegionBuilders';
import { terrainHeightOnly } from './brajTerrain';
import { createSignboardTexture, type ProceduralTextureSet } from './proceduralTextures';
import { buildYamunaRiverSystem } from './yamunaRiverSystem';

export interface BuiltWorld {
  root: THREE.Group;
  cameraOccluders: THREE.Object3D[];
  templeFlag: THREE.Mesh;
  questBeacon: THREE.Group;
  crateProp: THREE.Group;
  updateWorldSystems: (
    elapsedSec: number,
    playerX: number,
    playerZ: number,
    isNight: boolean,
    season: SeasonalWaterLevel,
    quality: GraphicsQuality,
  ) => void;
  dispose: () => void;
}

export function buildIndianTownWorld(
  textures: ProceduralTextureSet,
  dayNight: DayNightSystem,
  assetManager: AssetManager,
): BuiltWorld {
  const root = new THREE.Group();
  const cameraOccluders: THREE.Object3D[] = [];
  const localDisposables: Array<{ dispose: () => void }> = [];

  const trackLocal = <T extends { dispose: () => void }>(item: T): T => {
    localDisposables.push(item);
    return item;
  };

  // Helper wrappers using AssetManager geometry/material deduplication
  const getMat = <T extends THREE.Material>(key: string, factory: () => T): T =>
    assetManager.getOrCreateMaterial(key, factory);
  const getGeo = <T extends THREE.BufferGeometry>(key: string, factory: () => T): T =>
    assetManager.getOrCreateGeometry(key, factory);

  // 1. Extended 4-Region Braj Terrain Mesh (1440x1440m) with Govardhan Hill, Yamuna Channel & Biome Shading
  const terrainSize = WORLD_BOUNDS.terrainHalfSize * 2;
  const terrainGeo = getGeo('terrain_plane', () => {
    const g = new THREE.PlaneGeometry(terrainSize, terrainSize, 140, 140);
    g.rotateX(-Math.PI / 2);
    const posAttr = g.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(posAttr.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const vy = terrainHeightOnly(vx, vz);
      posAttr.setY(i, vy);
      if (vy > 3.2) {
        // Govardhan rocky hillside
        const t = Math.min(1, (vy - 3.2) / 16);
        c.setHex(0xb89c72).lerp(new THREE.Color(0x8a6d52), t);
      } else if (vy < -0.1) {
        // Sandy riverbanks & Kusum Sarovar stone bed
        c.setHex(0xc9b489);
      } else {
        c.setHex(0xffffff);
      }
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  });
  const terrainMat = getMat(
    'terrain_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        map: textures.terrainMap,
        bumpMap: textures.terrainBump,
        bumpScale: 0.08,
        roughness: 0.94,
        metalness: 0.0,
      }),
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);

  // Continuous Meandering Yamuna River, Kusum Sarovar Water & 3 Bridges
  const yamunaSystem = buildYamunaRiverSystem(assetManager, dayNight, WORLD_BOUNDS.terrainHalfSize);
  root.add(yamunaSystem.root);

  // 2. Realistic Asphalt Roads + Roughness Wear Tracks (conforming cleanly to terrain elevation)
  const townRoadMat = getMat(
    'town_road_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.asphaltMap,
        roughnessMap: textures.asphaltRoughness,
        roughness: 0.9,
        metalness: 0.03,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
  );
  const highwayMat = getMat(
    'highway_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.highwayMap,
        roughnessMap: textures.asphaltRoughness,
        roughness: 0.86,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
  );

  for (const road of ROADS) {
    // 3D bridges over Yamuna are built cleanly by yamunaRiverSystem.ts
    if (road.id === 'yamuna_nh19_bridge_road' || road.id === 'south_bridge_road') {
      continue;
    }
    const rot = road.rotationY ?? 0;
    const yLift = road.isHighway ? 0.045 : 0.032;
    const geo = getGeo(`road_${road.id}`, () => {
      const segsL = Math.max(1, Math.round(road.length / 10));
      const g = new THREE.PlaneGeometry(road.width, road.length, 2, segsL);
      g.rotateX(-Math.PI / 2);
      const posAttr = g.attributes.position as THREE.BufferAttribute;
      const cosR = Math.cos(rot);
      const sinR = Math.sin(rot);
      for (let i = 0; i < posAttr.count; i++) {
        const lx = posAttr.getX(i);
        const lz = posAttr.getZ(i);
        const wx = road.x + lx * cosR + lz * sinR;
        const wz = road.z - lx * sinR + lz * cosR;
        posAttr.setY(i, groundHeightAt(wx, wz) + yLift);
      }
      g.computeVertexNormals();
      return g;
    });
    const mat = road.isHighway ? highwayMat : townRoadMat;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(road.x, 0, road.z);
    if (rot) mesh.rotation.y = rot;
    mesh.receiveShadow = true;
    root.add(mesh);
  }

  // Clean paved junction aprons at major crossroads
  const junctionMat = getMat(
    'junction_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0x32353a,
        roughness: 0.88,
        metalness: 0.02,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      }),
  );
  const junctions: Array<[number, number, number, number, number]> = [
    [-12, 0, 9.2, 8.8, 0.028],
    [36, 0, 9.2, 8.8, 0.028],
    [-12, -58, 9.5, 12.2, 0.038],
    [36, -58, 9.5, 12.2, 0.038],
    [-12, 42, 9.2, 8.2, 0.028],
    [18, 42, 7.6, 8.2, 0.028],
  ];
  for (const [jx, jz, jw, jd, jy] of junctions) {
    const jGeo = getGeo(`junc_${jw}_${jd}`, () => {
      const g = new THREE.PlaneGeometry(jw, jd, 1, 1);
      g.rotateX(-Math.PI / 2);
      return g;
    });
    const jMesh = new THREE.Mesh(jGeo, junctionMat);
    jMesh.position.set(jx, jy, jz);
    jMesh.receiveShadow = true;
    root.add(jMesh);
  }

  // Raised Interlocking Sidewalks (Patari) & Stone Curbs
  const sidewalkMat = getMat(
    'sidewalk_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.sidewalkMap,
        bumpMap: textures.sidewalkBump,
        bumpScale: 0.03,
        roughness: 0.88,
        metalness: 0.02,
      }),
  );
  const curbMat = getMat(
    'curb_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0x8e8373,
        roughness: 0.9,
      }),
  );
  const sidewalkSegments: Array<[number, number, number, number]> = [
    [-17.2, -26, 2.0, 42], // Central spine West north-half
    [-17.2, 18, 2.0, 26], // Central spine West south-half
    [-6.8, -10, 2.0, 12], // Near Mandir West
    [-6.8, 16, 2.0, 24], // Near Chai Tapri
    [41.2, -20, 2.0, 32], // Market Ave East north
    [30.8, -18, 2.0, 24], // Market Ave West north
    [41.2, 18, 2.0, 26], // Market Ave East south
    [10, 4.9, 36, 1.8], // Bazaar Cross South walk
    [10, -4.9, 36, 1.8], // Bazaar Cross North walk
  ];
  for (const [sx, sz, sw, sd] of sidewalkSegments) {
    const swGeo = getGeo(`sw_${sw}_${sd}`, () => new THREE.BoxGeometry(sw, 0.14, sd));
    const swMesh = new THREE.Mesh(swGeo, sidewalkMat);
    swMesh.position.set(sx, 0.07, sz);
    swMesh.receiveShadow = true;
    root.add(swMesh);

    const curbGeo = getGeo(`curb_${sw}_${sd}`, () => new THREE.BoxGeometry(sw + 0.08, 0.05, sd + 0.08));
    const curb = new THREE.Mesh(curbGeo, curbMat);
    curb.position.set(sx, 0.135, sz);
    curb.receiveShadow = true;
    root.add(curb);
  }

  // Zebra Crosswalks (Instanced stripes at major junctions)
  const zebraGeo = getGeo('zebra_stripe', () => {
    const g = new THREE.PlaneGeometry(0.45, 2.2, 1, 1);
    g.rotateX(-Math.PI / 2);
    return g;
  });
  const zebraMat = getMat(
    'zebra_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xeae4d3,
        roughness: 0.78,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
  );
  const zebraSpots: Array<[number, number, number]> = [
    [-12, -5.2, 0],
    [-12, 5.2, 0],
    [-17.2, 0, Math.PI / 2],
    [-6.8, 0, Math.PI / 2],
    [36, -5.2, 0],
    [36, 5.2, 0],
    [30.8, 0, Math.PI / 2],
    [41.2, 0, Math.PI / 2],
  ];
  const zebraInst = new THREE.InstancedMesh(zebraGeo, zebraMat, zebraSpots.length * 6);
  const zDummy = new THREE.Object3D();
  let zIdx = 0;
  for (const [zx, zz, rot] of zebraSpots) {
    for (let s = -2.5; s <= 2.5; s += 1.0) {
      const ox = rot === 0 ? s : 0;
      const oz = rot === 0 ? 0 : s;
      zDummy.position.set(zx + ox, 0.042, zz + oz);
      zDummy.rotation.set(0, rot, 0);
      zDummy.updateMatrix();
      zebraInst.setMatrixAt(zIdx++, zDummy.matrix);
    }
  }
  zebraInst.instanceMatrix.needsUpdate = true;
  zebraInst.computeBoundingSphere();
  root.add(zebraInst);

  // NH-19 Green Highway Milestone Sign
  const milestoneGroup = new THREE.Group();
  const msPoleMat = getMat(
    'pole_steel_mat',
    () => new THREE.MeshStandardMaterial({ color: 0x5c646c, roughness: 0.38, metalness: 0.75 }),
  );
  const msBoardTex = trackLocal(
    createSignboardTexture('NH-19  MATHURA 4 KM  |  AGRA 48 KM', '#1d5e3a', '#ffffff', '#e6e6e6'),
  );
  const msBoardMat = trackLocal(new THREE.MeshStandardMaterial({ map: msBoardTex, roughness: 0.45 }));
  const msPoleGeo = getGeo('ms_pole', () => new THREE.CylinderGeometry(0.08, 0.09, 3.6, 8));
  const msPole1 = new THREE.Mesh(msPoleGeo, msPoleMat);
  msPole1.position.set(-1.6, 1.8, 0);
  const msPole2 = new THREE.Mesh(msPoleGeo, msPoleMat);
  msPole2.position.set(1.6, 1.8, 0);
  const msBoard = new THREE.Mesh(
    getGeo('ms_board', () => new THREE.BoxGeometry(4.3, 1.25, 0.14)),
    msBoardMat,
  );
  msBoard.position.set(0, 3.2, 0);
  milestoneGroup.add(msPole1, msPole2, msBoard);
  milestoneGroup.position.set(12, 0, -51.5);
  root.add(milestoneGroup);

  // 3. Shared Architectural PBR Materials (cached & reused via AssetManager)
  const sandstoneMat = getMat(
    'sandstone_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.sandstoneMap,
        bumpMap: textures.sandstoneBump,
        bumpScale: 0.08,
        roughness: 0.78,
        metalness: 0.04,
      }),
  );
  const templeCarvingMat = getMat(
    'temple_carving_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.templeCarvingMap,
        bumpMap: textures.sandstoneBump,
        bumpScale: 0.045,
        roughness: 0.72,
        metalness: 0.06,
      }),
  );
  const terracottaTileMat = getMat(
    'terracotta_tile_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.terracottaTileMap,
        bumpMap: textures.terracottaTileBump,
        bumpScale: 0.055,
        roughness: 0.76,
        metalness: 0.02,
      }),
  );
  const carvedTrimMat = getMat(
    'carved_trim_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xdfa06b,
        bumpMap: textures.sandstoneBump,
        bumpScale: 0.04,
        roughness: 0.74,
        metalness: 0.05,
      }),
  );
  const brassMat = getMat(
    'brass_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xe6b645,
        roughness: 0.22,
        metalness: 0.88,
      }),
  );
  const darkWoodMat = getMat(
    'dark_wood_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.woodMap,
        roughness: 0.74,
        metalness: 0.04,
      }),
  );
  const tealWoodMat = getMat(
    'teal_wood_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0x265e64,
        bumpMap: textures.plasterBump,
        bumpScale: 0.02,
        roughness: 0.68,
        metalness: 0.05,
      }),
  );
  const shutterMat = getMat(
    'shutter_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.shutterMap,
        bumpMap: textures.shutterBump,
        bumpScale: 0.05,
        roughness: 0.42,
        metalness: 0.65,
      }),
  );
  const tinRoofMat = getMat(
    'tin_roof_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0x6f7c87,
        bumpMap: textures.shutterBump,
        bumpScale: 0.035,
        roughness: 0.42,
        metalness: 0.68,
      }),
  );
  const roofParapetMat = getMat(
    'parapet_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xd4bd9a,
        bumpMap: textures.plasterBump,
        bumpScale: 0.02,
        roughness: 0.86,
        metalness: 0.02,
      }),
  );
  const tankMat = getMat(
    'water_tank_mat',
    () => new THREE.MeshStandardMaterial({ color: 0x1a1e23, roughness: 0.46, metalness: 0.12 }),
  );
  const winGlassMat = trackLocal(
    new THREE.MeshStandardMaterial({
      color: 0x25384a,
      emissive: 0xffa83e,
      emissiveIntensity: 0.05,
      roughness: 0.16,
      metalness: 0.52,
    }),
  );
  dayNight.registerLamp({ bulbMat: winGlassMat, x: 0, z: 0, maxEmissive: 0.65 });

  const ironGrilleMat = getMat(
    'iron_grille_mat',
    () => new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.45, metalness: 0.72 }),
  );
  const aoSkirtMat = getMat(
    'ao_skirt_mat',
    () =>
      new THREE.MeshBasicMaterial({
        map: textures.aoSkirtMap,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
  );
  const diyaGlowMat = trackLocal(
    new THREE.MeshStandardMaterial({
      color: 0xffd275,
      emissive: 0xff8c1a,
      emissiveIntensity: 1.5,
      roughness: 0.3,
    }),
  );
  dayNight.registerLamp({ bulbMat: diyaGlowMat, x: 0, z: -28, maxEmissive: 2.6 });

  const marigoldMat = getMat(
    'marigold_mat',
    () => new THREE.MeshStandardMaterial({ color: 0xf77f1e, roughness: 0.75 }),
  );
  const terracottaPotMat = getMat(
    'terracotta_pot_mat',
    () => new THREE.MeshStandardMaterial({ color: 0xb65d38, roughness: 0.84 }),
  );

  // Cached painted stucco wall materials (reused across identical colors)
  const makePlasterMat = (hex: string) =>
    getMat(
      `plaster_${hex}`,
      () =>
        new THREE.MeshStandardMaterial({
          color: hex,
          bumpMap: textures.plasterBump,
          bumpScale: 0.028,
          roughness: 0.88,
          metalness: 0.0,
        }),
    );

  const aoSkirtGeo = getGeo('ao_skirt_plane', () => {
    const g = new THREE.PlaneGeometry(1, 1, 1, 1);
    g.rotateX(-Math.PI / 2);
    return g;
  });

  let templeFlag!: THREE.Mesh;

  // 4. Build Mathura Core Structures with Authentic Indian Architectural Details
  for (const b of CORE_BUILDINGS) {
    const group = new THREE.Group();
    group.position.set(b.x, 0, b.z);
    if (b.facing) group.rotation.y = b.facing;

    // Ground Ambient Occlusion Skirt under each structure
    const aoMesh = new THREE.Mesh(aoSkirtGeo, aoSkirtMat);
    aoMesh.scale.set(b.width + 2.8, 1, b.depth + 2.8);
    aoMesh.position.y = 0.012;
    group.add(aoMesh);

    if (b.kind === 'temple') {
      // Shri Krishna Mandir (Braj Red Sandstone Shikhara Architecture)
      const plinth = new THREE.Mesh(
        getGeo('temple_plinth', () => new THREE.BoxGeometry(13.8, 1.35, 13.8)),
        sandstoneMat,
      );
      plinth.position.y = 0.675;
      plinth.castShadow = true;
      plinth.receiveShadow = true;

      // Carved Cornice & Lotus Frieze Band around Plinth + Sanctum
      const plinthTrim = new THREE.Mesh(
        getGeo('temple_plinth_trim', () => new THREE.BoxGeometry(14.1, 0.24, 14.1)),
        carvedTrimMat,
      );
      plinthTrim.position.y = 1.32;

      const sanctumFrieze = new THREE.Mesh(
        getGeo('temple_frieze', () => new THREE.BoxGeometry(9.85, 0.72, 9.85)),
        templeCarvingMat,
      );
      sanctumFrieze.position.y = 7.45;

      // Tiered Grand Front Steps + Flanked Balustrades + Brass Deepstambh Lamp Pillars
      const step1 = new THREE.Mesh(
        getGeo('temple_s1', () => new THREE.BoxGeometry(5.6, 0.45, 2.4)),
        sandstoneMat,
      );
      step1.position.set(0, 0.225, 7.8);
      step1.receiveShadow = true;
      const step2 = new THREE.Mesh(
        getGeo('temple_s2', () => new THREE.BoxGeometry(4.8, 0.9, 1.4)),
        sandstoneMat,
      );
      step2.position.set(0, 0.45, 7.1);
      step2.receiveShadow = true;

      const balGeo = getGeo('temple_bal', () => new THREE.BoxGeometry(0.45, 0.85, 2.5));
      const deepGeo = getGeo('temple_deepstambh', () => new THREE.CylinderGeometry(0.14, 0.22, 1.5, 8));
      const bowlGeo = getGeo('temple_bowl', () => new THREE.CylinderGeometry(0.32, 0.14, 0.18, 10));
      for (const bx of [-2.85, 2.85]) {
        const bal = new THREE.Mesh(balGeo, carvedTrimMat);
        bal.position.set(bx, 0.65, 7.75);
        const deepPillar = new THREE.Mesh(deepGeo, carvedTrimMat);
        deepPillar.position.set(bx * 1.15, 0.75, 8.2);
        const bowl = new THREE.Mesh(bowlGeo, brassMat);
        bowl.position.set(bx * 1.15, 1.55, 8.2);
        const flame = new THREE.Mesh(
          getGeo('temple_flame', () => new THREE.SphereGeometry(0.14, 8, 8)),
          diyaGlowMat,
        );
        flame.position.set(bx * 1.15, 1.68, 8.2);
        group.add(bal, deepPillar, bowl, flame);
      }

      const sanctum = new THREE.Mesh(
        getGeo('temple_sanctum', () => new THREE.BoxGeometry(9.6, 6.6, 9.6)),
        sandstoneMat,
      );
      sanctum.position.y = 4.65;
      sanctum.castShadow = true;
      sanctum.receiveShadow = true;

      // Corner carved stone pilasters & recessed side jharokha niches with diyas
      const pilasterGeo = getGeo('temple_pilaster', () => new THREE.BoxGeometry(0.85, 6.6, 0.85));
      for (const px of [-4.6, 4.6]) {
        for (const pz of [-4.6, 4.6]) {
          const pil = new THREE.Mesh(pilasterGeo, carvedTrimMat);
          pil.position.set(px, 4.65, pz);
          group.add(pil);
        }
      }
      const diyaGeo = getGeo('temple_diya', () => new THREE.SphereGeometry(0.16, 8, 8));
      for (const sideX of [-4.85, 4.85]) {
        const niche = new THREE.Mesh(
          getGeo('temple_niche', () => new THREE.BoxGeometry(0.32, 1.6, 1.3)),
          carvedTrimMat,
        );
        niche.position.set(sideX, 4.1, 0);
        const diya = new THREE.Mesh(diyaGeo, diyaGlowMat);
        diya.position.set(sideX + Math.sign(sideX) * 0.14, 3.6, 0);
        group.add(niche, diya);
      }

      // Octagonal Mandapa Pillars with Base, Capital & Carved Arch Brackets
      const colGeo = getGeo('temple_col', () => new THREE.CylinderGeometry(0.28, 0.34, 4.2, 8));
      const capGeo = getGeo('temple_col_cap', () => new THREE.BoxGeometry(0.95, 0.35, 0.95));
      for (const [cx, cz] of [
        [-3.2, 6.1],
        [-1.6, 6.1],
        [1.6, 6.1],
        [3.2, 6.1],
      ]) {
        const col = new THREE.Mesh(colGeo, carvedTrimMat);
        col.position.set(cx, 3.55, cz);
        col.castShadow = true;
        const cap = new THREE.Mesh(capGeo, carvedTrimMat);
        cap.position.set(cx, 5.7, cz);
        const base = new THREE.Mesh(capGeo, carvedTrimMat);
        base.position.set(cx, 1.5, cz);
        group.add(col, cap, base);
      }

      // Carved Toran Arch over central Mandapa entrance
      const toranArch = new THREE.Mesh(
        getGeo('temple_toran_arch', () => new THREE.TorusGeometry(1.5, 0.16, 8, 16, Math.PI)),
        templeCarvingMat,
      );
      toranArch.position.set(0, 4.35, 6.1);
      group.add(toranArch);

      const mandapaRoof = new THREE.Mesh(
        getGeo('temple_mroof', () => new THREE.BoxGeometry(8.6, 0.72, 3.8)),
        sandstoneMat,
      );
      mandapaRoof.position.set(0, 6.15, 5.4);
      const mandapaChhajja = new THREE.Mesh(
        getGeo('temple_chhajja', () => new THREE.BoxGeometry(9.3, 0.18, 4.4)),
        carvedTrimMat,
      );
      mandapaChhajja.position.set(0, 5.82, 5.55);

      // Ornate Shikhara Spire + Urushringa Corner Ribs + Fluted Amalaka Stone
      const spirePts = [
        new THREE.Vector2(4.65, 0),
        new THREE.Vector2(4.35, 2.2),
        new THREE.Vector2(3.65, 4.6),
        new THREE.Vector2(2.75, 7.1),
        new THREE.Vector2(1.75, 9.6),
        new THREE.Vector2(0.92, 11.4),
        new THREE.Vector2(1.45, 11.9),
        new THREE.Vector2(0.0, 12.4),
      ];
      const spire = new THREE.Mesh(
        getGeo('temple_spire', () => new THREE.LatheGeometry(spirePts, 12)),
        sandstoneMat,
      );
      spire.position.y = 7.9;
      spire.castShadow = true;

      const subSpireGeo = getGeo('temple_sub_spire', () => new THREE.ConeGeometry(0.95, 4.4, 8));
      for (const [sx, sz] of [
        [-3.2, -3.2],
        [3.2, -3.2],
        [-3.2, 3.2],
        [3.2, 3.2],
      ]) {
        const sub = new THREE.Mesh(subSpireGeo, carvedTrimMat);
        sub.position.set(sx, 10.1, sz);
        group.add(sub);
      }

      const amalaka = new THREE.Mesh(
        getGeo('temple_amalaka', () => new THREE.TorusGeometry(1.1, 0.34, 8, 16)),
        carvedTrimMat,
      );
      amalaka.rotation.x = Math.PI / 2;
      amalaka.position.y = 19.65;

      const kalashPts = [
        new THREE.Vector2(0.0, 0),
        new THREE.Vector2(0.55, 0.45),
        new THREE.Vector2(0.22, 1.05),
        new THREE.Vector2(0.45, 1.45),
        new THREE.Vector2(0.08, 2.3),
        new THREE.Vector2(0.0, 2.65),
      ];
      const kalash = new THREE.Mesh(
        getGeo('temple_kalash', () => new THREE.LatheGeometry(kalashPts, 16)),
        brassMat,
      );
      kalash.position.y = 20.1;

      const flagPole = new THREE.Mesh(
        getGeo('temple_pole', () => new THREE.CylinderGeometry(0.06, 0.06, 3.4, 8)),
        brassMat,
      );
      flagPole.position.set(0, 22.0, 0);
      const flagMat = getMat(
        'temple_flag_mat',
        () => new THREE.MeshStandardMaterial({ color: 0xff6b1a, roughness: 0.65, side: THREE.DoubleSide }),
      );
      const flagShape = new THREE.Shape();
      flagShape.moveTo(0, 0);
      flagShape.lineTo(2.5, 0.48);
      flagShape.lineTo(0, 0.96);
      flagShape.closePath();
      templeFlag = new THREE.Mesh(
        getGeo('temple_flag_geo', () => new THREE.ShapeGeometry(flagShape)),
        flagMat,
      );
      templeFlag.position.set(0, 22.4, 0);

      const doorway = new THREE.Mesh(
        getGeo('temple_door', () => new THREE.BoxGeometry(2.6, 3.8, 0.6)),
        getMat('temple_inner', () => new THREE.MeshStandardMaterial({ color: 0x221008, roughness: 0.95 })),
      );
      doorway.position.set(0, 3.25, 4.7);
      const doorFrame = new THREE.Mesh(
        getGeo('temple_door_frame', () => new THREE.BoxGeometry(3.2, 4.1, 0.35)),
        carvedTrimMat,
      );
      doorFrame.position.set(0, 3.3, 4.72);
      const bell = new THREE.Mesh(
        getGeo('temple_bell', () => new THREE.ConeGeometry(0.32, 0.58, 12)),
        brassMat,
      );
      bell.position.set(0, 5.05, 5.7);

      // Marigold flower beads across Mandapa lintel
      const beadGeo = getGeo('marigold_bead', () => new THREE.SphereGeometry(0.16, 7, 6));
      for (let gx = -2.4; gx <= 2.4; gx += 0.6) {
        const drop = Math.cos((gx / 2.4) * (Math.PI * 0.5)) * 0.35;
        const bead = new THREE.Mesh(beadGeo, marigoldMat);
        bead.position.set(gx, 5.55 - drop, 6.25);
        group.add(bead);
      }

      group.add(
        plinth,
        plinthTrim,
        sanctumFrieze,
        step1,
        step2,
        sanctum,
        mandapaRoof,
        mandapaChhajja,
        spire,
        amalaka,
        kalash,
        flagPole,
        templeFlag,
        doorFrame,
        doorway,
        bell,
      );
      cameraOccluders.push(sanctum, plinth);
    } else if (b.kind === 'petrol_station') {
      // Braj Fuel Station
      const kiosk = new THREE.Mesh(
        getGeo(`kiosk_${b.id}`, () => new THREE.BoxGeometry(b.width * 0.55, 4.0, b.depth * 0.5)),
        makePlasterMat(b.color),
      );
      kiosk.position.set(0, 2.0, -2.2);
      kiosk.castShadow = true;
      kiosk.receiveShadow = true;

      const canopyMat = getMat(
        'petrol_canopy',
        () => new THREE.MeshStandardMaterial({ color: '#1f5ea8', roughness: 0.36, metalness: 0.42 }),
      );
      const canopyTrimMat = getMat(
        'petrol_trim',
        () => new THREE.MeshStandardMaterial({ color: '#e66c1f', roughness: 0.35, metalness: 0.25 }),
      );
      const canopy = new THREE.Mesh(
        getGeo(`canopy_${b.id}`, () => new THREE.BoxGeometry(b.width, 0.78, 7.4)),
        canopyMat,
      );
      canopy.position.set(0, 5.3, 2.0);
      canopy.castShadow = true;
      const trim = new THREE.Mesh(
        getGeo(`ctrim_${b.id}`, () => new THREE.BoxGeometry(b.width + 0.14, 0.24, 7.5)),
        canopyTrimMat,
      );
      trim.position.set(0, 5.76, 2.0);

      const pillarGeo = getGeo('petrol_pillar', () => new THREE.CylinderGeometry(0.24, 0.28, 5.0, 12));
      for (const px of [-4.6, 4.6]) {
        const p = new THREE.Mesh(pillarGeo, tinRoofMat);
        p.position.set(px, 2.5, 2.0);
        p.castShadow = true;
        group.add(p);
      }

      const pumpGeo = getGeo('petrol_pump', () => new THREE.BoxGeometry(0.85, 1.85, 0.55));
      const islandGeo = getGeo('petrol_island', () => new THREE.BoxGeometry(1.9, 0.26, 1.25));
      const pumpMat = getMat(
        'pump_mat',
        () => new THREE.MeshStandardMaterial({ color: 0xdf3b2c, roughness: 0.28, metalness: 0.45 }),
      );
      for (const px of [-2.2, 2.2]) {
        const island = new THREE.Mesh(islandGeo, roofParapetMat);
        island.position.set(px, 0.13, 2.0);
        const pump = new THREE.Mesh(pumpGeo, pumpMat);
        pump.position.set(px, 1.18, 2.0);
        group.add(island, pump);
      }

      if (b.signText) {
        const signTex = trackLocal(createSignboardTexture(b.signText, '#163f73', '#ffffff', '#ff8c24'));
        const sign = new THREE.Mesh(
          getGeo('petrol_sign', () => new THREE.BoxGeometry(8.5, 0.9, 0.16)),
          trackLocal(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 })),
        );
        sign.position.set(0, 5.3, 5.75);
        group.add(sign);
      }

      group.add(kiosk, canopy, trim);
      cameraOccluders.push(kiosk, canopy);
    } else if (b.kind === 'chai_stall' || b.kind === 'dhaba') {
      const wallMat = makePlasterMat(b.color);
      const backBody = new THREE.Mesh(
        getGeo(`stall_body_${b.id}`, () => new THREE.BoxGeometry(b.width, b.height * 0.86, b.depth * 0.65)),
        wallMat,
      );
      backBody.position.set(0, b.height * 0.43, -b.depth * 0.15);
      backBody.castShadow = true;
      backBody.receiveShadow = true;

      const roof = new THREE.Mesh(
        getGeo(`stall_roof_${b.id}`, () => new THREE.BoxGeometry(b.width + 0.9, 0.16, b.depth + 1.5)),
        b.kind === 'chai_stall' ? terracottaTileMat : tinRoofMat,
      );
      roof.position.set(0, b.height * 0.92, 0.35);
      roof.rotation.x = 0.12;
      roof.castShadow = true;

      const postGeo = getGeo(`stall_post_${b.id}`, () => new THREE.CylinderGeometry(0.08, 0.08, b.height * 0.88, 8));
      for (const px of [-b.width * 0.46, b.width * 0.46]) {
        const post = new THREE.Mesh(postGeo, darkWoodMat);
        post.position.set(px, b.height * 0.44, b.depth * 0.48);
        group.add(post);
      }

      const counter = new THREE.Mesh(
        getGeo(`stall_cnt_${b.id}`, () => new THREE.BoxGeometry(b.width * 0.72, 0.96, 0.72)),
        darkWoodMat,
      );
      counter.position.set(0, 0.48, b.depth * 0.28);
      group.add(counter);

      if (b.kind === 'chai_stall') {
        const kettle = new THREE.Mesh(
          getGeo('chai_kettle', () => new THREE.CylinderGeometry(0.22, 0.28, 0.38, 12)),
          getMat(
            'aluminum_mat',
            () => new THREE.MeshStandardMaterial({ color: 0xd9dde0, roughness: 0.2, metalness: 0.88 }),
          ),
        );
        kettle.position.set(-0.5, 1.15, b.depth * 0.28);
        const kulhadGeo = getGeo('kulhad_cup', () => new THREE.CylinderGeometry(0.07, 0.05, 0.12, 8));
        for (let k = 0; k < 4; k++) {
          const cup = new THREE.Mesh(kulhadGeo, terracottaPotMat);
          cup.position.set(0.35 + (k % 2) * 0.18, 1.02 + Math.floor(k / 2) * 0.12, b.depth * 0.28);
          group.add(cup);
        }
        // Clay water matka pot & wooden bench beside Chai Tapri
        const matka = new THREE.Mesh(
          getGeo('clay_matka', () => new THREE.SphereGeometry(0.24, 10, 8)),
          terracottaPotMat,
        );
        matka.position.set(-b.width * 0.38, 0.36, b.depth * 0.36);
        const chaiBench = new THREE.Mesh(
          getGeo('chai_bench', () => new THREE.BoxGeometry(1.7, 0.42, 0.52)),
          darkWoodMat,
        );
        chaiBench.position.set(0.2, 0.21, b.depth * 0.72);
        group.add(kettle, matka, chaiBench);
      } else {
        // Dhaba Charpai Cots + Tandoor clay oven
        const cotGeo = getGeo('dhaba_cot', () => new THREE.BoxGeometry(2.1, 0.42, 1.1));
        for (const cx of [-3.2, 3.2]) {
          const cotFrame = new THREE.Mesh(cotGeo, darkWoodMat);
          cotFrame.position.set(cx, 0.25, b.depth * 0.65);
          group.add(cotFrame);
        }
        const tandoor = new THREE.Mesh(
          getGeo('dhaba_tandoor', () => new THREE.CylinderGeometry(0.45, 0.52, 0.9, 12)),
          terracottaPotMat,
        );
        tandoor.position.set(-b.width * 0.34, 0.45, b.depth * 0.32);
        group.add(tandoor);
      }

      if (b.signText) {
        const signTex = trackLocal(createSignboardTexture(b.signText, b.accentColor, '#fff6df', '#ffd166'));
        const sign = new THREE.Mesh(
          getGeo(`stall_sign_${b.id}`, () => new THREE.BoxGeometry(Math.min(b.width, 7.5), 0.78, 0.12)),
          trackLocal(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 })),
        );
        sign.position.set(0, b.height + 0.35, b.depth * 0.45);
        group.add(sign);
      }

      group.add(backBody, roof);
      cameraOccluders.push(backBody);
    } else {
      // Haveli, Kirana, House, Repair Shop, Market Stall, Farm Shed
      const wallMat = makePlasterMat(b.color);
      const accentMat = getMat(
        `accent_${b.accentColor}`,
        () => new THREE.MeshStandardMaterial({ color: b.accentColor, roughness: 0.62, metalness: 0.1 }),
      );

      const body = new THREE.Mesh(
        getGeo(`body_${b.width}_${b.height}_${b.depth}`, () => new THREE.BoxGeometry(b.width, b.height, b.depth)),
        wallMat,
      );
      body.position.y = b.height * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;

      // Plinth base, Painted Waist Trim & Rooftop Parapet with cornice molding
      const basePlinth = new THREE.Mesh(
        getGeo(`plinth_${b.width}_${b.depth}`, () => new THREE.BoxGeometry(b.width + 0.36, 0.46, b.depth + 0.36)),
        roofParapetMat,
      );
      basePlinth.position.y = 0.23;

      const parapet = new THREE.Mesh(
        getGeo(`parapet_${b.width}_${b.depth}`, () => new THREE.BoxGeometry(b.width + 0.28, 0.58, b.depth + 0.28)),
        roofParapetMat,
      );
      parapet.position.y = b.height + 0.29;

      const corniceBand = new THREE.Mesh(
        getGeo(`cornice_${b.width}_${b.depth}`, () => new THREE.BoxGeometry(b.width + 0.42, 0.18, b.depth + 0.42)),
        accentMat,
      );
      corniceBand.position.y = b.height - 0.12;

      const isCommercial =
        b.kind === 'kirana' || b.kind === 'market_stall' || b.kind === 'repair_shop';

      if (isCommercial) {
        // Corrugated Rolling Metal Shutter + Top Hood Box
        const shutter = new THREE.Mesh(
          getGeo(`shutter_${b.width}`, () => new THREE.BoxGeometry(Math.min(b.width * 0.52, 4.2), 2.75, 0.18)),
          shutterMat,
        );
        shutter.position.set(0, 1.45, b.depth * 0.5 + 0.05);
        const hood = new THREE.Mesh(
          getGeo(`shutter_hood_${b.width}`, () => new THREE.BoxGeometry(Math.min(b.width * 0.55, 4.4), 0.34, 0.34)),
          ironGrilleMat,
        );
        hood.position.set(0, 2.9, b.depth * 0.5 + 0.12);

        // Sloped Terracotta-Tiled / Painted Shop Awning
        const awning = new THREE.Mesh(
          getGeo(`awning_${b.width}`, () => new THREE.BoxGeometry(b.width * 0.9, 0.15, 2.3)),
          b.kind === 'repair_shop' ? tinRoofMat : terracottaTileMat,
        );
        awning.position.set(0, 3.35, b.depth * 0.5 + 0.95);
        awning.rotation.x = 0.32;
        awning.castShadow = true;
        group.add(shutter, hood, awning);

        if (b.id === 'sweet_shop') {
          // Sweet display counter with golden Peda & Laddoo trays
          const sweetCounter = new THREE.Mesh(
            getGeo('sweet_counter', () => new THREE.BoxGeometry(3.4, 0.95, 0.85)),
            darkWoodMat,
          );
          sweetCounter.position.set(0, 0.48, b.depth * 0.5 + 0.65);
          const trayGeo = getGeo('sweet_tray', () => new THREE.BoxGeometry(0.85, 0.06, 0.55));
          const laddooMat = getMat('laddoo_mat', () => new THREE.MeshStandardMaterial({ color: 0xf4b41a, roughness: 0.55 }));
          const laddooGeo = getGeo('laddoo_ball', () => new THREE.SphereGeometry(0.08, 6, 6));
          for (const tx of [-0.9, 0, 0.9]) {
            const tray = new THREE.Mesh(trayGeo, brassMat);
            tray.position.set(tx, 0.98, b.depth * 0.5 + 0.65);
            group.add(tray);
            for (const lx of [-0.18, 0, 0.18]) {
              const sweet = new THREE.Mesh(laddooGeo, tx === 0 ? marigoldMat : laddooMat);
              sweet.position.set(tx + lx, 1.07, b.depth * 0.5 + 0.65);
              group.add(sweet);
            }
          }
          group.add(sweetCounter);
        } else if (b.id === 'sabzi_mandi') {
          // Fresh vegetable baskets (tomatoes, greens, squash)
          const basketGeo = getGeo('veg_basket', () => new THREE.CylinderGeometry(0.42, 0.32, 0.42, 10));
          const vegColors = [0xd93829, 0x4f913c, 0xf28d22];
          for (let v = 0; v < 3; v++) {
            const bsk = new THREE.Mesh(basketGeo, terracottaPotMat);
            bsk.position.set(-1.3 + v * 1.3, 0.21, b.depth * 0.5 + 0.72);
            const produce = new THREE.Mesh(
              getGeo('veg_mound', () => new THREE.SphereGeometry(0.32, 8, 6)),
              getMat(`veg_${v}`, () => new THREE.MeshStandardMaterial({ color: vegColors[v], roughness: 0.78 })),
            );
            produce.scale.set(1, 0.65, 1);
            produce.position.set(-1.3 + v * 1.3, 0.42, b.depth * 0.5 + 0.72);
            group.add(bsk, produce);
          }
        } else if (b.kind === 'kirana' || b.kind === 'market_stall') {
          const sackMat = getMat(
            'burlap_sack',
            () => new THREE.MeshStandardMaterial({ color: 0xcab082, roughness: 0.92 }),
          );
          const sackGeo = getGeo('sack_geo', () => new THREE.CylinderGeometry(0.32, 0.38, 0.72, 10));
          for (const sx of [-b.width * 0.34, -b.width * 0.25]) {
            const sack = new THREE.Mesh(sackGeo, sackMat);
            sack.position.set(sx, 0.36, b.depth * 0.5 + 0.65);
            group.add(sack);
          }
        }
      } else {
        // Carved Teak Wood Residential/Haveli Entrance Door, Brass Knockers & Marigold Planters
        const doorFrame = new THREE.Mesh(
          getGeo('res_door', () => new THREE.BoxGeometry(2.1, 2.75, 0.22)),
          darkWoodMat,
        );
        doorFrame.position.set(0, 1.45, b.depth * 0.5 + 0.04);
        const doorstep = new THREE.Mesh(
          getGeo('res_step', () => new THREE.BoxGeometry(2.7, 0.32, 0.9)),
          roofParapetMat,
        );
        doorstep.position.set(0, 0.16, b.depth * 0.5 + 0.45);
        group.add(doorFrame, doorstep);

        // Potted terracotta planters flanking front doorway
        const potGeo = getGeo('door_pot', () => new THREE.CylinderGeometry(0.24, 0.16, 0.38, 8));
        const bushGeo = getGeo('door_bush', () => new THREE.DodecahedronGeometry(0.28, 0));
        const bushMat = getMat('door_bush_mat', () => new THREE.MeshStandardMaterial({ color: 0x457d36, roughness: 0.82 }));
        for (const px of [-1.75, 1.75]) {
          const pot = new THREE.Mesh(potGeo, terracottaPotMat);
          pot.position.set(px, 0.19, b.depth * 0.5 + 0.55);
          const bush = new THREE.Mesh(bushGeo, bushMat);
          bush.position.set(px, 0.52, b.depth * 0.5 + 0.55);
          group.add(pot, bush);
        }
      }

      // Windows with Glass Panes, Teal Painted Shutters, Iron Grilles, and Terracotta/Sandstone Chhajja Overhangs
      const winGeo = getGeo('win_pane', () => new THREE.BoxGeometry(1.18, 1.28, 0.16));
      const shutterPanelGeo = getGeo('win_shutter_panel', () => new THREE.BoxGeometry(0.28, 1.26, 0.14));
      const chhajjaGeo = getGeo('win_chhajja', () => new THREE.BoxGeometry(1.65, 0.14, 0.68));
      const grilleGeo = getGeo('win_grille', () => new THREE.BoxGeometry(1.14, 0.06, 0.18));
      const winY = Math.min(b.height * 0.66, 4.4);
      for (const wx of [-b.width * 0.31, b.width * 0.31]) {
        const w = new THREE.Mesh(winGeo, winGlassMat);
        w.position.set(wx, winY, b.depth * 0.5 + 0.04);
        const sL = new THREE.Mesh(shutterPanelGeo, tealWoodMat);
        sL.position.set(wx - 0.72, winY, b.depth * 0.5 + 0.07);
        const sR = new THREE.Mesh(shutterPanelGeo, tealWoodMat);
        sR.position.set(wx + 0.72, winY, b.depth * 0.5 + 0.07);
        const ch = new THREE.Mesh(chhajjaGeo, terracottaTileMat);
        ch.position.set(wx, winY + 0.72, b.depth * 0.5 + 0.28);
        ch.rotation.x = 0.22;
        const bar1 = new THREE.Mesh(grilleGeo, ironGrilleMat);
        bar1.position.set(wx, winY - 0.18, b.depth * 0.5 + 0.08);
        const bar2 = new THREE.Mesh(grilleGeo, ironGrilleMat);
        bar2.position.set(wx, winY + 0.18, b.depth * 0.5 + 0.08);
        group.add(w, sL, sR, ch, bar1, bar2);
      }
      // Side facade windows & chhajjas
      for (const sideSign of [-1, 1]) {
        for (const sz of [-b.depth * 0.24, b.depth * 0.24]) {
          const sw = new THREE.Mesh(winGeo, winGlassMat);
          sw.rotation.y = sideSign * (Math.PI / 2);
          sw.position.set(sideSign * (b.width * 0.5 + 0.04), winY, sz);
          const sch = new THREE.Mesh(chhajjaGeo, terracottaTileMat);
          sch.rotation.y = sideSign * (Math.PI / 2);
          sch.position.set(sideSign * (b.width * 0.5 + 0.26), winY + 0.72, sz);
          group.add(sw, sch);
        }
      }

      // Carved Jharokha Balcony with Pillars & Ribbed Rooftop Water Tank for Houses & Havelis
      if (b.kind === 'haveli' || b.kind === 'house') {
        const balcony = new THREE.Mesh(
          getGeo(`balcony_${b.width}`, () => new THREE.BoxGeometry(b.width * 0.48, 0.92, 1.35)),
          accentMat,
        );
        balcony.position.set(0, b.height * 0.58, b.depth * 0.5 + 0.58);
        balcony.castShadow = true;

        const jharokhaColGeo = getGeo('jharokha_col', () => new THREE.CylinderGeometry(0.08, 0.1, 1.45, 8));
        for (const jx of [-b.width * 0.2, b.width * 0.2]) {
          const jCol = new THREE.Mesh(jharokhaColGeo, carvedTrimMat);
          jCol.position.set(jx, b.height * 0.58 + 1.15, b.depth * 0.5 + 1.15);
          group.add(jCol);
        }

        const balconyRoof = new THREE.Mesh(
          getGeo(`balcony_roof_${b.width}`, () => new THREE.BoxGeometry(b.width * 0.54, 0.18, 1.55)),
          terracottaTileMat,
        );
        balconyRoof.position.set(0, b.height * 0.58 + 1.9, b.depth * 0.5 + 0.62);
        balconyRoof.rotation.x = 0.08;

        const tank = new THREE.Mesh(
          getGeo('rooftop_tank', () => new THREE.CylinderGeometry(0.65, 0.65, 1.25, 14)),
          tankMat,
        );
        tank.position.set(-b.width * 0.25, b.height + 1.0, -b.depth * 0.2);
        group.add(balcony, balconyRoof, tank);
      }

      // Repair shop spare tire stack
      if (b.kind === 'repair_shop') {
        const tireGeo = getGeo('spare_tire', () => new THREE.TorusGeometry(0.4, 0.14, 8, 16));
        const tireMat = getMat(
          'tire_mat',
          () => new THREE.MeshStandardMaterial({ color: 0x1c1f22, roughness: 0.9 }),
        );
        for (let t = 0; t < 3; t++) {
          const tire = new THREE.Mesh(tireGeo, tireMat);
          tire.rotation.x = Math.PI / 2;
          tire.position.set(b.width * 0.36, 0.18 + t * 0.26, b.depth * 0.5 + 0.8);
          group.add(tire);
        }
      }

      if (b.signText) {
        const signTex = trackLocal(createSignboardTexture(b.signText, b.accentColor, '#fff8e8', '#f5c451'));
        const sign = new THREE.Mesh(
          getGeo(`sign_${b.id}`, () => new THREE.BoxGeometry(Math.min(b.width * 0.86, 6.8), 0.92, 0.14)),
          trackLocal(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 })),
        );
        sign.position.set(0, Math.min(b.height - 0.85, 4.35), b.depth * 0.5 + 0.14);
        group.add(sign);
      }

      group.add(body, basePlinth, parapet, corniceBand);
      cameraOccluders.push(body);
    }

    root.add(group);
  }

  // 5. Shastri Nagar Neighborhood Park (-14, 0, 50)
  const parkGroup = new THREE.Group();
  parkGroup.position.set(-14, 0, 50);
  const parkLawn = new THREE.Mesh(
    getGeo('park_lawn', () => new THREE.BoxGeometry(18, 0.16, 16)),
    getMat('lawn_mat', () => new THREE.MeshStandardMaterial({ color: 0x4e823d, roughness: 0.92 })),
  );
  parkLawn.position.y = 0.08;
  parkLawn.receiveShadow = true;
  const fountainBase = new THREE.Mesh(
    getGeo('fountain_base', () => new THREE.CylinderGeometry(2.1, 2.35, 0.65, 16)),
    sandstoneMat,
  );
  fountainBase.position.y = 0.36;
  const fountainWater = new THREE.Mesh(
    getGeo('fountain_water', () => new THREE.CylinderGeometry(1.85, 1.85, 0.48, 16)),
    getMat(
      'fountain_water_mat',
      () => new THREE.MeshStandardMaterial({ color: 0x388496, roughness: 0.1, metalness: 0.3 }),
    ),
  );
  fountainWater.position.y = 0.46;
  parkGroup.add(parkLawn, fountainBase, fountainWater);
  const benchGeo = getGeo('park_bench', () => new THREE.BoxGeometry(2.2, 0.5, 0.7));
  for (const [bx, bz, ry] of [
    [-4.5, 0, Math.PI / 2],
    [4.5, 0, -Math.PI / 2],
    [0, -4.5, 0],
    [0, 4.5, Math.PI],
  ]) {
    const bench = new THREE.Mesh(benchGeo, darkWoodMat);
    bench.position.set(bx, 0.35, bz);
    bench.rotation.y = ry;
    parkGroup.add(bench);
  }
  root.add(parkGroup);

  // 6. Multi-Cluster Neem & Ashoka Trees with THREE.LOD (High / Medium / Far)
  const treeCoords: Array<[number, number]> = [
    [-20, -2], [-20, 22], [10, 12], [12, -10], [-28, 36], [-6, 36], [14, 42],
    [-22, 62], [10, 62], [58, -28], [62, 4], [62, 28], [76, -24], [88, -10],
    [94, 18], [96, 62], [-56, -42], [-66, -16], [-64, 18], [-58, 56], [-48, -82],
    [16, -84], [68, -78], [102, -55], [104, 34], [72, 74], [34, 78], [-8, 82],
    [-82, -62], [-86, 12], [-80, 64], [46, 38],
  ];

  const trunkGeoHi = getGeo('tree_trunk_hi', () => {
    const g = new THREE.CylinderGeometry(0.24, 0.44, 3.6, 8);
    g.translate(0, 1.8, 0);
    return g;
  });
  const trunkGeoLo = getGeo('tree_trunk_lo', () => {
    const g = new THREE.CylinderGeometry(0.24, 0.38, 3.5, 5);
    g.translate(0, 1.75, 0);
    return g;
  });
  const trunkMat = getMat(
    'tree_trunk_mat',
    () => new THREE.MeshStandardMaterial({ color: 0x5c3e26, map: textures.woodMap, roughness: 0.92 }),
  );
  const leafPalette = [0x437c34, 0x538b3c, 0x3b6d2e, 0x619645].map((hex, idx) =>
    getMat(`leaf_mat_${idx}`, () => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.8 })),
  );
  const canopyMainGeo = getGeo('canopy_main', () => {
    const g = new THREE.DodecahedronGeometry(2.35, 1);
    g.translate(0, 4.75, 0);
    return g;
  });
  const canopyCrownGeo = getGeo('canopy_crown', () => {
    const g = new THREE.DodecahedronGeometry(1.6, 1);
    g.translate(0.5, 6.25, -0.35);
    return g;
  });
  const canopySideGeo = getGeo('canopy_side', () => {
    const g = new THREE.DodecahedronGeometry(1.45, 1);
    g.translate(-1.05, 4.35, 0.65);
    return g;
  });
  const canopyFarGeo = getGeo('canopy_far', () => {
    const g = new THREE.IcosahedronGeometry(2.4, 0);
    g.translate(0, 4.9, 0);
    return g;
  });
  const treeAoGeo = getGeo('tree_ao', () => {
    const g = new THREE.CircleGeometry(2.6, 12);
    g.rotateX(-Math.PI / 2);
    return g;
  });

  treeCoords.forEach(([tx, tz], i) => {
    const lod = new THREE.LOD();
    const ty = groundHeightAt(tx, tz);
    const s = 0.85 + (i % 5) * 0.08;
    const leafMat = leafPalette[i % leafPalette.length];

    const hiGroup = new THREE.Group();
    const trunk = new THREE.Mesh(trunkGeoHi, trunkMat);
    trunk.castShadow = true;
    const c1 = new THREE.Mesh(canopyMainGeo, leafMat);
    c1.castShadow = true;
    const c2 = new THREE.Mesh(canopyCrownGeo, leafPalette[(i + 1) % leafPalette.length]);
    const c3 = new THREE.Mesh(canopySideGeo, leafMat);
    const treeAo = new THREE.Mesh(treeAoGeo, aoSkirtMat);
    treeAo.position.y = 0.02;
    hiGroup.add(trunk, c1, c2, c3, treeAo);
    lod.addLevel(hiGroup, 0);

    const medGroup = new THREE.Group();
    medGroup.add(new THREE.Mesh(trunkGeoLo, trunkMat), new THREE.Mesh(canopyMainGeo, leafMat));
    lod.addLevel(medGroup, 50);

    const farGroup = new THREE.Group();
    farGroup.add(new THREE.Mesh(trunkGeoLo, trunkMat), new THREE.Mesh(canopyFarGeo, leafMat));
    lod.addLevel(farGroup, 115);

    lod.position.set(tx, ty, tz);
    lod.rotation.y = (i * 1.7) % (Math.PI * 2);
    lod.scale.setScalar(s);
    lod.frustumCulled = true;
    root.add(lod);
  });

  // 7. Overhead Indian Electric Utility Poles & Sagging Catenary Wires (Old Town & Bazaar)
  const poleCoords: Array<[number, number, number]> = [
    [-17.8, -36, 0],
    [-17.8, -18, 0],
    [-17.8, 10, 0],
    [-17.8, 28, 0],
    [41.8, -32, 0],
    [41.8, -10, 0],
    [41.8, 8, 0],
    [41.8, 26, 0],
  ];
  const utilPoleGeo = getGeo('util_pole', () => new THREE.CylinderGeometry(0.11, 0.16, 7.6, 8));
  const crossArmGeo = getGeo('util_arm', () => new THREE.BoxGeometry(1.5, 0.1, 0.12));
  const insulatorGeo = getGeo('util_insulator', () => new THREE.CylinderGeometry(0.045, 0.055, 0.16, 6));
  const concreteMat = getMat('concrete_pole_mat', () => new THREE.MeshStandardMaterial({ color: 0x8e8c84, roughness: 0.88 }));
  const wireMat = getMat('power_wire_mat', () => new THREE.MeshBasicMaterial({ color: 0x1d1e22 }));

  for (const [px, pz, ry] of poleCoords) {
    const pGroup = new THREE.Group();
    const pole = new THREE.Mesh(utilPoleGeo, concreteMat);
    pole.position.y = 3.8;
    pole.castShadow = true;
    const arm = new THREE.Mesh(crossArmGeo, ironGrilleMat);
    arm.position.y = 7.15;
    for (const ix of [-0.58, 0, 0.58]) {
      const ins = new THREE.Mesh(insulatorGeo, tealWoodMat);
      ins.position.set(ix, 7.28, 0);
      pGroup.add(ins);
    }
    pGroup.add(pole, arm);
    pGroup.position.set(px, 0, pz);
    pGroup.rotation.y = ry;
    root.add(pGroup);
  }

  // Catenary overhead cables between sequential poles
  const wirePairs: Array<[number, number]> = [
    [0, 1], [1, 2], [2, 3],
    [4, 5], [5, 6], [6, 7],
  ];
  for (const [aIdx, bIdx] of wirePairs) {
    const [ax, az] = poleCoords[aIdx];
    const [bx, bz] = poleCoords[bIdx];
    for (const offset of [-0.58, 0.58]) {
      const midX = (ax + bx) * 0.5 + offset;
      const midZ = (az + bz) * 0.5;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(ax + offset, 7.28, az),
        new THREE.Vector3(midX, 6.45, midZ),
        new THREE.Vector3(bx + offset, 7.28, bz),
      ]);
      const cableGeo = trackLocal(new THREE.TubeGeometry(curve, 12, 0.022, 4, false));
      root.add(new THREE.Mesh(cableGeo, wireMat));
    }
  }

  // 8. Progressive Environment Loading for Countryside Crops, NH-19 Bollards, Street Handcart, Benches & Bicycles
  assetManager.enqueueProgressiveTask(() => {
    const cropCount = 96;
    const cropGeo = getGeo('crop_geo', () => {
      const g = new THREE.CylinderGeometry(0.65, 0.85, 1.15, 6);
      g.translate(0, 0.57, 0);
      return g;
    });
    const cropMat = getMat(
      'crop_mat',
      () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 }),
    );
    const cropInst = new THREE.InstancedMesh(cropGeo, cropMat, cropCount);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    for (let i = 0; i < cropCount; i++) {
      const cx = 74 + (i % 9) * 3.8 + Math.sin(i) * 0.6;
      const cz = -22 + Math.floor(i / 9) * 5.2;
      const cy = groundHeightAt(cx, cz);
      const sc = 0.85 + (i % 4) * 0.1;
      dummy.position.set(cx, cy, cz);
      dummy.rotation.set(0, i * 0.8, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      cropInst.setMatrixAt(i, dummy.matrix);
      tint.setHex(i % 3 === 0 ? 0x6f8f33 : 0xe3b82b);
      cropInst.setColorAt(i, tint);
    }
    cropInst.instanceMatrix.needsUpdate = true;
    if (cropInst.instanceColor) cropInst.instanceColor.needsUpdate = true;
    cropInst.computeBoundingSphere();
    cropInst.frustumCulled = true;
    root.add(cropInst);
  });

  assetManager.enqueueProgressiveTask(() => {
    // Roadside yellow/black Indian concrete bollards along NH-19 edges
    const bollardGeo = getGeo('nh_bollard', () => {
      const g = new THREE.CylinderGeometry(0.14, 0.16, 0.72, 8);
      g.translate(0, 0.36, 0);
      return g;
    });
    const bollardMat = getMat(
      'bollard_mat',
      () => new THREE.MeshStandardMaterial({ color: 0xf0b92b, roughness: 0.65 }),
    );
    const bCount = 24;
    const bollardInst = new THREE.InstancedMesh(bollardGeo, bollardMat, bCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < bCount; i++) {
      const bx = -84 + (i % 12) * 15.2;
      const bz = i < 12 ? -51.4 : -64.6;
      dummy.position.set(bx, 0, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      bollardInst.setMatrixAt(i, dummy.matrix);
    }
    bollardInst.instanceMatrix.needsUpdate = true;
    bollardInst.computeBoundingSphere();
    bollardInst.frustumCulled = true;
    root.add(bollardInst);

    // Street wooden handcart (Thela) near Bada Bazaar edge + parked desi bicycles + sidewalk benches
    const thela = new THREE.Group();
    const cartBed = new THREE.Mesh(
      getGeo('thela_bed', () => new THREE.BoxGeometry(2.1, 0.2, 1.25)),
      darkWoodMat,
    );
    cartBed.position.y = 0.85;
    const cartWheelGeo = getGeo('thela_wheel', () => new THREE.TorusGeometry(0.35, 0.05, 8, 16));
    for (const [wx, wz] of [
      [-0.7, -0.65],
      [0.7, -0.65],
      [-0.7, 0.65],
      [0.7, 0.65],
    ]) {
      const w = new THREE.Mesh(cartWheelGeo, ironGrilleMat);
      w.position.set(wx, 0.38, wz);
      thela.add(w);
    }
    const thelaCanopy = new THREE.Mesh(
      getGeo('thela_canopy', () => new THREE.BoxGeometry(2.2, 0.1, 1.4)),
      marigoldMat,
    );
    thelaCanopy.position.y = 2.05;
    thela.add(cartBed, thelaCanopy);
    thela.position.set(16, 0, 5.2);
    root.add(thela);

    // Parked desi bicycles near Gupta Kirana & Bada Bazaar (placed cleanly on top of sidewalk y=0.16)
    const bikeWheelGeo = getGeo('desi_cycle_wheel', () => new THREE.TorusGeometry(0.32, 0.036, 8, 22));
    const bikeTubeGeo = getGeo('desi_cycle_tube', () => new THREE.CylinderGeometry(0.022, 0.022, 0.62, 6));
    const bikeSeatGeo = getGeo('desi_cycle_seat', () => new THREE.BoxGeometry(0.18, 0.06, 0.14));
    const bikeHandleGeo = getGeo('desi_cycle_handle', () => new THREE.CylinderGeometry(0.016, 0.016, 0.44, 6));
    for (const [cx, cz, ry] of [
      [-17.45, -6.5, 0.18],
      [30.8, -10.5, -0.35],
    ]) {
      const cycle = new THREE.Group();
      const fw = new THREE.Mesh(bikeWheelGeo, ironGrilleMat);
      fw.position.set(-0.48, 0.34, 0);
      const rw = new THREE.Mesh(bikeWheelGeo, ironGrilleMat);
      rw.position.set(0.48, 0.34, 0);
      const topTube = new THREE.Mesh(bikeTubeGeo, tealWoodMat);
      topTube.rotation.z = Math.PI / 2;
      topTube.position.set(0.02, 0.68, 0);
      const downTube = new THREE.Mesh(bikeTubeGeo, tealWoodMat);
      downTube.rotation.z = -0.82;
      downTube.position.set(-0.18, 0.52, 0);
      const seatTube = new THREE.Mesh(bikeTubeGeo, tealWoodMat);
      seatTube.rotation.z = 0.24;
      seatTube.position.set(0.18, 0.58, 0);
      const fork = new THREE.Mesh(bikeTubeGeo, tealWoodMat);
      fork.rotation.z = -0.22;
      fork.position.set(-0.4, 0.54, 0);
      const saddle = new THREE.Mesh(bikeSeatGeo, darkWoodMat);
      saddle.position.set(0.24, 0.88, 0);
      const handle = new THREE.Mesh(bikeHandleGeo, ironGrilleMat);
      handle.rotation.x = Math.PI / 2;
      handle.position.set(-0.34, 0.86, 0);
      cycle.add(fw, rw, topTube, downTube, seatTube, fork, saddle, handle);
      cycle.position.set(cx, 0.16, cz);
      cycle.rotation.y = ry;
      root.add(cycle);
    }

    // Slatted teak & wrought-iron sidewalk benches in Old Town & Market
    const seatPlankGeo = getGeo('sw_bench_plank', () => new THREE.BoxGeometry(1.85, 0.06, 0.14));
    const backPlankGeo = getGeo('sw_bench_back', () => new THREE.BoxGeometry(1.85, 0.14, 0.05));
    const legFrameGeo = getGeo('sw_bench_leg', () => new THREE.BoxGeometry(0.08, 0.42, 0.48));
    for (const [bx, bz, ry] of [
      [-6.8, -5.0, Math.PI / 2],
      [18, -5.0, 0],
    ]) {
      const bench = new THREE.Group();
      for (const lx of [-0.75, 0.75]) {
        const leg = new THREE.Mesh(legFrameGeo, ironGrilleMat);
        leg.position.set(lx, 0.21, 0);
        bench.add(leg);
      }
      for (const sz of [-0.14, 0, 0.14]) {
        const slat = new THREE.Mesh(seatPlankGeo, darkWoodMat);
        slat.position.set(0, 0.44, sz);
        bench.add(slat);
      }
      for (const by of [0.64, 0.82]) {
        const back = new THREE.Mesh(backPlankGeo, darkWoodMat);
        back.position.set(0, by, -0.22);
        back.rotation.x = -0.14;
        bench.add(back);
      }
      bench.position.set(bx, 0.16, bz);
      bench.rotation.y = ry;
      root.add(bench);
    }
  });

  // 9. Detailed Heritage Streetlamps along roads (registered with DayNightSystem)
  const lampCoords: Array<[number, number]> = [
    [-16.5, -20], [-7.5, 12], [-16.5, 32], [10, -4.5], [28, -4.5],
    [40.5, -26], [40.5, 4], [-32, -51.5], [36, -51.5], [-20, 46.5],
  ];
  const poleBaseGeo = getGeo('lamp_base', () => new THREE.CylinderGeometry(0.18, 0.24, 0.65, 8));
  const poleGeo = getGeo('lamp_pole', () => new THREE.CylinderGeometry(0.075, 0.11, 5.2, 8));
  const armGeo = getGeo('lamp_arm', () => new THREE.BoxGeometry(1.15, 0.08, 0.08));
  const hoodGeo = getGeo('lamp_hood', () => new THREE.ConeGeometry(0.28, 0.22, 10));
  const bulbGeo = getGeo('lamp_bulb', () => new THREE.SphereGeometry(0.19, 10, 8));
  const poleMat = getMat(
    'lamp_pole_mat',
    () => new THREE.MeshStandardMaterial({ color: 0x353c42, roughness: 0.42, metalness: 0.72 }),
  );

  for (const [lx, lz] of lampCoords) {
    const lampGroup = new THREE.Group();
    const base = new THREE.Mesh(poleBaseGeo, poleMat);
    base.position.y = 0.325;
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 2.6;
    const arm = new THREE.Mesh(armGeo, poleMat);
    arm.position.set(0.48, 5.15, 0);
    const hood = new THREE.Mesh(hoodGeo, poleMat);
    hood.position.set(0.95, 5.18, 0);
    const bulbMat = trackLocal(
      new THREE.MeshStandardMaterial({
        color: 0xffefc2,
        emissive: 0xffae38,
        emissiveIntensity: 0.2,
        roughness: 0.2,
      }),
    );
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(0.95, 4.98, 0);
    lampGroup.add(base, pole, arm, hood, bulb);
    lampGroup.position.set(lx, 0, lz);
    root.add(lampGroup);
    dayNight.registerLamp({ bulbMat, x: lx, z: lz });
  }

  // 10. Mission Props: Crate pickup at Kisan Farm & Clue marker near Petrol Station & Active Quest Beacon
  const crateProp = new THREE.Group();
  const crateMat = getMat(
    'crate_mat',
    () => new THREE.MeshStandardMaterial({ color: 0x9c6b3b, map: textures.woodMap, roughness: 0.85 }),
  );
  const sackMat = getMat(
    'crate_sack_mat',
    () => new THREE.MeshStandardMaterial({ color: 0xd8c39a, roughness: 0.92 }),
  );
  const c1 = new THREE.Mesh(
    getGeo('crate_box', () => new THREE.BoxGeometry(1.2, 0.9, 1.2)),
    crateMat,
  );
  c1.position.y = 0.45;
  const c2 = new THREE.Mesh(
    getGeo('crate_sack', () => new THREE.BoxGeometry(0.9, 0.7, 0.9)),
    sackMat,
  );
  c2.position.set(0.9, 0.35, 0.2);
  crateProp.add(c1, c2);
  crateProp.position.set(
    CRATE_PICKUP_POS.x,
    groundHeightAt(CRATE_PICKUP_POS.x, CRATE_PICKUP_POS.z),
    CRATE_PICKUP_POS.z,
  );
  root.add(crateProp);

  const luggage = new THREE.Mesh(
    getGeo('clue_luggage', () => new THREE.BoxGeometry(0.85, 0.55, 0.5)),
    getMat('luggage_mat', () => new THREE.MeshStandardMaterial({ color: 0x733a28, roughness: 0.7 })),
  );
  luggage.position.set(PETROL_CLUE_POS.x, 0.28, PETROL_CLUE_POS.z);
  root.add(luggage);

  // Glowing Golden Waypoint Beacon
  const questBeacon = new THREE.Group();
  const ringMat = getMat(
    'beacon_ring_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xffc845,
        emissive: 0xff9f1c,
        emissiveIntensity: 1.4,
        transparent: true,
        opacity: 0.85,
        roughness: 0.2,
      }),
  );
  const ringMesh = new THREE.Mesh(
    getGeo('beacon_ring', () => new THREE.TorusGeometry(1.2, 0.09, 10, 32)),
    ringMat,
  );
  ringMesh.rotation.x = Math.PI / 2;
  ringMesh.position.y = 0.14;
  const pillarMesh = new THREE.Mesh(
    getGeo('beacon_pillar', () => new THREE.CylinderGeometry(0.18, 0.55, 6.5, 16, 1, true)),
    getMat(
      'beacon_pillar_mat',
      () =>
        new THREE.MeshBasicMaterial({
          color: 0xffbf38,
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
    ),
  );
  pillarMesh.position.y = 3.25;
  questBeacon.add(ringMesh, pillarMesh);
  questBeacon.visible = false;
  root.add(questBeacon);

  // 11. Four-Region Braj World Chunks (Mathura New Town, Vrindavan, Gokul, Govardhan)
  const brajRegions = buildBrajRegionsWorld(assetManager, dayNight);
  root.add(brajRegions.root);

  return {
    root,
    cameraOccluders,
    templeFlag,
    questBeacon,
    crateProp,
    updateWorldSystems: (elapsedSec, playerX, playerZ, isNight, season, quality) => {
      yamunaSystem.update(elapsedSec, isNight, season);
      brajRegions.updateStreaming(playerX, playerZ, quality);
      brajRegions.updateWindsock(elapsedSec);
    },
    dispose: () => {
      yamunaSystem.dispose();
      brajRegions.dispose();
      localDisposables.forEach((d) => d.dispose());
    },
  };
}

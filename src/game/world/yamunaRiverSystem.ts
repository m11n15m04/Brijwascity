import * as THREE from 'three';
import type { SeasonalWaterLevel } from '../../config/gameConfig';
import type { AssetManager } from '../assets/AssetManager';
import type { DayNightSystem } from '../environment/dayNightSystem';
import {
  getBridgeDeckHeightAt,
  getWaterSurfaceY,
  KUSUM_SAROVAR_BASIN,
  terrainHeightOnly,
  YAMUNA_BRIDGES,
  yamunaCenterX,
  yamunaHalfWidth,
} from './brajTerrain';
import { createSignboardTexture } from './proceduralTextures';

export interface YamunaRiverSystem {
  root: THREE.Group;
  update: (elapsedSec: number, isNight: boolean, season: SeasonalWaterLevel) => void;
  dispose: () => void;
}

export function buildYamunaRiverSystem(
  assetManager: AssetManager,
  dayNight: DayNightSystem,
  terrainHalfSize: number,
): YamunaRiverSystem {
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

  // 1. Continuous Meandering Yamuna River Ribbon Geometry with depth attribute
  const segZ = 136;
  const segX = 14;
  const zMin = -terrainHalfSize;
  const zMax = terrainHalfSize;
  const riverGeo = track(new THREE.BufferGeometry());
  const positions: number[] = [];
  const uvs: number[] = [];
  const shoreDepths: number[] = [];
  const indices: number[] = [];

  for (let iz = 0; iz <= segZ; iz++) {
    const tz = iz / segZ;
    const z = zMin + tz * (zMax - zMin);
    const cx = yamunaCenterX(z);
    const hw = yamunaHalfWidth(z) + 9; // include shallow bank apron
    for (let ix = 0; ix <= segX; ix++) {
      const tx = ix / segX; // 0..1 across width
      const x = cx + (tx - 0.5) * 2 * hw;
      positions.push(x, 0, z);
      uvs.push(tx, tz * 28);
      // 0 at shoreline edges, 1 in deep central channel
      const edgeDist = 1 - Math.abs(tx - 0.5) * 2;
      shoreDepths.push(Math.pow(edgeDist, 0.7));
    }
  }
  const stride = segX + 1;
  for (let iz = 0; iz < segZ; iz++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iz * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  riverGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  riverGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  riverGeo.setAttribute('aDepth', new THREE.Float32BufferAttribute(shoreDepths, 1));
  riverGeo.setIndex(indices);
  riverGeo.computeVertexNormals();

  // Animated flowing PBR Water Material via onBeforeCompile
  const waterUniforms = {
    uTime: { value: 0 },
    uNightGlow: { value: 0 },
  };
  const waterMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x1c6573,
      roughness: 0.14,
      metalness: 0.36,
      clearcoat: 0.75,
      clearcoatRoughness: 0.12,
      transparent: true,
      opacity: 0.91,
    }),
  );
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.uniforms.uNightGlow = waterUniforms.uNightGlow;
    shader.vertexShader =
      `
      uniform float uTime;
      attribute float aDepth;
      varying float vDepth;
      varying vec3 vWaterWorld;
      ` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vDepth = aDepth;
      float waveA = sin(position.z * 0.14 - uTime * 1.9 + position.x * 0.25) * 0.045;
      float waveB = cos(position.x * 0.38 + position.z * 0.09 + uTime * 1.35) * 0.025;
      transformed.y += (waveA + waveB) * (0.35 + aDepth * 0.65);
      vWaterWorld = transformed;
      `,
    );
    shader.fragmentShader =
      `
      uniform float uTime;
      uniform float uNightGlow;
      varying float vDepth;
      varying vec3 vWaterWorld;
      ` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      float ripple1 = sin(vWaterWorld.z * 0.65 - uTime * 2.2 + sin(vWaterWorld.x * 0.5) * 1.4);
      float ripple2 = cos(vWaterWorld.x * 0.9 - vWaterWorld.z * 0.35 + uTime * 1.6);
      float foamBand = smoothstep(0.32, 0.02, vDepth) * (0.45 + 0.55 * abs(ripple1));
      vec3 shallowCol = vec3(0.24, 0.56, 0.58);
      vec3 deepCol = vec3(0.08, 0.28, 0.38);
      vec3 waterCol = mix(shallowCol, deepCol, clamp(vDepth * 1.15, 0.0, 1.0));
      waterCol += vec3(0.04, 0.06, 0.07) * (ripple1 * ripple2);
      waterCol = mix(waterCol, vec3(0.76, 0.87, 0.88), foamBand * 0.38);
      // Warm evening diya & ghat shimmer
      float shimmer = max(0.0, sin(vWaterWorld.z * 0.8 - uTime * 3.1) * cos(vWaterWorld.x * 1.1 + uTime));
      waterCol += vec3(0.45, 0.26, 0.08) * shimmer * uNightGlow * 0.32;
      diffuseColor.rgb = waterCol;
      `,
    );
  };

  const riverMesh = new THREE.Mesh(riverGeo, waterMat);
  riverMesh.position.y = getWaterSurfaceY('normal');
  riverMesh.receiveShadow = true;
  root.add(riverMesh);

  // Kusum Sarovar Sunken Tank Water Plane (Govardhan)
  const sarovarGeo = track(new THREE.PlaneGeometry(40, 40, 18, 18));
  sarovarGeo.rotateX(-Math.PI / 2);
  const sarovarDepths = new Float32Array(sarovarGeo.attributes.position.count);
  sarovarDepths.fill(0.75);
  sarovarGeo.setAttribute('aDepth', new THREE.BufferAttribute(sarovarDepths, 1));
  const sarovarWater = new THREE.Mesh(sarovarGeo, waterMat);
  sarovarWater.position.set(KUSUM_SAROVAR_BASIN.centerX, -0.58, KUSUM_SAROVAR_BASIN.centerZ);
  root.add(sarovarWater);

  // 2. Stepped Sandstone Ghats (Vishram Ghat, Keshi Ghat, Gokul East Ghat) + Warning Signs
  const ghatStoneMat = getMat(
    'ghat_stone_mat',
    () => new THREE.MeshStandardMaterial({ color: 0xc98a5e, roughness: 0.78, metalness: 0.04 }),
  );
  const ghatTrimMat = getMat(
    'ghat_trim_mat',
    () => new THREE.MeshStandardMaterial({ color: 0xe6b645, roughness: 0.32, metalness: 0.65 }),
  );
  const diyaMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffe6a3,
      emissive: 0xff9a28,
      emissiveIntensity: 0.4,
      roughness: 0.2,
    }),
  );

  const ghatConfigs: Array<{ x: number; z: number; dirX: number; label: string }> = [
    { x: 108, z: -18, dirX: 1, label: 'Vishram Ghat' },
    { x: 105, z: -320, dirX: 1, label: 'Keshi Ghat' },
    { x: 162, z: 12, dirX: -1, label: 'Gokul Ghat' },
  ];

  const stepGeo = getGeo('ghat_step', () => new THREE.BoxGeometry(2.2, 0.32, 24));
  const pillarGeo = getGeo('ghat_pillar', () => new THREE.CylinderGeometry(0.22, 0.26, 3.2, 8));
  const domeGeo = getGeo('ghat_dome', () => new THREE.SphereGeometry(0.95, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55));
  const diyaGeo = getGeo('ghat_diya', () => new THREE.SphereGeometry(0.18, 8, 6));

  for (const ghat of ghatConfigs) {
    const gGroup = new THREE.Group();
    // 6 descending steps into river water
    for (let s = 0; s < 6; s++) {
      const step = new THREE.Mesh(stepGeo, ghatStoneMat);
      step.position.set(ghat.x + ghat.dirX * s * 1.85, 0.25 - s * 0.3, ghat.z);
      step.receiveShadow = true;
      step.castShadow = true;
      gGroup.add(step);
    }
    // Twin riverfront chhatris with night lanterns
    for (const dz of [-10.5, 10.5]) {
      const chhatri = new THREE.Group();
      for (const px of [-0.8, 0.8]) {
        for (const pz of [-0.8, 0.8]) {
          const p = new THREE.Mesh(pillarGeo, ghatStoneMat);
          p.position.set(px, 1.6, pz);
          chhatri.add(p);
        }
      }
      const dome = new THREE.Mesh(domeGeo, ghatTrimMat);
      dome.position.y = 3.2;
      const lamp = new THREE.Mesh(diyaGeo, diyaMat);
      lamp.position.y = 2.85;
      chhatri.add(dome, lamp);
      chhatri.position.set(ghat.x - ghat.dirX * 1.2, 0.3, ghat.z + dz);
      gGroup.add(chhatri);
      dayNight.registerLamp({ bulbMat: diyaMat, x: ghat.x, z: ghat.z + dz });
    }

    // Wooden boat jetty extending cleanly over shallow water
    const jetty = new THREE.Mesh(
      getGeo('boat_jetty', () => new THREE.BoxGeometry(7.2, 0.25, 3.2)),
      getMat('jetty_wood_mat', () => new THREE.MeshStandardMaterial({ color: 0x6e4726, roughness: 0.82 })),
    );
    jetty.position.set(ghat.x + ghat.dirX * 8.5, 0.15, ghat.z + 4.5);
    jetty.castShadow = true;
    gGroup.add(jetty);

    // Safe Deep-Water Warning Signboard
    const warnTex = track(
      createSignboardTexture(`${ghat.label.toUpperCase()} · DEEP WATER BEYOND STEPS`, '#9e2a20', '#fff7e6', '#ffd06b'),
    );
    const warnSign = new THREE.Mesh(
      getGeo('warn_board', () => new THREE.BoxGeometry(0.14, 0.85, 2.4)),
      track(new THREE.MeshStandardMaterial({ map: warnTex, roughness: 0.5 })),
    );
    warnSign.position.set(ghat.x + ghat.dirX * 2.2, 1.55, ghat.z - 8.2);
    const warnPost = new THREE.Mesh(
      getGeo('warn_post', () => new THREE.CylinderGeometry(0.06, 0.06, 1.6, 6)),
      ghatStoneMat,
    );
    warnPost.position.set(ghat.x + ghat.dirX * 2.2, 0.8, ghat.z - 8.2);
    gGroup.add(warnSign, warnPost);

    root.add(gGroup);
  }

  // 3. Elevated Yamuna Bridges (Matching exact getBridgeDeckHeightAt geometry!)
  const bridgeAsphaltMat = getMat(
    'bridge_asphalt_mat',
    () => new THREE.MeshStandardMaterial({ color: 0x3a3d45, roughness: 0.86, metalness: 0.04 }),
  );
  const bridgeRailMat = getMat(
    'bridge_rail_mat',
    () => new THREE.MeshStandardMaterial({ color: 0xd9c29c, roughness: 0.72 }),
  );
  const bridgePierMat = getMat(
    'bridge_pier_mat',
    () => new THREE.MeshStandardMaterial({ color: 0x7d766b, roughness: 0.88 }),
  );

  for (const br of YAMUNA_BRIDGES) {
    const spanLen = br.xEnd - br.xStart;
    const widthZ = br.halfWidthZ * 2;
    const centerX = (br.xStart + br.xEnd) * 0.5;

    // Main horizontal deck
    const deck = new THREE.Mesh(
      track(new THREE.BoxGeometry(spanLen, 0.45, widthZ)),
      bridgeAsphaltMat,
    );
    deck.position.set(centerX, br.deckY - 0.22, br.zCenter);
    deck.receiveShadow = true;
    deck.castShadow = true;
    root.add(deck);

    // Side parapet railings
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(
        track(new THREE.BoxGeometry(spanLen, 0.95, 0.35)),
        bridgeRailMat,
      );
      rail.position.set(centerX, br.deckY + 0.45, br.zCenter + side * (br.halfWidthZ - 0.2));
      rail.castShadow = true;
      root.add(rail);
    }

    // Approach ramps built as finely segmented strips matching getBridgeDeckHeightAt
    for (const isWest of [true, false]) {
      const segs = 8;
      const startX = isWest ? br.xStart - br.rampLen : br.xEnd;
      const segW = br.rampLen / segs;
      for (let s = 0; s < segs; s++) {
        const x0 = startX + s * segW;
        const x1 = x0 + segW;
        const y0 = getBridgeDeckHeightAt(x0 + 0.01, br.zCenter) ?? terrainHeightOnly(x0, br.zCenter);
        const y1 = getBridgeDeckHeightAt(x1 - 0.01, br.zCenter) ?? terrainHeightOnly(x1, br.zCenter);
        const dy = y1 - y0;
        const hypo = Math.hypot(segW, dy);
        const rampSeg = new THREE.Mesh(
          track(new THREE.BoxGeometry(hypo + 0.08, 0.38, widthZ)),
          bridgeAsphaltMat,
        );
        rampSeg.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5 - 0.19, br.zCenter);
        rampSeg.rotation.z = Math.atan2(dy, segW);
        rampSeg.receiveShadow = true;
        root.add(rampSeg);
      }
    }

    // River piers descending cleanly to -3.8m riverbed
    const pierGeo = getGeo('bridge_pier_geo', () => new THREE.CylinderGeometry(0.95, 1.25, 7.2, 10));
    for (let px = br.xStart + 10; px <= br.xEnd - 10; px += 19) {
      for (const pzOff of [-br.halfWidthZ * 0.55, br.halfWidthZ * 0.55]) {
        const pier = new THREE.Mesh(pierGeo, bridgePierMat);
        pier.position.set(px, br.deckY - 3.8, br.zCenter + pzOff);
        pier.castShadow = true;
        root.add(pier);
      }
    }
  }

  let currentSeason: SeasonalWaterLevel = 'normal';
  let currentWaterY = getWaterSurfaceY('normal');

  return {
    root,
    update: (elapsedSec, isNight, season) => {
      waterUniforms.uTime.value = elapsedSec;
      waterUniforms.uNightGlow.value = isNight ? 1.0 : 0.15;
      diyaMat.emissiveIntensity = isNight ? 1.9 : 0.35;

      if (season !== currentSeason) {
        currentSeason = season;
      }
      const targetY = getWaterSurfaceY(currentSeason);
      currentWaterY += (targetY - currentWaterY) * 0.08;
      riverMesh.position.y = currentWaterY;
      sarovarWater.position.y = currentWaterY + 0.05;
    },
    dispose: () => {
      localDisposables.forEach((d) => d.dispose());
    },
  };
}

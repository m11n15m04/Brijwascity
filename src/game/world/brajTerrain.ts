import type { DistrictId, RegionId, SeasonalWaterLevel } from '../../config/gameConfig';

export interface BridgeSpan {
  id: string;
  name: string;
  zCenter: number;
  halfWidthZ: number;
  xStart: number;
  xEnd: number;
  rampLen: number;
  deckY: number;
}

export interface SacredZone {
  id: string;
  name: string;
  region: RegionId;
  x: number;
  z: number;
  radius: number;
}

export const BRAJ_WORLD_BOUNDS = {
  playableHalfSize: 620,
  terrainHalfSize: 720,
};

export const YAMUNA_BRIDGES: BridgeSpan[] = [
  {
    id: 'bridge_nh19_gokul',
    name: 'NH-19 Mathura–Gokul Bridge',
    zCenter: -58,
    halfWidthZ: 6.5,
    xStart: 96,
    xEnd: 174,
    rampLen: 18,
    deckY: 3.2,
  },
  {
    id: 'bridge_south_gokul',
    name: 'Vishram–Gokul South Bridge',
    zCenter: 62,
    halfWidthZ: 5.5,
    xStart: 100,
    xEnd: 178,
    rampLen: 18,
    deckY: 2.8,
  },
  {
    id: 'bridge_vrindavan_keshi',
    name: 'Keshi Ghat Foot & Cycle Bridge',
    zCenter: -320,
    halfWidthZ: 4.2,
    xStart: 98,
    xEnd: 176,
    rampLen: 16,
    deckY: 2.9,
  },
];

export const SACRED_ZONES: SacredZone[] = [
  { id: 'sacred_krishna_mandir', name: 'Shri Krishna Mandir Precinct', region: 'mathura', x: 0, z: -28, radius: 18 },
  { id: 'sacred_banke_bihari', name: 'Banke Bihari Temple Precinct', region: 'vrindavan', x: -24, z: -310, radius: 26 },
  { id: 'sacred_prem_mandir', name: 'Prem Mandir Courtyard', region: 'vrindavan', x: -95, z: -260, radius: 32 },
  { id: 'sacred_keshi_ghat', name: 'Keshi Ghat Aarti Courtyard', region: 'vrindavan', x: 100, z: -320, radius: 20 },
  { id: 'sacred_raman_reti', name: 'Raman Reti Sanctuary', region: 'gokul', x: 340, z: -120, radius: 28 },
  { id: 'sacred_gokul_mandir', name: 'Gokul Thakurji Mandir', region: 'gokul', x: 265, z: -18, radius: 20 },
  { id: 'sacred_daan_ghati', name: 'Daan Ghati Temple Precinct', region: 'govardhan', x: -262, z: 12, radius: 22 },
  { id: 'sacred_kusum_sarovar', name: 'Kusum Sarovar Heritage Tank', region: 'govardhan', x: -360, z: -175, radius: 32 },
];

export const GOVARDHAN_HILL = {
  centerX: -365,
  centerZ: -18,
  radiusX: 98,
  radiusZ: 112,
  peakHeight: 24.5,
  parikramaInnerR: 118,
  parikramaOuterR: 144,
};

export const KUSUM_SAROVAR_BASIN = {
  centerX: -360,
  centerZ: -175,
  halfSize: 22,
};

export const GOKUL_AIRSTRIP = {
  centerX: 430,
  centerZ: 165,
  halfLenX: 92,
  halfWidthZ: 20,
};

/**
 * Continuous meandering Yamuna River centerline from Vrindavan (-720) past Mathura & Gokul (+720).
 * Keeps Mathura town (-85..85) cleanly on the west bank and eastern Yamuna around x ~ 125..140.
 */
export function yamunaCenterX(z: number): number {
  return 134 + Math.sin(z * 0.0085) * 14 + Math.cos(z * 0.0035) * 6;
}

export function yamunaHalfWidth(z: number): number {
  return 24 + Math.sin(z * 0.014) * 3;
}

export function getWaterSurfaceY(season: SeasonalWaterLevel = 'normal'): number {
  if (season === 'monsoon_high') return -0.2;
  if (season === 'low_season') return -1.15;
  return -0.65;
}

/**
 * Returns the elevated bridge deck / approach ramp Y coordinate if (x, z) lies on any bridge span.
 */
export function getBridgeDeckHeightAt(x: number, z: number): number | null {
  for (let i = 0; i < YAMUNA_BRIDGES.length; i++) {
    const b = YAMUNA_BRIDGES[i];
    if (Math.abs(z - b.zCenter) > b.halfWidthZ) continue;
    if (x >= b.xStart && x <= b.xEnd) {
      return b.deckY;
    }
    if (x >= b.xStart - b.rampLen && x < b.xStart) {
      const t = (x - (b.xStart - b.rampLen)) / b.rampLen;
      const base = terrainHeightOnly(b.xStart - b.rampLen, z);
      return base + (b.deckY - base) * (t * t * (3 - 2 * t));
    }
    if (x > b.xEnd && x <= b.xEnd + b.rampLen) {
      const t = 1 - (x - b.xEnd) / b.rampLen;
      const base = terrainHeightOnly(b.xEnd + b.rampLen, z);
      return base + (b.deckY - base) * (t * t * (3 - 2 * t));
    }
  }
  return null;
}

/**
 * Raw natural ground & hill/riverbed height (excluding elevated bridge decks).
 */
export function terrainHeightOnly(x: number, z: number): number {
  // 1. Preserve original Mathura town basin (-85..85) at exact y=0
  const distFromMathuraCore = Math.max(Math.abs(x) - 82, Math.abs(z) - 82, 0);
  if (distFromMathuraCore <= 0) return 0;

  let height = 0;

  // Gentle macro countryside undulation outside Mathura core
  const blend = Math.min(distFromMathuraCore / 42, 1);
  const gentleNoise =
    Math.sin(x * 0.032) * Math.cos(z * 0.028) * 1.15 +
    Math.sin((x + z) * 0.018) * 0.75 +
    0.35;
  height = blend * Math.max(-0.4, gentleNoise);

  // Flatten Mathura New Town & Railway Station terrace
  if (x >= -170 && x <= -55 && z >= 25 && z <= 145) {
    height = 0.05;
  }

  // Flatten Vrindavan sacred town & temple districts so marble courtyards sit flush
  if (x >= -190 && x <= 104 && z >= -480 && z <= -150) {
    height = 0.25;
  }

  // Flatten Gokul village plaza, Raman Reti & Airstrip pads
  if (x >= 190 && x <= 385 && z >= -160 && z <= 110) {
    height = Math.min(height, 0.35);
  }
  if (
    Math.abs(x - GOKUL_AIRSTRIP.centerX) <= GOKUL_AIRSTRIP.halfLenX + 18 &&
    Math.abs(z - GOKUL_AIRSTRIP.centerZ) <= GOKUL_AIRSTRIP.halfWidthZ + 18
  ) {
    height = 0.4;
  }

  // 2. Govardhan Hill organic rocky ridge + graded Parikrama ring road + Kusum Sarovar sunken basin
  const gx = (x - GOVARDHAN_HILL.centerX) / GOVARDHAN_HILL.radiusX;
  const gz = (z - GOVARDHAN_HILL.centerZ) / GOVARDHAN_HILL.radiusZ;
  const gDistNorm = Math.hypot(gx, gz);
  const radialMeters = Math.hypot(x - GOVARDHAN_HILL.centerX, z - GOVARDHAN_HILL.centerZ);

  if (gDistNorm < 1.0) {
    const dome = Math.pow(1 - gDistNorm * gDistNorm, 1.35);
    const rockyRidges =
      1.0 +
      0.22 * Math.sin(x * 0.075 + z * 0.04) +
      0.16 * Math.cos(z * 0.09 - x * 0.05) +
      0.12 * Math.sin(radialMeters * 0.14);
    const hillY = GOVARDHAN_HILL.peakHeight * dome * Math.max(0.6, rockyRidges);
    height = Math.max(height, hillY + 0.35);
  } else if (
    radialMeters >= GOVARDHAN_HILL.parikramaInnerR &&
    radialMeters <= GOVARDHAN_HILL.parikramaOuterR + 14
  ) {
    // Smoothly graded Parikrama pilgrimage loop around Govardhan Hill
    height = 0.35;
  }

  // Kusum Sarovar stepped sacred water tank
  const kdx = Math.abs(x - KUSUM_SAROVAR_BASIN.centerX);
  const kdz = Math.abs(z - KUSUM_SAROVAR_BASIN.centerZ);
  const kMax = Math.max(kdx, kdz);
  if (kMax < KUSUM_SAROVAR_BASIN.halfSize + 10) {
    if (kMax < KUSUM_SAROVAR_BASIN.halfSize - 3) {
      height = -1.75; // Deep water tank
    } else if (kMax < KUSUM_SAROVAR_BASIN.halfSize) {
      height = -0.55; // Descending stone steps
    } else {
      height = 0.4; // Sandstone rim terrace
    }
  }

  // 3. Continuous Yamuna River Channel (bank -> shallow -> deep channel)
  const rCenter = yamunaCenterX(z);
  const rHalfW = yamunaHalfWidth(z);
  const bankMargin = 14;
  const distFromCenter = Math.abs(x - rCenter);
  if (distFromCenter < rHalfW + bankMargin) {
    const t = Math.max(0, Math.min(1, 1 - distFromCenter / (rHalfW + bankMargin)));
    // Smooth profile down to -3.1m in center channel
    const channelFactor = t * t * (3 - 2 * t);
    const bedY = 0.25 - channelFactor * 3.35;
    height = Math.min(height, bedY);
  }

  // Flatten Vishram Ghat & Keshi Ghat approach aprons cleanly on the West bank
  if (x >= 94 && x <= 112 && Math.abs(z + 18) <= 14) {
    height = Math.max(height, 0.25);
  }
  if (x >= 94 && x <= 112 && Math.abs(z + 320) <= 16) {
    height = Math.max(height, 0.3);
  }

  return height;
}

/**
 * Walkable/drivable surface elevation at (x, z) including bridges over the Yamuna River.
 */
export function groundHeightAt(x: number, z: number): number {
  const bridgeY = getBridgeDeckHeightAt(x, z);
  if (bridgeY !== null) {
    return bridgeY;
  }
  return terrainHeightOnly(x, z);
}

/**
 * Water depth (> 0 inside river or Kusum Sarovar, 0 on dry land or bridge decks).
 */
export function getWaterDepthAt(
  x: number,
  z: number,
  season: SeasonalWaterLevel = 'normal',
): number {
  if (getBridgeDeckHeightAt(x, z) !== null) return 0;
  const surfaceY = getWaterSurfaceY(season);
  const bedY = terrainHeightOnly(x, z);
  return Math.max(0, surfaceY - bedY);
}

export function isInDeepWater(
  x: number,
  z: number,
  season: SeasonalWaterLevel = 'normal',
): boolean {
  return getWaterDepthAt(x, z, season) > 1.15;
}

export function isInSacredZone(x: number, z: number): SacredZone | null {
  for (let i = 0; i < SACRED_ZONES.length; i++) {
    const zone = SACRED_ZONES[i];
    if (Math.hypot(x - zone.x, z - zone.z) <= zone.radius) {
      return zone;
    }
  }
  return null;
}

export function getRegionAt(x: number, z: number): RegionId {
  if (z <= -145 && x < 145) return 'vrindavan';
  if (x >= 145) return 'gokul';
  if (x <= -175) return 'govardhan';
  return 'mathura';
}

export function getDistrictAt(x: number, z: number): DistrictId {
  if (z <= -145 && x < 145) {
    if (x >= 72) return 'vrindavan_ghat';
    return 'vrindavan_temples';
  }
  if (x >= 145) {
    return 'gokul_village';
  }
  if (x <= -175) {
    const radial = Math.hypot(x - GOVARDHAN_HILL.centerX, z - GOVARDHAN_HILL.centerZ);
    if (radial < GOVARDHAN_HILL.parikramaInnerR) return 'govardhan_hill';
    return 'govardhan_parikrama';
  }

  // Preserve original Mathura districts & add Mathura New Town
  if (z < -48 && z > -86 && x > -90 && x < 90) return 'highway';
  if (x <= -56 && z >= 24 && x > -175 && z <= 148) return 'mathura_newtown';
  if (x > 60 || z > 72 || z < -86 || x < -65) return 'countryside';
  if (z >= 24) return 'residential';
  if (x >= 18) return 'market';
  return 'old_town';
}

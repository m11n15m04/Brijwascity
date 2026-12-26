import type { DistrictId, SeasonalWaterLevel } from '../../config/gameConfig';
import type { BuildingCollider } from '../../config/worldData';
import {
  getDistrictAt as getBrajDistrictAt,
  getRegionAt,
  groundHeightAt as brajGroundHeightAt,
  isInDeepWater,
} from '../world/brajTerrain';

export interface Vec2 {
  x: number;
  z: number;
}

export interface CircleCollider {
  x: number;
  z: number;
  radius: number;
}

export interface BoxObstacle {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
}

/**
 * Deterministic terrain elevation at any (x, z) world coordinate across all 4 Braj regions.
 * Town basin (-85..85) remains flat & paved; bridges span the Yamuna; Govardhan Hill rises organically.
 */
export function groundHeightAt(x: number, z: number): number {
  return brajGroundHeightAt(x, z);
}

export function getDistrictAt(x: number, z: number): DistrictId {
  return getBrajDistrictAt(x, z);
}

export { getRegionAt };

export function buildingsToBoxObstacles(buildings: BuildingCollider[]): BoxObstacle[] {
  return buildings.map((b) => {
    const facing = b.facing ?? 0;
    const cosF = Math.abs(Math.cos(facing));
    const sinF = Math.abs(Math.sin(facing));
    return {
      x: b.x,
      z: b.z,
      halfW: (cosF * b.width + sinF * b.depth) * 0.5,
      halfD: (sinF * b.width + cosF * b.depth) * 0.5,
    };
  });
}

/**
 * Resolves a moving circle (player or vehicle) against static AABB obstacles and world bounds.
 * Optionally guards against entering dangerous deep water on foot or in land vehicles.
 */
export function resolveCircleObstacles(
  x: number,
  z: number,
  radius: number,
  obstacles: readonly BoxObstacle[],
  worldHalfLimit: number,
  waterGuard?: {
    prevX: number;
    prevZ: number;
    season: SeasonalWaterLevel;
    allowWater?: boolean;
  },
): { x: number; z: number; collided: boolean; waterBlocked?: boolean } {
  let rx = x;
  let rz = z;
  let collided = false;
  let waterBlocked = false;

  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    const minX = ob.x - ob.halfW;
    const maxX = ob.x + ob.halfW;
    const minZ = ob.z - ob.halfD;
    const maxZ = ob.z + ob.halfD;

    const closestX = Math.max(minX, Math.min(rx, maxX));
    const closestZ = Math.max(minZ, Math.min(rz, maxZ));

    const dx = rx - closestX;
    const dz = rz - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      collided = true;
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        rx += (dx / dist) * push;
        rz += (dz / dist) * push;
      } else {
        const penLeft = Math.abs(rx - minX);
        const penRight = Math.abs(maxX - rx);
        const penTop = Math.abs(rz - minZ);
        const penBottom = Math.abs(maxZ - rz);
        const minPen = Math.min(penLeft, penRight, penTop, penBottom);
        if (minPen === penLeft) rx = minX - radius;
        else if (minPen === penRight) rx = maxX + radius;
        else if (minPen === penTop) rz = minZ - radius;
        else rz = maxZ + radius;
      }
    }
  }

  // Safe boundary check against deep Yamuna water or Kusum Sarovar for pedestrians / land vehicles
  if (waterGuard && !waterGuard.allowWater && isInDeepWater(rx, rz, waterGuard.season)) {
    waterBlocked = true;
    collided = true;
    // Slide along X or Z if only one axis entered water; otherwise revert cleanly
    if (!isInDeepWater(waterGuard.prevX, rz, waterGuard.season)) {
      rx = waterGuard.prevX;
    } else if (!isInDeepWater(rx, waterGuard.prevZ, waterGuard.season)) {
      rz = waterGuard.prevZ;
    } else {
      rx = waterGuard.prevX;
      rz = waterGuard.prevZ;
    }
  }

  const limit = worldHalfLimit - radius;
  if (rx < -limit) {
    rx = -limit;
    collided = true;
  } else if (rx > limit) {
    rx = limit;
    collided = true;
  }
  if (rz < -limit) {
    rz = -limit;
    collided = true;
  } else if (rz > limit) {
    rz = limit;
    collided = true;
  }

  return { x: rx, z: rz, collided, waterBlocked };
}

export function distance2D(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(bx - ax, bz - az);
}

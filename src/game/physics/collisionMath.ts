import type { DistrictId } from '../../config/gameConfig';
import type { BuildingCollider } from '../../config/worldData';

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
 * Deterministic terrain elevation at any (x, z) world coordinate.
 * Town basin (-85..85) is flat & paved; outer countryside rolls gently.
 */
export function groundHeightAt(x: number, z: number): number {
  const distFromTown = Math.max(Math.abs(x) - 82, Math.abs(z) - 82, 0);
  if (distFromTown <= 0) return 0;
  const blend = Math.min(distFromTown / 40, 1);
  const hills =
    Math.sin(x * 0.045) * Math.cos(z * 0.04) * 1.6 +
    Math.sin((x + z) * 0.025) * 1.1 +
    0.55;
  // Keep eastern river channel depressed
  const riverDip = x > 105 && x < 145 ? -Math.sin(((x - 105) / 40) * Math.PI) * 2.2 : 0;
  return blend * Math.max(-1.8, hills) + riverDip;
}

export function getDistrictAt(x: number, z: number): DistrictId {
  if (z < -48 && z > -86 && x > -90 && x < 90) return 'highway';
  if (x > 60 || z > 72 || z < -86 || x < -65) return 'countryside';
  if (z >= 24) return 'residential';
  if (x >= 18) return 'market';
  return 'old_town';
}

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
 * Returns corrected (x, z) and whether a collision occurred.
 */
export function resolveCircleObstacles(
  x: number,
  z: number,
  radius: number,
  obstacles: BoxObstacle[],
  worldHalfLimit: number,
): { x: number; z: number; collided: boolean } {
  let rx = x;
  let rz = z;
  let collided = false;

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
        // Inside box center fallback: push along shallowest axis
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

  return { x: rx, z: rz, collided };
}

export function distance2D(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(bx - ax, bz - az);
}

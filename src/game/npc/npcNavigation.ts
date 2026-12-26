import { resolveCircleObstacles, type BoxObstacle } from '../physics/collisionMath';
import type { NpcNavigationContext } from './npcTypes';

export interface SteerNpcResult {
  x: number;
  z: number;
  dx: number;
  dz: number;
  movedDist: number;
  avoidedObstacle: boolean;
}

const NPC_BODY_RADIUS = 0.44;
const VEHICLE_AVOID_RADIUS = 2.45;
const PEER_SEPARATION_RADIUS = 1.1;

/**
 * Advances a pedestrian toward (targetX, targetZ) while cleanly steering around
 * nearby parked/moving vehicles, fellow pedestrians, and building colliders.
 */
export function steerNpcToward(params: {
  x: number;
  z: number;
  targetX: number;
  targetZ: number;
  evadeX?: number;
  evadeZ?: number;
  speed: number;
  dt: number;
  npcId: string;
  worldHalfSize: number;
  context: NpcNavigationContext;
}): SteerNpcResult {
  const {
    x,
    z,
    targetX,
    targetZ,
    evadeX = 0,
    evadeZ = 0,
    speed,
    dt,
    npcId,
    worldHalfSize,
    context,
  } = params;

  if (dt <= 0) {
    return { x, z, dx: 0, dz: 0, movedDist: 0, avoidedObstacle: false };
  }

  let desiredX = targetX - x + evadeX;
  let desiredZ = targetZ - z + evadeZ;
  const rawDist = Math.hypot(desiredX, desiredZ);

  if (rawDist > 0.05) {
    desiredX /= rawDist;
    desiredZ /= rawDist;
  } else {
    desiredX = 0;
    desiredZ = 0;
  }

  // Repel gently from nearby vehicles
  let avoidX = 0;
  let avoidZ = 0;
  let avoidedObstacle = false;

  for (let i = 0; i < context.vehicles.length; i++) {
    const v = context.vehicles[i];
    const vx = x - v.x;
    const vz = z - v.z;
    const vd = Math.hypot(vx, vz);
    if (vd < VEHICLE_AVOID_RADIUS && vd > 0.001) {
      const push = ((VEHICLE_AVOID_RADIUS - vd) / VEHICLE_AVOID_RADIUS) * 2.1;
      avoidX += (vx / vd) * push;
      avoidZ += (vz / vd) * push;
      avoidedObstacle = true;
    }
  }

  // Repel gently from fellow pedestrians
  for (let i = 0; i < context.otherNpcs.length; i++) {
    const p = context.otherNpcs[i];
    if (p.id === npcId) continue;
    const px = x - p.x;
    const pz = z - p.z;
    const pd = Math.hypot(px, pz);
    if (pd < PEER_SEPARATION_RADIUS && pd > 0.001) {
      const push = ((PEER_SEPARATION_RADIUS - pd) / PEER_SEPARATION_RADIUS) * 1.35;
      avoidX += (px / pd) * push;
      avoidZ += (pz / pd) * push;
    }
  }

  // Also check look-ahead probe for buildings so NPC steers smoothly along walls instead of pinning
  const probeX = x + desiredX * 1.15;
  const probeZ = z + desiredZ * 1.15;
  for (let i = 0; i < context.obstacles.length; i++) {
    const ob: BoxObstacle = context.obstacles[i];
    if (
      Math.abs(probeX - ob.x) < ob.halfW + NPC_BODY_RADIUS + 0.35 &&
      Math.abs(probeZ - ob.z) < ob.halfD + NPC_BODY_RADIUS + 0.35
    ) {
      const ox = x - ob.x;
      const oz = z - ob.z;
      const od = Math.hypot(ox, oz) || 1;
      // Tangential slide around wall
      avoidX += (ox / od) * 1.4 - (oz / od) * 0.7;
      avoidZ += (oz / od) * 1.4 + (ox / od) * 0.7;
      avoidedObstacle = true;
    }
  }

  let dirX = desiredX + avoidX;
  let dirZ = desiredZ + avoidZ;
  const dirMag = Math.hypot(dirX, dirZ);

  if (dirMag < 0.01) {
    return { x, z, dx: 0, dz: 0, movedDist: 0, avoidedObstacle };
  }

  dirX /= dirMag;
  dirZ /= dirMag;

  const maxStep = Math.max(0.01, speed) * dt;
  const moveStep = rawDist > 0.05 ? Math.min(rawDist, maxStep) : Math.min(0.8 * dt, maxStep);
  const candX = x + dirX * moveStep;
  const candZ = z + dirZ * moveStep;

  const resolved = resolveCircleObstacles(
    candX,
    candZ,
    NPC_BODY_RADIUS,
    context.obstacles,
    worldHalfSize,
    { prevX: x, prevZ: z, season: 'normal', allowWater: false },
  );

  const dx = resolved.x - x;
  const dz = resolved.z - z;
  return {
    x: resolved.x,
    z: resolved.z,
    dx,
    dz,
    movedDist: Math.hypot(dx, dz),
    avoidedObstacle: avoidedObstacle || resolved.collided,
  };
}

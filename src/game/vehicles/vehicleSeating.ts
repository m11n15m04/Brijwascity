import type { SeasonalWaterLevel } from '../../config/gameConfig';
import {
  resolveCircleObstacles,
  type BoxObstacle,
} from '../physics/collisionMath';
import { isInDeepWater } from '../world/brajTerrain';

export type RiderPostureType =
  | 'motorcycle'
  | 'scooter'
  | 'bicycle'
  | 'cycle_rickshaw'
  | 'hand_cart'
  | 'rickshaw_cab'
  | 'car_driver'
  | 'boat_pilot'
  | 'aircraft_pilot';

export interface RiderSeatConfig {
  /** Local attachment coordinates inside the vehicle chassis/group */
  localPos: { x: number; y: number; z: number };
  /** Vehicle local forward direction ('-z' for motorcycle/tractor, '+z' for fleet vehicles) */
  forwardAxis: '+z' | '-z';
  /** Local yaw applied to riderSeat so the -Z-facing player rig aligns with vehicle forward */
  localYaw: number;
  posture: RiderPostureType;
  /** Lateral clearance from vehicle center when dismounting */
  exitSideClearance: number;
  /** Minimum clearance from vehicle center so dismounting never places rider inside/under vehicle */
  vehicleCollisionRadius: number;
}

export const VEHICLE_SEAT_CONFIGS: Record<string, RiderSeatConfig> = {
  // Legacy MotorcycleController (-Z forward)
  rajdoot_350: {
    localPos: { x: 0, y: 0.945, z: 0.18 },
    forwardAxis: '-z',
    localYaw: 0,
    posture: 'motorcycle',
    exitSideClearance: 1.25,
    vehicleCollisionRadius: 0.9,
  },
  chambal_cruiser: {
    localPos: { x: 0, y: 0.945, z: 0.2 },
    forwardAxis: '-z',
    localYaw: 0,
    posture: 'motorcycle',
    exitSideClearance: 1.25,
    vehicleCollisionRadius: 0.95,
  },
  // Legacy TractorController (-Z forward)
  swaraj_tractor: {
    localPos: { x: 0, y: 1.4, z: 0.56 },
    forwardAxis: '-z',
    localYaw: 0,
    posture: 'car_driver',
    exitSideClearance: 1.9,
    vehicleCollisionRadius: 1.35,
  },

  // Fleet Two-Wheelers (+Z forward -> localYaw = Math.PI)
  desi_bicycle: {
    localPos: { x: 0, y: 0.99, z: -0.18 },
    forwardAxis: '+z',
    localYaw: Math.PI,
    posture: 'bicycle',
    exitSideClearance: 1.2,
    vehicleCollisionRadius: 0.85,
  },
  braj_scooty: {
    localPos: { x: 0, y: 0.89, z: -0.18 },
    forwardAxis: '+z',
    localYaw: Math.PI,
    posture: 'scooter',
    exitSideClearance: 1.2,
    vehicleCollisionRadius: 0.85,
  },
  chetan_scooter: {
    localPos: { x: 0, y: 0.89, z: -0.18 },
    forwardAxis: '+z',
    localYaw: Math.PI,
    posture: 'scooter',
    exitSideClearance: 1.2,
    vehicleCollisionRadius: 0.85,
  },

  // Fleet Three-Wheelers (+Z forward -> localYaw = Math.PI)
  e_rickshaw: {
    localPos: { x: 0, y: 0.87, z: 0.22 },
    forwardAxis: '+z',
    localYaw: Math.PI,
    posture: 'rickshaw_cab',
    exitSideClearance: 1.55,
    vehicleCollisionRadius: 1.15,
  },
  cycle_rickshaw: {
    localPos: { x: 0, y: 0.95, z: 0.14 },
    forwardAxis: '+z',
    localYaw: Math.PI,
    posture: 'cycle_rickshaw',
    exitSideClearance: 1.5,
    vehicleCollisionRadius: 1.1,
  },
  auto_rickshaw: {
    localPos: { x: 0, y: 0.87, z: 0.22 },
    forwardAxis: '+z',
    localYaw: Math.PI,
    posture: 'rickshaw_cab',
    exitSideClearance: 1.55,
    vehicleCollisionRadius: 1.15,
  },
  heritage_hand_rickshaw: {
    localPos: { x: 0, y: 0.87, z: -0.06 },
    forwardAxis: '+z',
    localYaw: Math.PI,
    posture: 'hand_cart',
    exitSideClearance: 1.5,
    vehicleCollisionRadius: 1.1,
  },

  // Fleet Four-Wheelers (+Z forward -> localYaw = Math.PI, RHD x = -0.34)
  maruti_hatchback: {
    localPos: { x: -0.34, y: 0.75, z: 0.04 },
    forwardAxis: '+z',
    localYaw: Math.PI,
    posture: 'car_driver',
    exitSideClearance: 1.85,
    vehicleCollisionRadius: 1.45,
  },
  ambassador_sedan: {
    localPos: { x: -0.34, y: 0.75, z: 0.02 },
    forwardAxis: '+z',
    localYaw: Math.PI,
    posture: 'car_driver',
    exitSideClearance: 1.85,
    vehicleCollisionRadius: 1.45,
  },
  giriraj_suv: {
    localPos: { x: -0.38, y: 0.93, z: 0.08 },
    forwardAxis: '+z',
    localYaw: Math.PI,
    posture: 'car_driver',
    exitSideClearance: 2.0,
    vehicleCollisionRadius: 1.55,
  },
  chota_haathi_van: {
    localPos: { x: -0.34, y: 0.89, z: 0.88 },
    forwardAxis: '+z',
    localYaw: Math.PI,
    posture: 'car_driver',
    exitSideClearance: 1.85,
    vehicleCollisionRadius: 1.45,
  },

  // Water & Air (+Z forward -> localYaw = Math.PI)
  yamuna_ferry_boat: {
    localPos: { x: 0, y: 0.77, z: -1.35 },
    forwardAxis: '+z',
    localYaw: Math.PI,
    posture: 'boat_pilot',
    exitSideClearance: 2.25,
    vehicleCollisionRadius: 1.6,
  },
  pushpak_airplane: {
    localPos: { x: 0, y: 1.13, z: 0.45 },
    forwardAxis: '+z',
    localYaw: Math.PI,
    posture: 'aircraft_pilot',
    exitSideClearance: 2.65,
    vehicleCollisionRadius: 1.8,
  },
  braj_helicopter: {
    localPos: { x: 0, y: 1.05, z: 0.75 },
    forwardAxis: '+z',
    localYaw: Math.PI,
    posture: 'aircraft_pilot',
    exitSideClearance: 2.45,
    vehicleCollisionRadius: 1.7,
  },
};

export function getVehicleSeatConfig(vehicleId: string): RiderSeatConfig {
  return (
    VEHICLE_SEAT_CONFIGS[vehicleId] ?? {
      localPos: { x: 0, y: 0.87, z: 0 },
      forwardAxis: '+z',
      localYaw: Math.PI,
      posture: 'scooter',
      exitSideClearance: 1.45,
      vehicleCollisionRadius: 1.1,
    }
  );
}

/**
 * Returns the camera orbit yaw that places the third-person camera behind the vehicle's forward vector.
 */
export function getCameraBehindVehicleYaw(vehicleYaw: number, forwardAxis: '+z' | '-z'): number {
  return forwardAxis === '+z' ? vehicleYaw + Math.PI : vehicleYaw;
}

/**
 * Computes opposing crank pedaling angles for left and right thighs/shins.
 */
export function computePedalLimbAngles(pedalPhase: number): {
  leftThighX: number;
  rightThighX: number;
  leftShinX: number;
  rightShinX: number;
} {
  const sL = Math.sin(pedalPhase);
  const sR = Math.sin(pedalPhase + Math.PI);
  return {
    leftThighX: 0.85 + sL * 0.32,
    rightThighX: 0.85 + sR * 0.32,
    leftShinX: -1.05 - sL * 0.30,
    rightShinX: -1.05 - sR * 0.30,
  };
}

/**
 * Finds an unobstructed ground coordinate safely beside the vehicle (never inside or underneath it).
 */
export function computeSafeExitPosition(params: {
  vehicleX: number;
  vehicleZ: number;
  vehicleYaw: number;
  seatConfig: RiderSeatConfig;
  obstacles: BoxObstacle[];
  worldHalfLimit: number;
  waterSeason: SeasonalWaterLevel;
  playerRadius?: number;
  sampleGroundY: (x: number, z: number) => number;
}): { x: number; y: number; z: number } {
  const {
    vehicleX,
    vehicleZ,
    vehicleYaw,
    seatConfig,
    obstacles,
    worldHalfLimit,
    waterSeason,
    playerRadius = 0.55,
    sampleGroundY,
  } = params;

  const rightX = Math.cos(vehicleYaw);
  const rightZ = -Math.sin(vehicleYaw);
  const fwdSign = seatConfig.forwardAxis === '+z' ? 1 : -1;
  const fwdX = Math.sin(vehicleYaw) * fwdSign;
  const fwdZ = Math.cos(vehicleYaw) * fwdSign;
  const sideDist = Math.max(
    seatConfig.exitSideClearance,
    seatConfig.vehicleCollisionRadius + playerRadius + 0.25,
  );
  const foreAftDist = seatConfig.vehicleCollisionRadius + playerRadius + 0.85;

  const candidates = [
    { x: vehicleX - rightX * sideDist, z: vehicleZ - rightZ * sideDist }, // Left side
    { x: vehicleX + rightX * sideDist, z: vehicleZ + rightZ * sideDist }, // Right side
    { x: vehicleX - fwdX * foreAftDist, z: vehicleZ - fwdZ * foreAftDist }, // Behind vehicle
    { x: vehicleX + fwdX * foreAftDist, z: vehicleZ + fwdZ * foreAftDist }, // In front of vehicle
  ];

  for (const cand of candidates) {
    const resolved = resolveCircleObstacles(
      cand.x,
      cand.z,
      playerRadius,
      obstacles,
      worldHalfLimit,
      { prevX: vehicleX, prevZ: vehicleZ, season: waterSeason },
    );
    const distFromCenter = Math.hypot(resolved.x - vehicleX, resolved.z - vehicleZ);
    const inWater = isInDeepWater(resolved.x, resolved.z, waterSeason);
    if (
      !resolved.collided &&
      !resolved.waterBlocked &&
      !inWater &&
      distFromCenter >= seatConfig.vehicleCollisionRadius
    ) {
      return {
        x: resolved.x,
        y: sampleGroundY(resolved.x, resolved.z),
        z: resolved.z,
      };
    }
  }

  for (const cand of candidates) {
    const resolved = resolveCircleObstacles(
      cand.x,
      cand.z,
      playerRadius,
      obstacles,
      worldHalfLimit,
      { prevX: vehicleX, prevZ: vehicleZ, season: waterSeason },
    );
    const distFromCenter = Math.hypot(resolved.x - vehicleX, resolved.z - vehicleZ);
    const inWater = isInDeepWater(resolved.x, resolved.z, waterSeason);
    if (!resolved.waterBlocked && !inWater && distFromCenter >= seatConfig.vehicleCollisionRadius) {
      return {
        x: resolved.x,
        y: sampleGroundY(resolved.x, resolved.z),
        z: resolved.z,
      };
    }
  }

  // Fallback: push outward along left side at full clearance
  const fx = Math.max(
    -worldHalfLimit + playerRadius,
    Math.min(worldHalfLimit - playerRadius, vehicleX - rightX * sideDist),
  );
  const fz = Math.max(
    -worldHalfLimit + playerRadius,
    Math.min(worldHalfLimit - playerRadius, vehicleZ - rightZ * sideDist),
  );
  return { x: fx, y: sampleGroundY(fx, fz), z: fz };
}

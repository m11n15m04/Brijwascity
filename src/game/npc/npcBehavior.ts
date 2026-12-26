export interface Waypoint2D {
  x: number;
  z: number;
}

/**
 * Computes time-of-day pace multiplier for townsfolk street life.
 * Morning (7..11) and Evening Bazaar (17..21) are liveliest; late night (22..5) slows down.
 */
export function getNpcDailyPace(worldTimeHours: number): number {
  const h = ((worldTimeHours % 24) + 24) % 24;
  if (h >= 7 && h <= 11.5) return 1.08;
  if (h >= 16.5 && h <= 21) return 1.15;
  if (h >= 22 || h < 5.5) return 0.58;
  return 0.92;
}

/**
 * Advances an NPC smoothly along a closed loop of 2D street/sidewalk waypoints.
 */
export function stepNpcWaypoint(
  x: number,
  z: number,
  waypoints: readonly Waypoint2D[],
  waypointIndex: number,
  speed: number,
  dt: number,
): { x: number; z: number; waypointIndex: number; moveDist: number; dx: number; dz: number } {
  if (waypoints.length === 0 || dt <= 0 || speed <= 0) {
    return { x, z, waypointIndex: 0, moveDist: 0, dx: 0, dz: 0 };
  }
  const idx = waypointIndex % waypoints.length;
  const target = waypoints[idx];
  const dx = target.x - x;
  const dz = target.z - z;
  const dist = Math.hypot(dx, dz);

  if (dist < 0.35) {
    return {
      x,
      z,
      waypointIndex: (idx + 1) % waypoints.length,
      moveDist: 0,
      dx,
      dz,
    };
  }

  const move = Math.min(dist, speed * dt);
  const nx = x + (dx / dist) * move;
  const nz = z + (dz / dist) * move;
  const nextIdx = dist - move < 0.35 ? (idx + 1) % waypoints.length : idx;
  return {
    x: nx,
    z: nz,
    waypointIndex: nextIdx,
    moveDist: move,
    dx,
    dz,
  };
}

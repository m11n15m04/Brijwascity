import { FUEL_AND_REST_POINTS } from '../../config/brajRegionsData';
import type { InteractionTarget } from '../../store/gameStore';
import { ACTIVITY_SPOTS, checkPhotoTarget } from '../activities/activitySystem';
import type { NpcActor } from '../npc/npcManager';
import type { VehicleCategory } from '../vehicles/vehicleCatalog';

export interface FleetInteractable {
  id: string;
  name: string;
  category: VehicleCategory;
  x: number;
  z: number;
}

export function findNearestInteraction(params: {
  playerX: number;
  playerZ: number;
  isRiding: boolean;
  isDrivingTractor?: boolean;
  activeFleetVehicleId?: string | null;
  activeFleetVehicleName?: string;
  activeFleetCategory?: VehicleCategory;
  bikeX: number;
  bikeZ: number;
  bikeName: string;
  tractorX?: number;
  tractorZ?: number;
  fleetVehicles?: FleetInteractable[];
  activeCombatNpcId?: string;
  inActiveCombat?: boolean;
  capturedLandmarks?: string[];
  npcs: NpcActor[];
}): InteractionTarget | null {
  const {
    playerX,
    playerZ,
    isRiding,
    isDrivingTractor = false,
    activeFleetVehicleId = null,
    activeFleetVehicleName = 'Vehicle',
    activeFleetCategory,
    bikeX,
    bikeZ,
    bikeName,
    tractorX,
    tractorZ,
    fleetVehicles = [],
    activeCombatNpcId,
    inActiveCombat = false,
    capturedLandmarks = [],
    npcs,
  } = params;

  if (inActiveCombat) {
    return {
      type: 'combat',
      id: activeCombatNpcId ?? 'enemy',
      label: 'Strike Enemy',
      sublabel: 'Press F to strike · Space to jump dodge',
    };
  }

  if (isRiding) {
    return {
      type: 'motorcycle',
      id: 'dismount',
      label: `Exit ${bikeName}`,
      sublabel: 'Press E to dismount',
    };
  }

  if (isDrivingTractor) {
    return {
      type: 'tractor',
      id: 'dismount_tractor',
      label: 'Exit Village Tractor',
      sublabel: 'Press E to step down',
    };
  }

  if (activeFleetVehicleId) {
    return {
      type: 'fleet',
      id: 'dismount_fleet',
      label: `Exit ${activeFleetVehicleName}`,
      sublabel:
        activeFleetCategory === 'air'
          ? 'Press E to exit · Space Ascend / V Descend'
          : 'Press E to step out',
    };
  }

  let bestTarget: InteractionTarget | null = null;
  let bestDist = Infinity;

  // Priority check: active mission combat encounter proximity
  if (activeCombatNpcId) {
    const enemyNpc = npcs.find((n) => n.def.id === activeCombatNpcId);
    if (enemyNpc) {
      const d = Math.hypot(enemyNpc.pos.x - playerX, enemyNpc.pos.z - playerZ);
      if (d <= 5.5) {
        return {
          type: 'combat',
          id: enemyNpc.def.id,
          label: `Confront ${enemyNpc.def.name}`,
          sublabel: 'Press E or F to start showdown',
        };
      }
    }
  }

  // Check Motorcycle proximity
  const bikeDist = Math.hypot(bikeX - playerX, bikeZ - playerZ);
  if (bikeDist <= 3.8) {
    bestDist = bikeDist;
    bestTarget = {
      type: 'motorcycle',
      id: 'mount',
      label: `Ride ${bikeName}`,
      sublabel: 'Press E to mount motorcycle',
    };
  }

  // Check Tractor proximity
  if (tractorX !== undefined && tractorZ !== undefined) {
    const tDist = Math.hypot(tractorX - playerX, tractorZ - playerZ);
    if (tDist <= 4.2 && tDist < bestDist) {
      bestDist = tDist;
      bestTarget = {
        type: 'tractor',
        id: 'mount_tractor',
        label: 'Drive Village Tractor',
        sublabel: 'Press E to climb aboard',
      };
    }
  }

  // Check Fleet vehicles proximity (cars, rickshaws, boats, airplane, helicopter)
  for (let i = 0; i < fleetVehicles.length; i++) {
    const fv = fleetVehicles[i];
    const maxRange = fv.category === 'water' || fv.category === 'air' ? 6.0 : 4.4;
    const d = Math.hypot(fv.x - playerX, fv.z - playerZ);
    if (d <= maxRange && d < bestDist) {
      bestDist = d;
      bestTarget = {
        type: 'fleet',
        id: fv.id,
        label: `${fv.category === 'water' ? 'Board' : fv.category === 'air' ? 'Pilot' : 'Drive'} ${fv.name}`,
        sublabel:
          fv.category === 'water'
            ? 'Press E to board Yamuna Ferry'
            : fv.category === 'air'
              ? 'Press E to enter cockpit'
              : 'Press E to board',
      };
    }
  }

  // Check NPC proximity
  for (let i = 0; i < npcs.length; i++) {
    const npc = npcs[i];
    const d = Math.hypot(npc.pos.x - playerX, npc.pos.z - playerZ);
    if (d <= 4.0 && d < bestDist) {
      bestDist = d;
      bestTarget = {
        type: 'npc',
        id: npc.def.id,
        label: `Talk to ${npc.def.name}`,
        sublabel: npc.def.hindiRole,
      };
    }
  }

  // Check Braj Motors Showroom Desk proximity
  const showroomDist = Math.hypot(82 - playerX, -48 - playerZ);
  if (showroomDist <= 4.8 && showroomDist < bestDist) {
    bestDist = showroomDist;
    bestTarget = {
      type: 'showroom',
      id: 'braj_motors',
      label: 'Braj Motors Dealership',
      sublabel: 'Press E to open Vehicle Showroom & Garage',
    };
  }

  // Check Fuel & Rest Stations
  if (!bestTarget) {
    for (const pt of FUEL_AND_REST_POINTS) {
      if (pt.kind !== 'fuel' && pt.kind !== 'rest') continue;
      const d = Math.hypot(pt.x - playerX, pt.z - playerZ);
      if (d <= 5.5 && d < bestDist) {
        bestDist = d;
        bestTarget = {
          type: 'fuel_rest',
          id: pt.id,
          label: pt.kind === 'fuel' ? `Refuel & Charge (${pt.name})` : `Rest at ${pt.name}`,
          sublabel:
            pt.kind === 'fuel'
              ? 'Press E to top up fuel/battery (₹35)'
              : 'Press E to rest & restore Stamina',
        };
      }
    }
  }

  // Check Activity spots if no closer vehicle/NPC
  if (!bestTarget) {
    for (const spot of ACTIVITY_SPOTS) {
      const d = Math.hypot(spot.x - playerX, spot.z - playerZ);
      if (d <= spot.radius && d < bestDist) {
        bestDist = d;
        bestTarget = {
          type: 'activity',
          id: spot.id,
          label: spot.title,
          sublabel: spot.subtitle,
        };
      }
    }
  }

  // Check Photo Landmark capture opportunity
  if (!bestTarget) {
    const photoCheck = checkPhotoTarget(playerX, playerZ, capturedLandmarks);
    if (photoCheck.inRange && photoCheck.nearest && !photoCheck.nearest.alreadyCaptured) {
      bestTarget = {
        type: 'activity',
        id: 'photo_hunt',
        label: `Photograph ${photoCheck.nearest.name}`,
        sublabel: 'Press E or C to snap photo',
      };
    }
  }

  return bestTarget;
}

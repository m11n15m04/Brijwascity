import type { InteractionTarget } from '../../store/gameStore';
import type { NpcActor } from '../npc/npcManager';

export function findNearestInteraction(params: {
  playerX: number;
  playerZ: number;
  isRiding: boolean;
  bikeX: number;
  bikeZ: number;
  bikeName: string;
  npcs: NpcActor[];
}): InteractionTarget | null {
  const { playerX, playerZ, isRiding, bikeX, bikeZ, bikeName, npcs } = params;

  if (isRiding) {
    return {
      type: 'motorcycle',
      id: 'dismount',
      label: `Exit ${bikeName}`,
      sublabel: 'Press E to dismount',
    };
  }

  let bestTarget: InteractionTarget | null = null;
  let bestDist = Infinity;

  // Check Motorcycle proximity
  const bikeDist = Math.hypot(bikeX - playerX, bikeZ - playerZ);
  if (bikeDist <= 3.6) {
    bestDist = bikeDist;
    bestTarget = {
      type: 'motorcycle',
      id: 'mount',
      label: `Ride ${bikeName}`,
      sublabel: 'Press E to mount motorcycle',
    };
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

  return bestTarget;
}

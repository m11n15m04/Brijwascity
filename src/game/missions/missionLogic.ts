import type { ShopItem } from '../../config/gameConfig';

export type MissionStatus = 'locked' | 'active' | 'completed';

export interface MissionStep {
  id: string;
  label: string;
  targetType: 'npc' | 'location' | 'ride' | 'move';
  targetId?: string;
  targetPos?: { x: number; z: number };
  radius?: number;
  requiredDistance?: number;
}

export interface MissionDefinition {
  id: string;
  order: number;
  title: string;
  hindiTitle: string;
  description: string;
  startLabel: string;
  destinationLabel: string;
  reward: number;
  unlocksVehicle?: string;
  unlocksChapter?: string;
  steps: MissionStep[];
}

export interface MissionRuntimeState {
  id: string;
  status: MissionStatus;
  stepIndex: number;
  progressDistance: number;
}

export interface TransactionRecord {
  id: string;
  timestamp: string;
  title: string;
  amount: number; // positive = income, negative = expense
  balanceAfter: number;
}

export const MISSIONS: MissionDefinition[] = [
  {
    id: 'm1_homecoming',
    order: 1,
    title: 'Homecoming',
    hindiTitle: 'घर वापसी',
    description:
      'Welcome back to Brajpur, Mathura! Walk the Old Town bazaar road and meet Chacha Ram at his Chai Tapri.',
    startLabel: 'Old Town Square',
    destinationLabel: 'Chacha Chai Tapri',
    reward: 300,
    steps: [
      {
        id: 'm1_explore',
        label: 'Walk through Old Town bazaar (12m)',
        targetType: 'move',
        requiredDistance: 12,
      },
      {
        id: 'm1_chacha',
        label: 'Talk to Chacha Ram at the Chai Tapri [E]',
        targetType: 'npc',
        targetId: 'chacha_ram',
        targetPos: { x: -6.8, z: 14 },
        radius: 4.5,
      },
    ],
  },
  {
    id: 'm2_first_delivery',
    order: 2,
    title: 'First Delivery',
    hindiTitle: 'पहली डिलीवरी',
    description:
      'Lala Gupta has an urgent grocery parcel for Sharma Ji in Shastri Nagar Residential Area.',
    startLabel: 'Gupta Kirana Store',
    destinationLabel: 'Sharma Niwas (Shastri Nagar)',
    reward: 500,
    steps: [
      {
        id: 'm2_pickup',
        label: 'Collect grocery parcel from Lala Gupta [E]',
        targetType: 'npc',
        targetId: 'lala_gupta',
        targetPos: { x: -18.5, z: -12 },
        radius: 4.5,
      },
      {
        id: 'm2_deliver',
        label: 'Deliver parcel to Sharma Ji in Shastri Nagar [E]',
        targetType: 'npc',
        targetId: 'sharma_ji',
        targetPos: { x: -36, z: 45.5 },
        radius: 4.5,
      },
    ],
  },
  {
    id: 'm3_new_wheels',
    order: 3,
    title: 'New Wheels',
    hindiTitle: 'नई सवारी',
    description:
      'Head to Vishwakarma Auto Works in Bada Bazaar, talk to Mechanic Raju, and take your Rajdoot 350 for a spin.',
    startLabel: 'Bada Bazaar Market',
    destinationLabel: 'Vishwakarma Auto Works',
    reward: 600,
    unlocksVehicle: 'rajdoot_350',
    steps: [
      {
        id: 'm3_raju',
        label: 'Speak with Mechanic Raju at Auto Works [E]',
        targetType: 'npc',
        targetId: 'mechanic_raju',
        targetPos: { x: 39.5, z: -16 },
        radius: 4.5,
      },
      {
        id: 'm3_ride',
        label: 'Ride the Rajdoot 350 motorcycle (25m)',
        targetType: 'ride',
        requiredDistance: 25,
      },
    ],
  },
  {
    id: 'm4_lost_customer',
    order: 4,
    title: 'The Lost Customer',
    hindiTitle: 'खोया हुआ ग्राहक',
    description:
      'A traveler looking for Sher-e-Punjab Dhaba went missing near the NH-19 Petrol Pump. Follow the clue to find him.',
    startLabel: 'Braj Fuel Station (NH-19)',
    destinationLabel: 'Sher-e-Punjab Dhaba',
    reward: 800,
    steps: [
      {
        id: 'm4_clue',
        label: 'Inspect traveler clues at Braj Fuel Station',
        targetType: 'location',
        targetPos: { x: 48, z: -64 },
        radius: 6,
      },
      {
        id: 'm4_find_kabir',
        label: 'Find Traveler Kabir near the Countryside Farm road [E]',
        targetType: 'npc',
        targetId: 'traveler_kabir',
        targetPos: { x: 74, z: -42 },
        radius: 5,
      },
      {
        id: 'm4_report_dhaba',
        label: 'Guide Kabir & report to Harpreet Paaji at the Dhaba [E]',
        targetType: 'npc',
        targetId: 'sardar_harpreet',
        targetPos: { x: -36, z: -67.5 },
        radius: 5,
      },
    ],
  },
  {
    id: 'm5_new_opportunity',
    order: 5,
    title: 'A New Opportunity',
    hindiTitle: 'नया अवसर',
    description:
      'Pick up fresh mustard & spice crates from Braj Kisan Farm in the Countryside and deliver them to Meera Didi at Bada Bazaar.',
    startLabel: 'Braj Kisan Farm',
    destinationLabel: 'Taaza Sabzi Mandi (Market)',
    reward: 1200,
    unlocksChapter: 'Chapter 2: Braj Rising',
    steps: [
      {
        id: 'm5_farm',
        label: 'Collect spice crates at Braj Kisan Farm',
        targetType: 'location',
        targetPos: { x: 78, z: 44 },
        radius: 6,
      },
      {
        id: 'm5_bazaar',
        label: 'Deliver crates to Meera Didi at Sabzi Mandi [E]',
        targetType: 'npc',
        targetId: 'meera_didi',
        targetPos: { x: 42, z: 14 },
        radius: 5,
      },
    ],
  },
];

export function createInitialMissionStates(): MissionRuntimeState[] {
  return MISSIONS.map((m, idx) => ({
    id: m.id,
    status: idx === 0 ? 'active' : 'locked',
    stepIndex: 0,
    progressDistance: 0,
  }));
}

export function getActiveMission(states: MissionRuntimeState[]): {
  def: MissionDefinition;
  state: MissionRuntimeState;
  step: MissionStep;
} | null {
  const active = states.find((s) => s.status === 'active');
  if (!active) return null;
  const def = MISSIONS.find((m) => m.id === active.id);
  if (!def) return null;
  const step = def.steps[Math.min(active.stepIndex, def.steps.length - 1)];
  return { def, state: active, step };
}

export interface MissionAdvanceResult {
  missions: MissionRuntimeState[];
  completedMission: MissionDefinition | null;
  stepCompleted: boolean;
}

export function advanceMissionOnEvent(
  missions: MissionRuntimeState[],
  event:
    | { type: 'move'; distanceDelta: number; isRiding: boolean }
    | { type: 'npc'; npcId: string }
    | { type: 'location'; x: number; z: number },
): MissionAdvanceResult {
  const activeIdx = missions.findIndex((m) => m.status === 'active');
  if (activeIdx === -1) {
    return { missions, completedMission: null, stepCompleted: false };
  }

  const current = missions[activeIdx];
  const def = MISSIONS.find((m) => m.id === current.id);
  if (!def) return { missions, completedMission: null, stepCompleted: false };

  const step = def.steps[current.stepIndex];
  if (!step) return { missions, completedMission: null, stepCompleted: false };

  let stepDone = false;
  let nextProgressDist = current.progressDistance;

  if (event.type === 'move') {
    if (step.targetType === 'move' && !event.isRiding) {
      nextProgressDist += event.distanceDelta;
      if (nextProgressDist >= (step.requiredDistance ?? 10)) {
        stepDone = true;
      }
    } else if (step.targetType === 'ride' && event.isRiding) {
      nextProgressDist += event.distanceDelta;
      if (nextProgressDist >= (step.requiredDistance ?? 20)) {
        stepDone = true;
      }
    }
  } else if (event.type === 'npc' && step.targetType === 'npc') {
    if (step.targetId === event.npcId) {
      stepDone = true;
    }
  } else if (event.type === 'location' && step.targetType === 'location' && step.targetPos) {
    const dist = Math.hypot(event.x - step.targetPos.x, event.z - step.targetPos.z);
    if (dist <= (step.radius ?? 5)) {
      stepDone = true;
    }
  }

  if (!stepDone && nextProgressDist === current.progressDistance) {
    return { missions, completedMission: null, stepCompleted: false };
  }

  const nextMissions = missions.map((m) => ({ ...m }));
  if (stepDone) {
    const nextStepIndex = current.stepIndex + 1;
    if (nextStepIndex >= def.steps.length) {
      nextMissions[activeIdx].status = 'completed';
      nextMissions[activeIdx].stepIndex = def.steps.length;
      nextMissions[activeIdx].progressDistance = 0;
      if (activeIdx + 1 < nextMissions.length) {
        nextMissions[activeIdx + 1].status = 'active';
        nextMissions[activeIdx + 1].stepIndex = 0;
        nextMissions[activeIdx + 1].progressDistance = 0;
      }
      return { missions: nextMissions, completedMission: def, stepCompleted: true };
    } else {
      nextMissions[activeIdx].stepIndex = nextStepIndex;
      nextMissions[activeIdx].progressDistance = 0;
      return { missions: nextMissions, completedMission: null, stepCompleted: true };
    }
  } else {
    nextMissions[activeIdx].progressDistance = nextProgressDist;
    return { missions: nextMissions, completedMission: null, stepCompleted: false };
  }
}

export interface PurchaseResult {
  ok: boolean;
  reason?: string;
  newWallet: number;
  newOwnedVehicles: string[];
  newOwnedUpgrades: string[];
  healthDelta: number;
  staminaDelta: number;
  transaction?: TransactionRecord;
}

export function validateAndApplyPurchase(params: {
  item: ShopItem;
  wallet: number;
  ownedVehicles: string[];
  ownedUpgrades: string[];
  worldTimeLabel: string;
}): PurchaseResult {
  const { item, wallet, ownedVehicles, ownedUpgrades, worldTimeLabel } = params;

  if (item.category === 'vehicle' && ownedVehicles.includes(item.id)) {
    return {
      ok: false,
      reason: 'You already own this motorcycle.',
      newWallet: wallet,
      newOwnedVehicles: ownedVehicles,
      newOwnedUpgrades: ownedUpgrades,
      healthDelta: 0,
      staminaDelta: 0,
    };
  }

  if (item.category === 'upgrade' && ownedUpgrades.includes(item.id)) {
    return {
      ok: false,
      reason: 'This upgrade is already installed.',
      newWallet: wallet,
      newOwnedVehicles: ownedVehicles,
      newOwnedUpgrades: ownedUpgrades,
      healthDelta: 0,
      staminaDelta: 0,
    };
  }

  if (wallet < item.price) {
    return {
      ok: false,
      reason: `Insufficient balance. Need ₹${item.price - wallet} more.`,
      newWallet: wallet,
      newOwnedVehicles: ownedVehicles,
      newOwnedUpgrades: ownedUpgrades,
      healthDelta: 0,
      staminaDelta: 0,
    };
  }

  const newWallet = wallet - item.price;
  const newOwnedVehicles =
    item.category === 'vehicle' ? [...ownedVehicles, item.id] : ownedVehicles;
  const newOwnedUpgrades =
    item.category === 'upgrade' ? [...ownedUpgrades, item.id] : ownedUpgrades;

  const healthDelta = item.category === 'consumable' ? item.effect.health : 0;
  const staminaDelta = item.category === 'consumable' ? item.effect.stamina : 0;

  return {
    ok: true,
    newWallet,
    newOwnedVehicles,
    newOwnedUpgrades,
    healthDelta,
    staminaDelta,
    transaction: {
      id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: worldTimeLabel,
      title: `Bought ${item.name}`,
      amount: -item.price,
      balanceAfter: newWallet,
    },
  };
}

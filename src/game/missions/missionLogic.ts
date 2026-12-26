import type { ShopItem } from '../../config/gameConfig';
import {
  MAIN_STORY_MISSIONS,
  type MissionDefinition,
  type MissionRuntimeState,
  type MissionStatus,
  type MissionStep,
} from './mainStoryMissions';
import {
  advanceMissionOnEvent,
  createInitialMissionStates,
  getActiveMission,
  migrateMainMissionStates,
  type MissionAdvanceResult,
  type MissionEvent,
} from './missionManager';

export const MISSIONS = MAIN_STORY_MISSIONS;

export type {
  MissionAdvanceResult,
  MissionDefinition,
  MissionEvent,
  MissionRuntimeState,
  MissionStatus,
  MissionStep,
};

export {
  advanceMissionOnEvent,
  createInitialMissionStates,
  getActiveMission,
  migrateMainMissionStates,
};

export interface TransactionRecord {
  id: string;
  timestamp: string;
  title: string;
  amount: number; // positive = income, negative = expense
  balanceAfter: number;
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

import {
  DEFAULT_SETTINGS,
  INITIAL_PLAYER_STATE,
  type GameSettings,
  type GraphicsQuality,
  type RegionId,
} from '../config/gameConfig';
import { MOTORCYCLE_SPAWN, TRACTOR_SPAWN } from '../config/worldData';
import type { MissionRuntimeState, TransactionRecord } from '../game/missions/missionLogic';
import {
  migrateMainMissionStates,
  migrateSideMissionStates,
  type SideMissionRuntimeState,
} from '../game/missions/missionManager';

import { migrateNpcMemoryMap } from '../game/npc/npcMemory';
import type { NpcMemoryMap } from '../game/npc/npcTypes';

export const SAVE_VERSION = 4;
const DB_NAME = 'desi_frontier_db';
const DB_VERSION = 1;
const STORE_NAME = 'saves';
const PRIMARY_SLOT_KEY = 'brajpur_slot_1';

export interface SaveGamePayload {
  version: number;
  savedAt: string;
  playerPosition: { x: number; y: number; z: number };
  playerYaw: number;
  health: number;
  stamina: number;
  wallet: number;
  missions: MissionRuntimeState[];
  sideMissions: SideMissionRuntimeState[];
  activeSideMissionId: string | null;
  reputationXp: number;
  equippedOutfit: string;
  equippedAccessory: string;
  unlockedLocations: string[];
  discoveredRegions: RegionId[];
  unlockedProperties: string[];
  achievements: string[];
  capturedLandmarks: string[];
  bestTrialTimeSec: number | null;
  ownedVehicles: string[];
  ownedUpgrades: string[];
  activeVehicleId: string;
  activeFleetVehicleId: string | null;
  vehicleColors: Record<string, string>;
  vehicleHealth: Record<string, number>;
  vehicleEnergy: Record<string, number>;
  motorcyclePos: { x: number; y: number; z: number };
  motorcycleYaw: number;
  isRiding: boolean;
  tractorPos: { x: number; y: number; z: number };
  tractorYaw: number;
  isDrivingTractor: boolean;
  currentLocation: string;
  worldTimeHours: number;
  dayNumber: number;
  transactions: TransactionRecord[];
  unlockedChapters: string[];
  npcMemory?: NpcMemoryMap;
  kiranaInventory?: Record<string, number>;
  settings: GameSettings;
}

export function migrateSavePayload(raw: Partial<SaveGamePayload>): SaveGamePayload {
  const rawSettings = (raw.settings ?? {}) as Partial<GameSettings> & { graphicsQuality?: string };
  const normalizedQuality: GraphicsQuality =
    rawSettings.graphicsQuality === 'low' ||
    rawSettings.graphicsQuality === 'medium' ||
    rawSettings.graphicsQuality === 'high'
      ? rawSettings.graphicsQuality
      : rawSettings.graphicsQuality === 'balanced'
        ? 'medium'
        : DEFAULT_SETTINGS.graphicsQuality;

  return {
    version: SAVE_VERSION,
    savedAt: raw.savedAt ?? new Date().toISOString(),
    playerPosition: raw.playerPosition ?? { ...INITIAL_PLAYER_STATE.position },
    playerYaw: typeof raw.playerYaw === 'number' ? raw.playerYaw : INITIAL_PLAYER_STATE.yaw,
    health: typeof raw.health === 'number' ? raw.health : INITIAL_PLAYER_STATE.health,
    stamina: typeof raw.stamina === 'number' ? raw.stamina : INITIAL_PLAYER_STATE.stamina,
    wallet: typeof raw.wallet === 'number' ? raw.wallet : INITIAL_PLAYER_STATE.wallet,
    missions: migrateMainMissionStates(raw.missions),
    sideMissions: migrateSideMissionStates(raw.sideMissions),
    activeSideMissionId: raw.activeSideMissionId ?? null,
    reputationXp: typeof raw.reputationXp === 'number' ? raw.reputationXp : 0,
    equippedOutfit: raw.equippedOutfit ?? 'kurta_classic',
    equippedAccessory: raw.equippedAccessory ?? 'none',
    unlockedLocations: Array.isArray(raw.unlockedLocations)
      ? raw.unlockedLocations
      : ['Purana Shahar', 'Bada Bazaar', 'Shastri Nagar', 'NH-19 Highway'],
    discoveredRegions:
      Array.isArray(raw.discoveredRegions) && raw.discoveredRegions.length > 0
        ? raw.discoveredRegions
        : ['mathura'],
    unlockedProperties: Array.isArray(raw.unlockedProperties) ? raw.unlockedProperties : [],
    achievements: Array.isArray(raw.achievements) ? raw.achievements : [],
    capturedLandmarks: Array.isArray(raw.capturedLandmarks) ? raw.capturedLandmarks : [],
    bestTrialTimeSec: typeof raw.bestTrialTimeSec === 'number' ? raw.bestTrialTimeSec : null,
    ownedVehicles: Array.isArray(raw.ownedVehicles) ? raw.ownedVehicles : [],
    ownedUpgrades: Array.isArray(raw.ownedUpgrades) ? raw.ownedUpgrades : [],
    activeVehicleId: raw.activeVehicleId ?? 'rajdoot_350',
    activeFleetVehicleId: raw.activeFleetVehicleId ?? null,
    vehicleColors: raw.vehicleColors && typeof raw.vehicleColors === 'object' ? raw.vehicleColors : {},
    vehicleHealth: raw.vehicleHealth && typeof raw.vehicleHealth === 'object' ? raw.vehicleHealth : {},
    vehicleEnergy: raw.vehicleEnergy && typeof raw.vehicleEnergy === 'object' ? raw.vehicleEnergy : {},
    motorcyclePos:
      raw.motorcyclePos ?? { x: MOTORCYCLE_SPAWN.x, y: MOTORCYCLE_SPAWN.y, z: MOTORCYCLE_SPAWN.z },
    motorcycleYaw:
      typeof raw.motorcycleYaw === 'number' ? raw.motorcycleYaw : MOTORCYCLE_SPAWN.yaw,
    isRiding: Boolean(raw.isRiding),
    tractorPos:
      raw.tractorPos ?? { x: TRACTOR_SPAWN.x, y: TRACTOR_SPAWN.y, z: TRACTOR_SPAWN.z },
    tractorYaw: typeof raw.tractorYaw === 'number' ? raw.tractorYaw : TRACTOR_SPAWN.yaw,
    isDrivingTractor: Boolean(raw.isDrivingTractor),
    currentLocation: raw.currentLocation ?? 'Old Town · Purana Shahar',
    worldTimeHours:
      typeof raw.worldTimeHours === 'number'
        ? raw.worldTimeHours
        : INITIAL_PLAYER_STATE.worldTimeHours,
    dayNumber: typeof raw.dayNumber === 'number' ? raw.dayNumber : INITIAL_PLAYER_STATE.dayNumber,
    transactions: Array.isArray(raw.transactions) ? raw.transactions : [],
    unlockedChapters:
      Array.isArray(raw.unlockedChapters) && raw.unlockedChapters.length > 0
        ? raw.unlockedChapters
        : ['Chapter 1: Homecoming'],
    npcMemory: migrateNpcMemoryMap(raw.npcMemory),
    kiranaInventory:
      raw.kiranaInventory && typeof raw.kiranaInventory === 'object'
        ? (raw.kiranaInventory as Record<string, number>)
        : {},
    settings: {
      ...DEFAULT_SETTINGS,
      ...rawSettings,
      graphicsQuality: normalizedQuality,
      crowdDensity:
        rawSettings.crowdDensity === 'low' ||
        rawSettings.crowdDensity === 'medium' ||
        rawSettings.crowdDensity === 'high'
          ? rawSettings.crowdDensity
          : DEFAULT_SETTINGS.crowdDensity,
    },
  };
}

function openSaveDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open save database.'));
  });
}

export async function saveGameToIndexedDB(payload: SaveGamePayload): Promise<void> {
  const db = await openSaveDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put({ ...payload, version: SAVE_VERSION }, PRIMARY_SLOT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Save transaction failed.'));
    });
  } finally {
    db.close();
  }
}

export async function loadGameFromIndexedDB(): Promise<SaveGamePayload | null> {
  try {
    const db = await openSaveDb();
    try {
      return await new Promise<SaveGamePayload | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(PRIMARY_SLOT_KEY);
        req.onsuccess = () => {
          const data = req.result as Partial<SaveGamePayload> | undefined;
          if (!data || typeof data.version !== 'number') {
            resolve(null);
            return;
          }
          if (data.version > SAVE_VERSION) {
            resolve(null);
            return;
          }
          resolve(migrateSavePayload(data));
        };
        req.onerror = () => reject(req.error ?? new Error('Failed to read save data.'));
      });
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}

export async function hasSavedGame(): Promise<boolean> {
  const data = await loadGameFromIndexedDB();
  return data !== null;
}

export async function deleteSavedGame(): Promise<void> {
  try {
    const db = await openSaveDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(PRIMARY_SLOT_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  } catch {
    // Ignore cleanup errors
  }
}

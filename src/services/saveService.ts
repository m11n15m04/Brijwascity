import type { GameSettings } from '../config/gameConfig';
import type { MissionRuntimeState, TransactionRecord } from '../game/missions/missionLogic';

export const SAVE_VERSION = 1;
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
  ownedVehicles: string[];
  ownedUpgrades: string[];
  activeVehicleId: string;
  motorcyclePos: { x: number; y: number; z: number };
  motorcycleYaw: number;
  isRiding: boolean;
  currentLocation: string;
  worldTimeHours: number;
  dayNumber: number;
  transactions: TransactionRecord[];
  unlockedChapters: string[];
  settings: GameSettings;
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
          const data = req.result as SaveGamePayload | undefined;
          if (!data || typeof data.version !== 'number') {
            resolve(null);
            return;
          }
          // Version migration guard
          if (data.version > SAVE_VERSION) {
            resolve(null);
            return;
          }
          resolve(data);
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

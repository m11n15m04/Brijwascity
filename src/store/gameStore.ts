import { create } from 'zustand';
import {
  DEFAULT_SETTINGS,
  DISTRICT_LABELS,
  INITIAL_PLAYER_STATE,
  SHOP_ITEMS,
  type DistrictId,
  type GamePhase,
  type GameSettings,
  type ShopItem,
} from '../config/gameConfig';
import { MOTORCYCLE_SPAWN, NPCS, type NpcDefinition } from '../config/worldData';
import {
  advanceMissionOnEvent,
  createInitialMissionStates,
  type MissionDefinition,
  type MissionRuntimeState,
  type TransactionRecord,
  validateAndApplyPurchase,
} from '../game/missions/missionLogic';
import {
  hasSavedGame,
  loadGameFromIndexedDB,
  saveGameToIndexedDB,
  type SaveGamePayload,
} from '../services/saveService';

export interface ActiveDialogue {
  npc: NpcDefinition;
  lineIndex: number;
  missionNote?: string;
}

export interface InteractionTarget {
  type: 'npc' | 'motorcycle' | 'pickup';
  id: string;
  label: string;
  sublabel?: string;
}

export interface ToastNotice {
  id: number;
  title: string;
  detail?: string;
  tone: 'gold' | 'green' | 'red' | 'neutral';
}

export interface GameStoreState {
  phase: GamePhase;
  hasSave: boolean;
  settingsOpen: boolean;
  creditsOpen: boolean;
  shopOpen: boolean;
  fullMapOpen: boolean;
  activeDialogue: ActiveDialogue | null;

  // Player & World live HUD values (updated cleanly at <= 10Hz or on events)
  playerPos: { x: number; y: number; z: number };
  playerYaw: number;
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  wallet: number;
  worldTimeHours: number;
  dayNumber: number;
  district: DistrictId;
  locationName: string;

  // Vehicle state
  isRiding: boolean;
  speedKmh: number;
  motorcyclePos: { x: number; y: number; z: number };
  motorcycleYaw: number;
  ownedVehicles: string[];
  ownedUpgrades: string[];
  activeVehicleId: string;

  // Missions & Economy
  missions: MissionRuntimeState[];
  transactions: TransactionRecord[];
  unlockedChapters: string[];
  interactionTarget: InteractionTarget | null;
  toast: ToastNotice | null;

  // Settings
  settings: GameSettings;

  // Actions
  setPhase: (phase: GamePhase) => void;
  setSettingsOpen: (open: boolean) => void;
  setCreditsOpen: (open: boolean) => void;
  setShopOpen: (open: boolean) => void;
  setFullMapOpen: (open: boolean) => void;
  updateSettings: (partial: Partial<GameSettings>) => void;

  startNewGame: () => void;
  continueSavedGame: () => Promise<boolean>;
  saveCurrentGame: () => Promise<boolean>;
  checkSavedGame: () => Promise<void>;

  syncTelemetry: (data: {
    playerPos: { x: number; y: number; z: number };
    playerYaw: number;
    health: number;
    stamina: number;
    worldTimeHours: number;
    dayNumber: number;
    district: DistrictId;
    isRiding: boolean;
    speedKmh: number;
    motorcyclePos: { x: number; y: number; z: number };
    motorcycleYaw: number;
    interactionTarget: InteractionTarget | null;
  }) => void;

  dispatchMissionEvent: (
    event:
      | { type: 'move'; distanceDelta: number; isRiding: boolean }
      | { type: 'npc'; npcId: string }
      | { type: 'location'; x: number; z: number },
  ) => void;

  openDialogue: (npcId: string) => void;
  advanceDialogue: () => void;
  closeDialogue: () => void;

  purchaseShopItem: (item: ShopItem) => { ok: boolean; reason?: string };
  applyConsumableRestore: (healthDelta: number, staminaDelta: number) => void;
  showToast: (title: string, detail?: string, tone?: ToastNotice['tone']) => void;
  clearToast: () => void;
}

export function formatClockTime(hours: number): string {
  const norm = ((hours % 24) + 24) % 24;
  const h24 = Math.floor(norm);
  const mins = Math.floor((norm - h24) * 60);
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${suffix}`;
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  phase: 'title',
  hasSave: false,
  settingsOpen: false,
  creditsOpen: false,
  shopOpen: false,
  fullMapOpen: false,
  activeDialogue: null,

  playerPos: { ...INITIAL_PLAYER_STATE.position },
  playerYaw: INITIAL_PLAYER_STATE.yaw,
  health: INITIAL_PLAYER_STATE.health,
  maxHealth: INITIAL_PLAYER_STATE.maxHealth,
  stamina: INITIAL_PLAYER_STATE.stamina,
  maxStamina: INITIAL_PLAYER_STATE.maxStamina,
  wallet: INITIAL_PLAYER_STATE.wallet,
  worldTimeHours: INITIAL_PLAYER_STATE.worldTimeHours,
  dayNumber: INITIAL_PLAYER_STATE.dayNumber,
  district: 'old_town',
  locationName: DISTRICT_LABELS.old_town.name,

  isRiding: false,
  speedKmh: 0,
  motorcyclePos: { x: MOTORCYCLE_SPAWN.x, y: MOTORCYCLE_SPAWN.y, z: MOTORCYCLE_SPAWN.z },
  motorcycleYaw: MOTORCYCLE_SPAWN.yaw,
  ownedVehicles: [],
  ownedUpgrades: [],
  activeVehicleId: 'rajdoot_350',

  missions: createInitialMissionStates(),
  transactions: [
    {
      id: 'tx_init',
      timestamp: '09:15 AM',
      title: 'Starting Savings (Brajpur)',
      amount: 1500,
      balanceAfter: 1500,
    },
  ],
  unlockedChapters: ['Chapter 1: Homecoming'],
  interactionTarget: null,
  toast: null,
  settings: { ...DEFAULT_SETTINGS },

  setPhase: (phase) => {
    if (typeof document !== 'undefined') {
      document.body.dataset.state = phase;
      if (phase !== 'playing') {
        document.exitPointerLock?.();
      }
    }
    set({ phase });
  },

  setSettingsOpen: (open) => set({ settingsOpen: open }),
  setCreditsOpen: (open) => set({ creditsOpen: open }),
  setShopOpen: (open) => set({ shopOpen: open }),
  setFullMapOpen: (open) => set({ fullMapOpen: open }),

  updateSettings: (partial) =>
    set((s) => ({
      settings: { ...s.settings, ...partial },
    })),

  startNewGame: () => {
    if (typeof document !== 'undefined') {
      document.body.dataset.state = 'playing';
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    }
    set({
      phase: 'playing',
      settingsOpen: false,
      creditsOpen: false,
      shopOpen: false,
      fullMapOpen: false,
      activeDialogue: null,
      playerPos: { ...INITIAL_PLAYER_STATE.position },
      playerYaw: INITIAL_PLAYER_STATE.yaw,
      health: INITIAL_PLAYER_STATE.health,
      stamina: INITIAL_PLAYER_STATE.stamina,
      wallet: INITIAL_PLAYER_STATE.wallet,
      worldTimeHours: INITIAL_PLAYER_STATE.worldTimeHours,
      dayNumber: INITIAL_PLAYER_STATE.dayNumber,
      district: 'old_town',
      locationName: DISTRICT_LABELS.old_town.name,
      isRiding: false,
      speedKmh: 0,
      motorcyclePos: { x: MOTORCYCLE_SPAWN.x, y: MOTORCYCLE_SPAWN.y, z: MOTORCYCLE_SPAWN.z },
      motorcycleYaw: MOTORCYCLE_SPAWN.yaw,
      ownedVehicles: [],
      ownedUpgrades: [],
      activeVehicleId: 'rajdoot_350',
      missions: createInitialMissionStates(),
      transactions: [
        {
          id: 'tx_init',
          timestamp: '09:15 AM',
          title: 'Starting Savings (Brajpur)',
          amount: 1500,
          balanceAfter: 1500,
        },
      ],
      unlockedChapters: ['Chapter 1: Homecoming'],
      interactionTarget: null,
      toast: {
        id: Date.now(),
        title: 'Chapter 1: Homecoming',
        detail: 'Explore Old Town & meet Chacha Ram at his Chai Tapri.',
        tone: 'gold',
      },
    });
  },

  continueSavedGame: async () => {
    const save = await loadGameFromIndexedDB();
    if (!save) return false;
    if (typeof document !== 'undefined') {
      document.body.dataset.state = 'playing';
    }
    set({
      phase: 'playing',
      settingsOpen: false,
      creditsOpen: false,
      shopOpen: false,
      fullMapOpen: false,
      activeDialogue: null,
      playerPos: save.playerPosition,
      playerYaw: save.playerYaw,
      health: save.health,
      stamina: save.stamina,
      wallet: save.wallet,
      missions: save.missions,
      ownedVehicles: save.ownedVehicles,
      ownedUpgrades: save.ownedUpgrades,
      activeVehicleId: save.activeVehicleId || 'rajdoot_350',
      motorcyclePos: save.motorcyclePos,
      motorcycleYaw: save.motorcycleYaw,
      isRiding: save.isRiding,
      worldTimeHours: save.worldTimeHours,
      dayNumber: save.dayNumber,
      transactions: save.transactions,
      unlockedChapters: save.unlockedChapters,
      settings: { ...DEFAULT_SETTINGS, ...save.settings },
      toast: {
        id: Date.now(),
        title: 'Game Loaded',
        detail: `Welcome back to ${save.currentLocation}.`,
        tone: 'green',
      },
    });
    return true;
  },

  saveCurrentGame: async () => {
    const s = get();
    const payload: SaveGamePayload = {
      version: 1,
      savedAt: new Date().toISOString(),
      playerPosition: s.playerPos,
      playerYaw: s.playerYaw,
      health: s.health,
      stamina: s.stamina,
      wallet: s.wallet,
      missions: s.missions,
      ownedVehicles: s.ownedVehicles,
      ownedUpgrades: s.ownedUpgrades,
      activeVehicleId: s.activeVehicleId,
      motorcyclePos: s.motorcyclePos,
      motorcycleYaw: s.motorcycleYaw,
      isRiding: s.isRiding,
      currentLocation: s.locationName,
      worldTimeHours: s.worldTimeHours,
      dayNumber: s.dayNumber,
      transactions: s.transactions,
      unlockedChapters: s.unlockedChapters,
      settings: s.settings,
    };
    try {
      await saveGameToIndexedDB(payload);
      set({
        hasSave: true,
        toast: {
          id: Date.now(),
          title: 'Progress Saved',
          detail: `Saved at ${s.locationName} · ₹${s.wallet.toLocaleString('en-IN')}`,
          tone: 'green',
        },
      });
      return true;
    } catch {
      set({
        toast: {
          id: Date.now(),
          title: 'Save Failed',
          detail: 'Could not write to browser IndexedDB.',
          tone: 'red',
        },
      });
      return false;
    }
  },

  checkSavedGame: async () => {
    const exists = await hasSavedGame();
    set({ hasSave: exists });
  },

  syncTelemetry: (data) => {
    const locationName = DISTRICT_LABELS[data.district].name;
    set({
      playerPos: data.playerPos,
      playerYaw: data.playerYaw,
      health: data.health,
      stamina: data.stamina,
      worldTimeHours: data.worldTimeHours,
      dayNumber: data.dayNumber,
      district: data.district,
      locationName,
      isRiding: data.isRiding,
      speedKmh: data.speedKmh,
      motorcyclePos: data.motorcyclePos,
      motorcycleYaw: data.motorcycleYaw,
      interactionTarget: data.interactionTarget,
    });
  },

  dispatchMissionEvent: (event) => {
    const state = get();
    const res = advanceMissionOnEvent(state.missions, event);
    if (!res.stepCompleted && res.missions === state.missions) return;

    let nextWallet = state.wallet;
    let nextTransactions = state.transactions;
    let nextOwnedVehicles = state.ownedVehicles;
    let nextChapters = state.unlockedChapters;
    let toast = state.toast;

    if (res.completedMission) {
      const m: MissionDefinition = res.completedMission;
      nextWallet += m.reward;
      nextTransactions = [
        {
          id: `tx_${Date.now()}`,
          timestamp: formatClockTime(state.worldTimeHours),
          title: `Mission Reward: ${m.title}`,
          amount: m.reward,
          balanceAfter: nextWallet,
        },
        ...state.transactions,
      ];
      if (m.unlocksVehicle && !nextOwnedVehicles.includes(m.unlocksVehicle)) {
        nextOwnedVehicles = [...nextOwnedVehicles, m.unlocksVehicle];
      }
      if (m.unlocksChapter && !nextChapters.includes(m.unlocksChapter)) {
        nextChapters = [...nextChapters, m.unlocksChapter];
      }
      toast = {
        id: Date.now(),
        title: `Mission Complete: ${m.title}`,
        detail: `+₹${m.reward} earned${m.unlocksVehicle ? ' · Rajdoot 350 Owned!' : ''}${m.unlocksChapter ? ` · ${m.unlocksChapter}` : ''}`,
        tone: 'gold',
      };
    } else if (res.stepCompleted) {
      const active = res.missions.find((m) => m.status === 'active');
      toast = {
        id: Date.now(),
        title: 'Objective Updated',
        detail: active ? 'Check your mission tracker for the next waypoint.' : undefined,
        tone: 'neutral',
      };
    }

    set({
      missions: res.missions,
      wallet: nextWallet,
      transactions: nextTransactions,
      ownedVehicles: nextOwnedVehicles,
      unlockedChapters: nextChapters,
      toast,
    });
  },

  openDialogue: (npcId) => {
    const npc = NPCS.find((n) => n.id === npcId);
    if (!npc) return;
    if (typeof document !== 'undefined') {
      document.exitPointerLock?.();
    }
    const prevMissions = get().missions;
    get().dispatchMissionEvent({ type: 'npc', npcId });
    const updatedMissions = get().missions;
    const missionChanged = updatedMissions !== prevMissions;

    set({
      activeDialogue: {
        npc,
        lineIndex: 0,
        missionNote: missionChanged ? 'Mission progress updated!' : undefined,
      },
    });
  },

  advanceDialogue: () => {
    const dlg = get().activeDialogue;
    if (!dlg) return;
    const totalLines = dlg.npc.dialogue.lines.length + 2; // greeting + lines + farewell
    if (dlg.lineIndex + 1 >= totalLines) {
      set({ activeDialogue: null });
    } else {
      set({ activeDialogue: { ...dlg, lineIndex: dlg.lineIndex + 1 } });
    }
  },

  closeDialogue: () => set({ activeDialogue: null }),

  purchaseShopItem: (item) => {
    const s = get();
    const res = validateAndApplyPurchase({
      item,
      wallet: s.wallet,
      ownedVehicles: s.ownedVehicles,
      ownedUpgrades: s.ownedUpgrades,
      worldTimeLabel: formatClockTime(s.worldTimeHours),
    });

    if (!res.ok) {
      set({
        toast: {
          id: Date.now(),
          title: 'Purchase Declined',
          detail: res.reason,
          tone: 'red',
        },
      });
      return { ok: false, reason: res.reason };
    }

    const nextHealth = Math.min(s.maxHealth, s.health + res.healthDelta);
    const nextStamina = Math.min(s.maxStamina, s.stamina + res.staminaDelta);
    const nextActiveVehicle =
      item.id === 'chambal_cruiser' ? 'chambal_cruiser' : s.activeVehicleId;

    set({
      wallet: res.newWallet,
      ownedVehicles: res.newOwnedVehicles,
      ownedUpgrades: res.newOwnedUpgrades,
      activeVehicleId: nextActiveVehicle,
      health: nextHealth,
      stamina: nextStamina,
      transactions: res.transaction ? [res.transaction, ...s.transactions] : s.transactions,
      toast: {
        id: Date.now(),
        title: `Purchased ${item.name}`,
        detail: `-₹${item.price} · Balance ₹${res.newWallet.toLocaleString('en-IN')}`,
        tone: 'green',
      },
    });
    return { ok: true };
  },

  applyConsumableRestore: (healthDelta, staminaDelta) =>
    set((s) => ({
      health: Math.min(s.maxHealth, s.health + healthDelta),
      stamina: Math.min(s.maxStamina, s.stamina + staminaDelta),
    })),

  showToast: (title, detail, tone = 'neutral') =>
    set({ toast: { id: Date.now(), title, detail, tone } }),

  clearToast: () => set({ toast: null }),
}));

export { SHOP_ITEMS };

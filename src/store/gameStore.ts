import { create } from 'zustand';
import {
  DEFAULT_SETTINGS,
  DISTRICT_LABELS,
  INITIAL_PLAYER_STATE,
  REGION_LABELS,
  SHOP_ITEMS,
  type DistrictId,
  type GamePhase,
  type GameSettings,
  type RegionId,
  type ShopItem,
} from '../config/gameConfig';
import type { BusStopPoint } from '../config/brajRegionsData';
import { MOTORCYCLE_SPAWN, NPCS, TRACTOR_SPAWN, type NpcDefinition } from '../config/worldData';
import {
  selectNpcDialogueSequence,
  type DialogueLineRecord,
} from '../config/dialogueData';
import {
  createIdleRaceState,
  startCheckpointRace,
  stepCheckpointRace,
  type ActivityType,
  type RaceRuntimeState,
} from '../game/activities/activitySystem';
import { npcVoiceManager } from '../game/audio/npcVoiceManager';
import {
  buildChoiceResponseLines,
  buildNpcDialogueChoices,
  inferDialogueLineAnimation,
} from '../game/npc/npcConversationSystem';
import {
  getNpcMemoryEntry,
  recordNpcServiceTransaction,
  recordNpcTopicMemory,
  recordNpcVisitMemory,
} from '../game/npc/npcMemory';
import type { DialogueChoice, NpcMemoryMap } from '../game/npc/npcTypes';
import {
  applyGarageRepairService,
  CHACHA_CHAI_MENU,
  getWorkStepsForNpc,
  KIRANA_COUNTER_ITEMS,
  type ChaiMenuItem,
  type GarageServiceId,
  type KiranaCounterItem,
} from '../game/npc/npcWorkActivities';
import {
  getVehicleSpec,
  paintVehicleColor,
  purchaseVehicleFromCatalog,
  repairOrRefuelVehicle,
} from '../game/vehicles/vehicleCatalog';
import {
  applyPlayerStrike,
  createIdleCombatState,
  startCombatEncounter,
  stepCombatTick,
  type CombatRuntimeState,
} from '../game/combat/combatSystem';
import {
  advanceMissionOnEvent,
  createInitialMissionStates,
  type MissionDefinition,
  type MissionRuntimeState,
  type TransactionRecord,
  validateAndApplyPurchase,
} from '../game/missions/missionLogic';
import {
  activateSideMission,
  advanceSideMissionOnEvent,
  createInitialSideMissionStates,
  type MissionEvent,
  type SideMissionRuntimeState,
} from '../game/missions/missionManager';
import { getReputationStatus } from '../game/progression/reputationSystem';
import {
  hasSavedGame,
  loadGameFromIndexedDB,
  SAVE_VERSION,
  saveGameToIndexedDB,
  type SaveGamePayload,
} from '../services/saveService';

export interface ActiveDialogue {
  npc: NpcDefinition;
  lines: DialogueLineRecord[];
  lineIndex: number;
  missionNote?: string;
  choices: DialogueChoice[];
  activeServicePanel: 'none' | 'chai_counter' | 'kirana_counter' | 'garage_counter';
  workStatus?: { label: string; hindiLabel: string } | null;
}

export interface InteractionTarget {
  type:
    | 'npc'
    | 'motorcycle'
    | 'tractor'
    | 'fleet'
    | 'showroom'
    | 'fuel_rest'
    | 'combat'
    | 'activity'
    | 'pickup';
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

export type ActiveModalActivity = 'cricket' | 'kite' | 'tea_brew' | 'photo_hunt' | null;

export interface GameStoreState {
  phase: GamePhase;
  hasSave: boolean;
  settingsOpen: boolean;
  creditsOpen: boolean;
  shopOpen: boolean;
  showroomOpen: boolean;
  fullMapOpen: boolean;
  journalOpen: boolean;
  activeActivity: ActiveModalActivity;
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
  region: RegionId;
  district: DistrictId;
  locationName: string;
  sacredZoneName: string | null;
  discoveredRegions: RegionId[];

  // Vehicle & Fleet state
  isRiding: boolean;
  isDrivingTractor: boolean;
  activeFleetVehicleId: string | null;
  fleetAltitude: number;
  fleetEnergyPct: number;
  speedKmh: number;
  vehicleGear: number | 'R';
  vehicleRpmPct: number;
  hornActive: boolean;
  motorcyclePos: { x: number; y: number; z: number };
  motorcycleYaw: number;
  tractorPos: { x: number; y: number; z: number };
  tractorYaw: number;
  ownedVehicles: string[];
  ownedUpgrades: string[];
  activeVehicleId: string;
  vehicleColors: Record<string, string>;
  vehicleHealth: Record<string, number>;
  vehicleEnergy: Record<string, number>;
  pendingSummonVehicleId: string | null;
  pendingTeleportTarget: { x: number; z: number; yaw?: number } | null;

  // Missions, Side Missions, Reputation & Progression
  missions: MissionRuntimeState[];
  sideMissions: SideMissionRuntimeState[];
  activeSideMissionId: string | null;
  reputationXp: number;
  equippedOutfit: string;
  equippedAccessory: string;
  unlockedLocations: string[];
  unlockedProperties: string[];
  achievements: string[];
  capturedLandmarks: string[];
  bestTrialTimeSec: number | null;
  transactions: TransactionRecord[];
  unlockedChapters: string[];
  npcVisitCounts: Record<string, number>;
  npcMemory: NpcMemoryMap;
  kiranaInventory: Record<string, number>;
  pendingNpcServiceAnim: {
    npcId: string;
    kind: 'serve_chai' | 'weigh_pack' | 'repair_bike';
    ts: number;
  } | null;
  interactionTarget: InteractionTarget | null;
  toast: ToastNotice | null;

  // Combat & Races
  combat: CombatRuntimeState;
  race: RaceRuntimeState;

  // Settings
  settings: GameSettings;

  // Actions
  setPhase: (phase: GamePhase) => void;
  setSettingsOpen: (open: boolean) => void;
  setCreditsOpen: (open: boolean) => void;
  setShopOpen: (open: boolean) => void;
  setShowroomOpen: (open: boolean) => void;
  setFullMapOpen: (open: boolean) => void;
  setJournalOpen: (open: boolean) => void;
  openActivity: (activity: ActiveModalActivity) => void;
  closeActivity: () => void;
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
    region: RegionId;
    district: DistrictId;
    sacredZoneName: string | null;
    isRiding: boolean;
    isDrivingTractor: boolean;
    activeFleetVehicleId: string | null;
    fleetAltitude: number;
    fleetEnergyPct: number;
    speedKmh: number;
    vehicleGear?: number | 'R';
    vehicleRpmPct?: number;
    hornActive?: boolean;
    motorcyclePos: { x: number; y: number; z: number };
    motorcycleYaw: number;
    tractorPos: { x: number; y: number; z: number };
    tractorYaw: number;
    interactionTarget: InteractionTarget | null;
  }) => void;

  discoverRegion: (region: RegionId) => void;
  buyShowroomVehicle: (vehicleId: string) => { ok: boolean; reason?: string };
  paintVehicle: (vehicleId: string, colorHex: string) => void;
  refuelRepairVehicle: (vehicleId: string, atStation?: boolean) => { ok: boolean; reason?: string };
  summonFleetVehicle: (vehicleId: string) => void;
  travelViaTransport: (stop: BusStopPoint, isFerry: boolean) => { ok: boolean; reason?: string };
  clearPendingEngineRequests: () => void;

  dispatchMissionEvent: (event: MissionEvent) => void;
  acceptSideMission: (missionId: string) => void;

  // Combat & Boss actions
  startCombat: (enemyId: string) => void;
  playerStrike: (distToEnemy: number, playerStamina: number) => {
    hit: boolean;
    staminaCost: number;
    enemyDefeated: boolean;
    enemyId: string | null;
  };
  tickCombat: (dt: number, distToEnemy: number, playerAirborne: boolean) => {
    playerDamageTaken: number;
    shockwaveTriggered: boolean;
  };

  // Activities & Races
  startRace: (mode: 'time_trial' | 'street_race') => void;
  tickRace: (dt: number, x: number, z: number) => {
    checkpointReached: boolean;
    finished: boolean;
    won: boolean;
  };
  capturePhotoLandmark: (landmarkId: string, landmarkName: string) => void;
  completeMinigameActivity: (
    activityId: ActivityType,
    won: boolean,
    summary: string,
  ) => void;

  // Wardrobe
  equipWardrobe: (slot: 'outfit' | 'accessory', itemId: string) => void;

  openDialogue: (npcId: string, workStatus?: { label: string; hindiLabel: string } | null) => void;
  selectDialogueChoice: (choiceId: string) => void;
  orderChaiFromChacha: (chaiId: ChaiMenuItem['id']) => { ok: boolean; reason?: string };
  buyKiranaCounterItem: (itemId: KiranaCounterItem['id']) => { ok: boolean; reason?: string };
  performGarageRepair: (serviceId: GarageServiceId) => { ok: boolean; reason?: string };
  clearNpcServiceAnim: () => void;
  advanceDialogue: () => void;
  closeDialogue: () => void;
  playCurrentDialogueVoice: () => void;
  stopDialogueVoice: () => void;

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
  showroomOpen: false,
  fullMapOpen: false,
  journalOpen: false,
  activeActivity: null,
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
  region: 'mathura',
  district: 'old_town',
  locationName: DISTRICT_LABELS.old_town.name,
  sacredZoneName: null,
  discoveredRegions: ['mathura'],

  isRiding: false,
  isDrivingTractor: false,
  activeFleetVehicleId: null,
  fleetAltitude: 0,
  fleetEnergyPct: 100,
  speedKmh: 0,
  vehicleGear: 1,
  vehicleRpmPct: 0,
  hornActive: false,
  motorcyclePos: { x: MOTORCYCLE_SPAWN.x, y: MOTORCYCLE_SPAWN.y, z: MOTORCYCLE_SPAWN.z },
  motorcycleYaw: MOTORCYCLE_SPAWN.yaw,
  tractorPos: { x: TRACTOR_SPAWN.x, y: TRACTOR_SPAWN.y, z: TRACTOR_SPAWN.z },
  tractorYaw: TRACTOR_SPAWN.yaw,
  ownedVehicles: [],
  ownedUpgrades: [],
  activeVehicleId: 'rajdoot_350',
  vehicleColors: {},
  vehicleHealth: {},
  vehicleEnergy: {},
  pendingSummonVehicleId: null,
  pendingTeleportTarget: null,

  missions: createInitialMissionStates(),
  sideMissions: createInitialSideMissionStates(),
  activeSideMissionId: null,
  reputationXp: 0,
  equippedOutfit: 'kurta_classic',
  equippedAccessory: 'none',
  unlockedLocations: ['Purana Shahar', 'Bada Bazaar', 'Shastri Nagar', 'NH-19 Highway'],
  unlockedProperties: [],
  achievements: [],
  capturedLandmarks: [],
  bestTrialTimeSec: null,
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
  npcVisitCounts: {},
  npcMemory: {},
  kiranaInventory: {},
  pendingNpcServiceAnim: null,
  interactionTarget: null,
  toast: null,
  combat: createIdleCombatState(),
  race: createIdleRaceState(),
  settings: { ...DEFAULT_SETTINGS },

  setPhase: (phase) => {
    if (phase !== 'playing') {
      npcVoiceManager.stop();
    }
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
  setShopOpen: (open) => {
    if (open) npcVoiceManager.stop();
    set({
      shopOpen: open,
      showroomOpen: open ? false : get().showroomOpen,
      journalOpen: open ? false : get().journalOpen,
      fullMapOpen: open ? false : get().fullMapOpen,
    });
  },
  setShowroomOpen: (open) => {
    if (open) {
      npcVoiceManager.stop();
      if (typeof document !== 'undefined') document.exitPointerLock?.();
    }
    set({
      showroomOpen: open,
      shopOpen: open ? false : get().shopOpen,
      journalOpen: open ? false : get().journalOpen,
      fullMapOpen: open ? false : get().fullMapOpen,
    });
  },
  setFullMapOpen: (open) => {
    if (open) npcVoiceManager.stop();
    set({
      fullMapOpen: open,
      journalOpen: open ? false : get().journalOpen,
      showroomOpen: open ? false : get().showroomOpen,
    });
  },
  setJournalOpen: (open) => {
    if (open) {
      npcVoiceManager.stop();
      if (typeof document !== 'undefined') document.exitPointerLock?.();
    }
    set({
      journalOpen: open,
      fullMapOpen: open ? false : get().fullMapOpen,
      shopOpen: open ? false : get().shopOpen,
      showroomOpen: open ? false : get().showroomOpen,
    });
  },
  openActivity: (activity) => {
    npcVoiceManager.stop();
    if (typeof document !== 'undefined') document.exitPointerLock?.();
    set({
      activeActivity: activity,
      journalOpen: false,
      fullMapOpen: false,
      shopOpen: false,
      showroomOpen: false,
    });
  },
  closeActivity: () => set({ activeActivity: null }),

  updateSettings: (partial) => {
    const prev = get().settings;
    const next = { ...prev, ...partial };
    set({ settings: next });

    if (next.muted || !next.voiceEnabled) {
      npcVoiceManager.stop();
    } else if (
      get().activeDialogue &&
      (partial.voiceLanguage !== undefined ||
        partial.voiceVolume !== undefined ||
        partial.masterVolume !== undefined)
    ) {
      get().playCurrentDialogueVoice();
    }
  },

  startNewGame: () => {
    npcVoiceManager.stop();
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
      showroomOpen: false,
      fullMapOpen: false,
      journalOpen: false,
      activeActivity: null,
      activeDialogue: null,
      playerPos: { ...INITIAL_PLAYER_STATE.position },
      playerYaw: INITIAL_PLAYER_STATE.yaw,
      health: INITIAL_PLAYER_STATE.health,
      stamina: INITIAL_PLAYER_STATE.stamina,
      wallet: INITIAL_PLAYER_STATE.wallet,
      worldTimeHours: INITIAL_PLAYER_STATE.worldTimeHours,
      dayNumber: INITIAL_PLAYER_STATE.dayNumber,
      region: 'mathura',
      district: 'old_town',
      locationName: DISTRICT_LABELS.old_town.name,
      sacredZoneName: null,
      discoveredRegions: ['mathura'],
      isRiding: false,
      isDrivingTractor: false,
      activeFleetVehicleId: null,
      fleetAltitude: 0,
      fleetEnergyPct: 100,
      speedKmh: 0,
      vehicleGear: 1,
      vehicleRpmPct: 0,
      hornActive: false,
      motorcyclePos: { x: MOTORCYCLE_SPAWN.x, y: MOTORCYCLE_SPAWN.y, z: MOTORCYCLE_SPAWN.z },
      motorcycleYaw: MOTORCYCLE_SPAWN.yaw,
      tractorPos: { x: TRACTOR_SPAWN.x, y: TRACTOR_SPAWN.y, z: TRACTOR_SPAWN.z },
      tractorYaw: TRACTOR_SPAWN.yaw,
      ownedVehicles: [],
      ownedUpgrades: [],
      activeVehicleId: 'rajdoot_350',
      vehicleColors: {},
      vehicleHealth: {},
      vehicleEnergy: {},
      pendingSummonVehicleId: null,
      pendingTeleportTarget: null,
      missions: createInitialMissionStates(),
      sideMissions: createInitialSideMissionStates(),
      activeSideMissionId: null,
      reputationXp: 0,
      equippedOutfit: 'kurta_classic',
      equippedAccessory: 'none',
      unlockedLocations: ['Purana Shahar', 'Bada Bazaar', 'Shastri Nagar', 'NH-19 Highway'],
      unlockedProperties: [],
      achievements: [],
      capturedLandmarks: [],
      bestTrialTimeSec: null,
      combat: createIdleCombatState(),
      race: createIdleRaceState(),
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
      npcVisitCounts: {},
      npcMemory: {},
      kiranaInventory: {},
      pendingNpcServiceAnim: null,
      interactionTarget: null,
      toast: {
        id: Date.now(),
        title: 'Chapter 1: Homecoming — The Rise and Fall of Bhau',
        detail: 'Explore Purana Shahar & greet Chacha Ram at his Chai Tapri.',
        tone: 'gold',
      },
    });
  },

  continueSavedGame: async () => {
    npcVoiceManager.stop();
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
      showroomOpen: false,
      fullMapOpen: false,
      journalOpen: false,
      activeActivity: null,
      activeDialogue: null,
      playerPos: save.playerPosition,
      playerYaw: save.playerYaw,
      health: save.health,
      stamina: save.stamina,
      wallet: save.wallet,
      missions: save.missions,
      sideMissions: save.sideMissions,
      activeSideMissionId: save.activeSideMissionId,
      reputationXp: save.reputationXp,
      equippedOutfit: save.equippedOutfit,
      equippedAccessory: save.equippedAccessory,
      unlockedLocations: save.unlockedLocations,
      discoveredRegions: save.discoveredRegions,
      unlockedProperties: save.unlockedProperties,
      achievements: save.achievements,
      capturedLandmarks: save.capturedLandmarks,
      bestTrialTimeSec: save.bestTrialTimeSec,
      ownedVehicles: save.ownedVehicles,
      ownedUpgrades: save.ownedUpgrades,
      activeVehicleId: save.activeVehicleId || 'rajdoot_350',
      activeFleetVehicleId: save.activeFleetVehicleId ?? null,
      vehicleColors: save.vehicleColors ?? {},
      vehicleHealth: save.vehicleHealth ?? {},
      vehicleEnergy: save.vehicleEnergy ?? {},
      pendingSummonVehicleId: null,
      pendingTeleportTarget: null,
      motorcyclePos: save.motorcyclePos,
      motorcycleYaw: save.motorcycleYaw,
      isRiding: save.isRiding,
      tractorPos: save.tractorPos,
      tractorYaw: save.tractorYaw,
      isDrivingTractor: save.isDrivingTractor,
      speedKmh: 0,
      vehicleGear: 1,
      vehicleRpmPct: 0,
      hornActive: false,
      worldTimeHours: save.worldTimeHours,
      dayNumber: save.dayNumber,
      transactions: save.transactions,
      unlockedChapters: save.unlockedChapters,
      npcMemory: save.npcMemory ?? {},
      kiranaInventory: save.kiranaInventory ?? {},
      pendingNpcServiceAnim: null,
      combat: createIdleCombatState(),
      race: createIdleRaceState(),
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
      version: SAVE_VERSION,
      savedAt: new Date().toISOString(),
      playerPosition: s.playerPos,
      playerYaw: s.playerYaw,
      health: s.health,
      stamina: s.stamina,
      wallet: s.wallet,
      missions: s.missions,
      sideMissions: s.sideMissions,
      activeSideMissionId: s.activeSideMissionId,
      reputationXp: s.reputationXp,
      equippedOutfit: s.equippedOutfit,
      equippedAccessory: s.equippedAccessory,
      unlockedLocations: s.unlockedLocations,
      discoveredRegions: s.discoveredRegions,
      unlockedProperties: s.unlockedProperties,
      achievements: s.achievements,
      capturedLandmarks: s.capturedLandmarks,
      bestTrialTimeSec: s.bestTrialTimeSec,
      ownedVehicles: s.ownedVehicles,
      ownedUpgrades: s.ownedUpgrades,
      activeVehicleId: s.activeVehicleId,
      activeFleetVehicleId: s.activeFleetVehicleId,
      vehicleColors: s.vehicleColors,
      vehicleHealth: s.vehicleHealth,
      vehicleEnergy: s.vehicleEnergy,
      motorcyclePos: s.motorcyclePos,
      motorcycleYaw: s.motorcycleYaw,
      isRiding: s.isRiding,
      tractorPos: s.tractorPos,
      tractorYaw: s.tractorYaw,
      isDrivingTractor: s.isDrivingTractor,
      currentLocation: s.locationName,
      worldTimeHours: s.worldTimeHours,
      dayNumber: s.dayNumber,
      transactions: s.transactions,
      unlockedChapters: s.unlockedChapters,
      npcMemory: s.npcMemory,
      kiranaInventory: s.kiranaInventory,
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
      region: data.region,
      district: data.district,
      locationName,
      sacredZoneName: data.sacredZoneName,
      isRiding: data.isRiding,
      isDrivingTractor: data.isDrivingTractor,
      activeFleetVehicleId: data.activeFleetVehicleId,
      fleetAltitude: data.fleetAltitude,
      fleetEnergyPct: data.fleetEnergyPct,
      speedKmh: data.speedKmh,
      vehicleGear: data.vehicleGear ?? 1,
      vehicleRpmPct: data.vehicleRpmPct ?? 0,
      hornActive: data.hornActive ?? false,
      motorcyclePos: data.motorcyclePos,
      motorcycleYaw: data.motorcycleYaw,
      tractorPos: data.tractorPos,
      tractorYaw: data.tractorYaw,
      interactionTarget: data.interactionTarget,
    });
  },

  discoverRegion: (region) => {
    const s = get();
    if (s.discoveredRegions.includes(region)) return;
    const label = REGION_LABELS[region];
    set({
      discoveredRegions: [...s.discoveredRegions, region],
      toast: {
        id: Date.now(),
        title: `New Region Discovered: ${label.name} (${label.hindi})`,
        detail: `${label.tagline} · Bus & Ghat travel unlocked!`,
        tone: 'gold',
      },
    });
  },

  buyShowroomVehicle: (vehicleId) => {
    const s = get();
    const res = purchaseVehicleFromCatalog({
      vehicleId,
      wallet: s.wallet,
      ownedVehicles: s.ownedVehicles,
      worldTimeLabel: formatClockTime(s.worldTimeHours),
    });
    if (!res.ok) {
      set({
        toast: {
          id: Date.now(),
          title: 'Showroom Notice',
          detail: res.reason,
          tone: 'red',
        },
      });
      return { ok: false, reason: res.reason };
    }
    const spec = getVehicleSpec(vehicleId);
    set({
      wallet: res.newWallet,
      ownedVehicles: res.newOwnedVehicles,
      transactions: res.transaction ? [res.transaction, ...s.transactions] : s.transactions,
      activeVehicleId:
        vehicleId === 'chambal_cruiser' || vehicleId === 'rajdoot_350'
          ? vehicleId
          : s.activeVehicleId,
      toast: {
        id: Date.now(),
        title: `Purchased ${spec?.name ?? vehicleId}!`,
        detail: `Added to your Braj Garage · Balance ₹${res.newWallet.toLocaleString('en-IN')}`,
        tone: 'green',
      },
    });
    return { ok: true };
  },

  paintVehicle: (vehicleId, colorHex) => {
    set((s) => ({
      vehicleColors: paintVehicleColor(s.vehicleColors, vehicleId, colorHex),
      toast: {
        id: Date.now(),
        title: 'Custom Paint Applied',
        detail: `Updated livery for ${getVehicleSpec(vehicleId)?.name ?? vehicleId}.`,
        tone: 'gold',
      },
    }));
  },

  refuelRepairVehicle: (vehicleId, atStation = false) => {
    const s = get();
    const res = repairOrRefuelVehicle({
      vehicleId,
      wallet: s.wallet,
      vehicleHealth: s.vehicleHealth,
      vehicleEnergy: s.vehicleEnergy,
      freeStation: atStation,
    });
    if (!res.ok) {
      set({
        toast: {
          id: Date.now(),
          title: 'Service Declined',
          detail: res.reason,
          tone: 'red',
        },
      });
      return { ok: false, reason: res.reason };
    }
    set({
      wallet: res.newWallet,
      vehicleHealth: res.newHealth,
      vehicleEnergy: res.newEnergy,
      fleetEnergyPct: 100,
      toast: {
        id: Date.now(),
        title: atStation ? 'Refueled & Recharged (100%)' : 'Showroom Service Complete',
        detail: `-₹${res.cost} · ${getVehicleSpec(vehicleId)?.name ?? 'Vehicle'} ready for the road!`,
        tone: 'green',
      },
    });
    return { ok: true };
  },

  summonFleetVehicle: (vehicleId) => {
    const spec = getVehicleSpec(vehicleId);
    set({
      pendingSummonVehicleId: vehicleId,
      showroomOpen: false,
      toast: {
        id: Date.now(),
        title: `${spec?.name ?? 'Vehicle'} Delivered!`,
        detail:
          spec?.category === 'water'
            ? 'Moored in the nearby Yamuna channel.'
            : 'Parked right beside you — press E to board!',
        tone: 'gold',
      },
    });
  },

  travelViaTransport: (stop, isFerry) => {
    const s = get();
    if (!s.discoveredRegions.includes(stop.region)) {
      const regName = REGION_LABELS[stop.region].name;
      const reason = `Discover ${regName} via road, bridge, or Yamuna boat first before buying a ticket.`;
      set({
        toast: {
          id: Date.now(),
          title: 'Route Locked',
          detail: reason,
          tone: 'red',
        },
      });
      return { ok: false, reason };
    }
    if (s.wallet < stop.fare) {
      const reason = `Need ₹${stop.fare} for ${isFerry ? 'Ghat Ferry' : 'Bus'} ticket.`;
      set({
        toast: {
          id: Date.now(),
          title: 'Insufficient Fare',
          detail: reason,
          tone: 'red',
        },
      });
      return { ok: false, reason };
    }
    const newWallet = s.wallet - stop.fare;
    set({
      wallet: newWallet,
      fullMapOpen: false,
      pendingTeleportTarget: { x: stop.x, z: stop.z },
      transactions: [
        {
          id: `tx_travel_${stop.id}_${Date.now()}`,
          timestamp: formatClockTime(s.worldTimeHours),
          title: `${isFerry ? 'Ghat Ferry' : 'Braj Bus'}: ${stop.name}`,
          amount: -stop.fare,
          balanceAfter: newWallet,
        },
        ...s.transactions,
      ],
      toast: {
        id: Date.now(),
        title: `Arrived at ${stop.name}`,
        detail: `${isFerry ? 'Yamuna Ferry' : 'Express Bus'} ticket ₹${stop.fare}`,
        tone: 'green',
      },
    });
    return { ok: true };
  },

  clearPendingEngineRequests: () =>
    set({ pendingSummonVehicleId: null, pendingTeleportTarget: null }),

  dispatchMissionEvent: (event) => {
    const state = get();
    const mainRes = advanceMissionOnEvent(state.missions, event);
    const sideRes = advanceSideMissionOnEvent(
      state.sideMissions,
      state.activeSideMissionId,
      event,
    );

    const mainChanged = mainRes.stepCompleted || mainRes.missions !== state.missions;
    const sideChanged = sideRes.stepCompleted || sideRes.sideMissions !== state.sideMissions;
    if (!mainChanged && !sideChanged) return;

    let nextWallet = state.wallet;
    let nextRep = state.reputationXp;
    let nextTransactions = state.transactions;
    let nextOwnedVehicles = state.ownedVehicles;
    let nextOwnedUpgrades = state.ownedUpgrades;
    let nextChapters = state.unlockedChapters;
    let nextLocations = state.unlockedLocations;
    let nextProperties = state.unlockedProperties;
    let nextAchievements = state.achievements;
    let toast = state.toast;

    const addAchievement = (id?: string) => {
      if (id && !nextAchievements.includes(id)) {
        nextAchievements = [...nextAchievements, id];
      }
    };

    if (mainRes.completedMission) {
      const m: MissionDefinition = mainRes.completedMission;
      nextWallet += m.reward;
      nextRep += m.reputationReward;
      nextTransactions = [
        {
          id: `tx_m_${Date.now()}`,
          timestamp: formatClockTime(state.worldTimeHours),
          title: `Story Reward: ${m.title}`,
          amount: m.reward,
          balanceAfter: nextWallet,
        },
        ...nextTransactions,
      ];
      if (m.unlocksVehicle && !nextOwnedVehicles.includes(m.unlocksVehicle)) {
        nextOwnedVehicles = [...nextOwnedVehicles, m.unlocksVehicle];
      }
      if (m.unlocksUpgrade && !nextOwnedUpgrades.includes(m.unlocksUpgrade)) {
        nextOwnedUpgrades = [...nextOwnedUpgrades, m.unlocksUpgrade];
      }
      if (m.unlocksChapter && !nextChapters.includes(m.unlocksChapter)) {
        nextChapters = [...nextChapters, m.unlocksChapter];
      }
      if (m.unlocksLocation && !nextLocations.includes(m.unlocksLocation)) {
        nextLocations = [...nextLocations, m.unlocksLocation];
      }
      if (m.unlocksProperty && !nextProperties.includes(m.unlocksProperty)) {
        nextProperties = [...nextProperties, m.unlocksProperty];
      }
      addAchievement(m.achievementId);

      toast = {
        id: Date.now(),
        title: `Story Complete: ${m.title}`,
        detail: `+₹${m.reward} · +${m.reputationReward} Rep${m.unlocksProperty ? ` · ${m.unlocksProperty} Unlocked!` : ''}`,
        tone: 'gold',
      };
    } else if (mainRes.stepCompleted) {
      const active = mainRes.missions.find((m) => m.status === 'active');
      toast = {
        id: Date.now(),
        title: 'Story Objective Updated',
        detail: active ? 'Check your mission tracker for the next step.' : undefined,
        tone: 'neutral',
      };
    }

    if (sideRes.completedSideMission) {
      const sm = sideRes.completedSideMission;
      addAchievement(sm.achievementId);
      if (sideRes.grantFirstTimeReward) {
        nextWallet += sm.reward;
        nextRep += sm.reputationReward;
        nextTransactions = [
          {
            id: `tx_sm_${Date.now()}`,
            timestamp: formatClockTime(state.worldTimeHours),
            title: `Side Mission: ${sm.title}`,
            amount: sm.reward,
            balanceAfter: nextWallet,
          },
          ...nextTransactions,
        ];
        toast = {
          id: Date.now(),
          title: `Side Mission Complete: ${sm.title}`,
          detail: `+₹${sm.reward} earned · +${sm.reputationReward} Rep`,
          tone: 'green',
        };
      } else {
        toast = {
          id: Date.now(),
          title: `Replayed: ${sm.title}`,
          detail: 'Skill run complete! Reward already claimed earlier.',
          tone: 'neutral',
        };
      }
    } else if (sideRes.stepCompleted && !mainRes.completedMission) {
      toast = {
        id: Date.now(),
        title: 'Side Quest Updated',
        detail: 'Step complete — check your HUD or Journal.',
        tone: 'neutral',
      };
    }

    const repInfo = getReputationStatus(nextRep);
    for (const prop of repInfo.unlockedProperties) {
      if (!nextProperties.includes(prop)) nextProperties = [...nextProperties, prop];
    }
    if (repInfo.tier.level >= 5) {
      addAchievement('ach_legend_braj');
    }

    set({
      missions: mainRes.missions,
      sideMissions: sideRes.sideMissions,
      activeSideMissionId: sideRes.activeSideMissionId,
      wallet: nextWallet,
      reputationXp: nextRep,
      transactions: nextTransactions,
      ownedVehicles: nextOwnedVehicles,
      ownedUpgrades: nextOwnedUpgrades,
      unlockedChapters: nextChapters,
      unlockedLocations: nextLocations,
      unlockedProperties: nextProperties,
      achievements: nextAchievements,
      toast,
    });
  },

  acceptSideMission: (missionId) => {
    const res = activateSideMission(get().sideMissions, missionId);
    if (!res.activated) return;
    set({
      sideMissions: res.sideMissions,
      activeSideMissionId: res.activeSideMissionId,
      toast: {
        id: Date.now(),
        title: `Side Mission Active: ${res.activated.title}`,
        detail: res.activated.steps[0]?.label,
        tone: 'gold',
      },
    });
  },

  startCombat: (enemyId) => {
    const encounter = startCombatEncounter(enemyId);
    if (!encounter.active) return;
    set({
      combat: encounter,
      toast: {
        id: Date.now(),
        title: encounter.introBanner ?? `Confrontation: ${encounter.enemyName}`,
        detail: 'Press F to strike · Jump (Space) over red shockwaves!',
        tone: 'red',
      },
    });
  },

  playerStrike: (distToEnemy, playerStamina) => {
    const state = get();
    const res = applyPlayerStrike(state.combat, distToEnemy, playerStamina);
    const enemyId = state.combat.enemyId;
    set({ combat: res.nextState });

    if (res.enemyDefeated && enemyId) {
      get().dispatchMissionEvent({ type: 'combat', targetId: enemyId });
      set({
        toast: {
          id: Date.now(),
          title:
            enemyId === 'bhau_singh'
              ? 'Mahendra "Bhau" Singh Defeated!'
              : `${state.combat.enemyName} Defeated!`,
          detail:
            enemyId === 'bhau_singh'
              ? 'Bhau’s reign ends — speak to Chacha Ram to celebrate peace!'
              : 'Townsfolk breathe easier. Check your objective.',
          tone: 'gold',
        },
      });
    }
    return {
      hit: res.hit,
      staminaCost: res.staminaCost,
      enemyDefeated: res.enemyDefeated,
      enemyId,
    };
  },

  tickCombat: (dt, distToEnemy, playerAirborne) => {
    const state = get();
    if (!state.combat.active) {
      return { playerDamageTaken: 0, shockwaveTriggered: false };
    }
    const prevStage = state.combat.bossStage;
    const res = stepCombatTick(state.combat, dt, distToEnemy, playerAirborne);
    set({ combat: res.nextState });
    if (res.nextState.bossStage > prevStage && res.nextState.isBoss) {
      set({
        toast: {
          id: Date.now(),
          title: res.nextState.stageLabel,
          detail: 'Bhau’s shockwaves speed up — time your jumps!',
          tone: 'red',
        },
      });
    }
    return {
      playerDamageTaken: res.playerDamageTaken,
      shockwaveTriggered: res.shockwaveTriggered,
    };
  },

  startRace: (mode) => {
    const race = startCheckpointRace(mode);
    set({
      race,
      journalOpen: false,
      fullMapOpen: false,
      toast: {
        id: Date.now(),
        title: mode === 'street_race' ? 'Closed Street Race Started!' : 'Motorcycle Time Trial Started!',
        detail: `Hit ${race.checkpoints.length} checkpoints under ${race.targetSec}s!`,
        tone: 'gold',
      },
    });
  },

  tickRace: (dt, x, z) => {
    const state = get();
    if (!state.race.active) {
      return { checkpointReached: false, finished: false, won: false };
    }
    const res = stepCheckpointRace(state.race, dt, x, z);
    let nextBest = state.bestTrialTimeSec;
    if (res.finished && res.won) {
      nextBest =
        nextBest === null
          ? Number(res.nextState.elapsedSec.toFixed(1))
          : Math.min(nextBest, Number(res.nextState.elapsedSec.toFixed(1)));
    }
    set({ race: res.nextState, bestTrialTimeSec: nextBest });

    if (res.finished && state.race.mode) {
      get().completeMinigameActivity(
        state.race.mode,
        res.won,
        res.won
          ? `Finished in ${res.nextState.elapsedSec.toFixed(1)}s!`
          : `Time ${res.nextState.elapsedSec.toFixed(1)}s exceeded ${state.race.targetSec}s target.`,
      );
    }
    return {
      checkpointReached: res.checkpointReached,
      finished: res.finished,
      won: res.won,
    };
  },

  capturePhotoLandmark: (landmarkId, landmarkName) => {
    const s = get();
    const already = s.capturedLandmarks.includes(landmarkId);
    const nextLandmarks = already ? s.capturedLandmarks : [...s.capturedLandmarks, landmarkId];
    set({
      capturedLandmarks: nextLandmarks,
      toast: {
        id: Date.now(),
        title: already ? `Snapshot: ${landmarkName}` : `Captured: ${landmarkName} (${nextLandmarks.length}/3)`,
        detail: already ? 'Landmark already in album.' : 'Iconic Brajpur view saved!',
        tone: already ? 'neutral' : 'gold',
      },
    });
    if (!already) {
      get().dispatchMissionEvent({
        type: 'activity',
        activityId: 'photo_hunt',
        countDelta: 1,
        won: true,
      });
    }
  },

  completeMinigameActivity: (activityId, won, summary) => {
    const state = get();
    if (won) {
      state.dispatchMissionEvent({
        type: 'activity',
        activityId,
        countDelta: 1,
        won: true,
      });
    }

    // Small friendly open-world tip for pure free-roam minigames when no side mission is consuming it
    const activeSide = get().activeSideMissionId;
    const isSideMatching =
      activeSide &&
      get().sideMissions.some((sm) => sm.id === activeSide && sm.status === 'active');

    if (won && !isSideMatching) {
      const tip = activityId === 'cricket' ? 120 : activityId === 'kite' ? 100 : activityId === 'tea_brew' ? 75 : 150;
      const nextWallet = get().wallet + tip;
      const nextRep = get().reputationXp + 15;
      set({
        wallet: nextWallet,
        reputationXp: nextRep,
        toast: {
          id: Date.now(),
          title: 'Activity Complete!',
          detail: `${summary} · +₹${tip} & +15 Rep`,
          tone: 'green',
        },
      });
    } else if (!won) {
      set({
        toast: {
          id: Date.now(),
          title: 'Nice Try!',
          detail: summary,
          tone: 'neutral',
        },
      });
    }
  },

  equipWardrobe: (slot, itemId) => {
    set((s) => ({
      ...(slot === 'outfit' ? { equippedOutfit: itemId } : { equippedAccessory: itemId }),
      toast: {
        id: Date.now(),
        title: 'Wardrobe Updated',
        detail: `Equipped ${itemId.replace(/_/g, ' ')}`,
        tone: 'green',
      },
    }));
  },

  openDialogue: (npcId, workStatus = null) => {
    const npc = NPCS.find((n) => n.id === npcId);
    if (!npc) return;
    if (typeof document !== 'undefined') {
      document.exitPointerLock?.();
    }
    const prevMissions = get().missions;
    const prevCompletedCount = prevMissions.filter((m) => m.status === 'completed').length;
    get().dispatchMissionEvent({ type: 'npc', npcId });
    const updatedMissions = get().missions;
    const nextCompletedCount = updatedMissions.filter((m) => m.status === 'completed').length;
    const missionChanged = updatedMissions !== prevMissions;
    const missionJustCompleted = nextCompletedCount > prevCompletedCount;

    const prevVisit = get().npcVisitCounts[npcId] ?? 0;
    const rawLines = selectNpcDialogueSequence({
      npcId,
      missions: updatedMissions,
      visitCount: prevVisit,
      missionJustCompleted,
      isShopkeeper: npc.isShopkeeper,
    });
    const lines = rawLines.map((l) => ({
      ...l,
      ...inferDialogueLineAnimation(l, npc),
    }));

    const curState = get();
    const nextMemory = recordNpcVisitMemory(
      curState.npcMemory,
      npcId,
      curState.dayNumber,
      curState.worldTimeHours,
    );
    const entry = getNpcMemoryEntry(nextMemory, npcId);
    const choices = buildNpcDialogueChoices({
      npc,
      missions: updatedMissions,
      memory: entry,
    });

    set((s) => ({
      npcVisitCounts: { ...s.npcVisitCounts, [npcId]: prevVisit + 1 },
      npcMemory: nextMemory,
      activeDialogue: {
        npc,
        lines,
        lineIndex: 0,
        choices,
        activeServicePanel: 'none',
        workStatus,
        missionNote: missionJustCompleted
          ? 'Mission Completed!'
          : missionChanged
            ? 'Mission progress updated!'
            : undefined,
      },
    }));

    const firstLine = lines[0];
    if (firstLine) {
      const s = get().settings;
      void npcVoiceManager.playLine({
        line: firstLine,
        language: s.voiceLanguage,
        voiceEnabled: s.voiceEnabled && !s.muted,
        volume: s.muted ? 0 : s.masterVolume * s.voiceVolume,
        userGesture: true,
      });
    }
  },

  selectDialogueChoice: (choiceId) => {
    const state = get();
    const dlg = state.activeDialogue;
    if (!dlg) return;
    const choice = dlg.choices.find((c) => c.id === choiceId);
    if (!choice) return;

    if (choice.actionType === 'close') {
      get().closeDialogue();
      return;
    }
    if (choice.actionType === 'open_shop') {
      get().closeDialogue();
      get().setShopOpen(true);
      return;
    }
    if (choice.actionType === 'open_showroom') {
      get().closeDialogue();
      get().setShowroomOpen(true);
      return;
    }

    const nextMemory = recordNpcTopicMemory(state.npcMemory, dlg.npc.id, choice.category);
    const entry = getNpcMemoryEntry(nextMemory, dlg.npc.id);
    const workSteps = getWorkStepsForNpc(dlg.npc.id);
    const matchedStep =
      workSteps && dlg.workStatus
        ? workSteps.find((w) => w.label === dlg.workStatus?.label) ?? workSteps[0]
        : workSteps?.[0] ?? null;

    const lines = buildChoiceResponseLines({
      npc: dlg.npc,
      choice,
      missions: state.missions,
      memory: entry,
      reputationXp: state.reputationXp,
      worldTimeHours: state.worldTimeHours,
      dayNumber: state.dayNumber,
      currentWorkStep: matchedStep,
      activeVehicleId: state.activeVehicleId,
      vehicleHealth: state.vehicleHealth,
      vehicleEnergy: state.vehicleEnergy,
    });

    const nextPanel: ActiveDialogue['activeServicePanel'] =
      choice.actionType === 'chai_counter'
        ? 'chai_counter'
        : choice.actionType === 'kirana_counter'
          ? 'kirana_counter'
          : choice.actionType === 'garage_counter'
            ? 'garage_counter'
            : 'none';

    set({
      npcMemory: nextMemory,
      activeDialogue: {
        ...dlg,
        lines,
        lineIndex: 0,
        activeServicePanel: nextPanel,
      },
    });

    const first = lines[0];
    if (first) {
      void npcVoiceManager.playLine({
        line: first,
        language: state.settings.voiceLanguage,
        voiceEnabled: state.settings.voiceEnabled && !state.settings.muted,
        volume: state.settings.muted ? 0 : state.settings.masterVolume * state.settings.voiceVolume,
        userGesture: true,
      });
    }
  },

  orderChaiFromChacha: (chaiId) => {
    const s = get();
    const chai = CHACHA_CHAI_MENU.find((c) => c.id === chaiId) ?? CHACHA_CHAI_MENU[0];
    if (s.wallet < chai.price) {
      set({
        toast: {
          id: Date.now(),
          title: 'Insufficient Coins',
          detail: `Need ₹${chai.price} for ${chai.name}.`,
          tone: 'red',
        },
      });
      return { ok: false, reason: `Need ₹${chai.price}` };
    }

    const newWallet = s.wallet - chai.price;
    const nextHealth = Math.min(s.maxHealth, s.health + chai.healthRestore);
    const nextStamina = Math.min(s.maxStamina, s.stamina + chai.staminaRestore);
    const nextMemory = recordNpcServiceTransaction(s.npcMemory, 'chacha_ram', 'chai', chai.name);
    const dlg = s.activeDialogue;

    const servedLine: DialogueLineRecord = {
      npcId: 'chacha_ram',
      npcName: 'Chacha Ram',
      dialogueId: 'chacha_served_chai',
      category: 'shop',
      hindiText: `यह लो बेटा, तुम्हारी गरमा-गरम ${chai.hindiName} तैयार है! आराम से पियो और तरोताज़ा हो जाओ।`,
      englishText: `Here you go son, fresh steaming ${chai.name}! Sip it hot and recharge your energy.`,
      hinglishText: `Yeh lo beta, tumhari garma-garam ${chai.name} taiyar hai! Mast piyo!`,
      voiceAssetPath: '',
      emotion: 'warm',
      speakingSpeed: 0.96,
      subtitleTimingMs: 2800,
      gesture: 'pour_tea',
      expression: 'happy',
      lookTarget: 'player',
    };

    set({
      wallet: newWallet,
      health: nextHealth,
      stamina: nextStamina,
      npcMemory: nextMemory,
      pendingNpcServiceAnim: { npcId: 'chacha_ram', kind: 'serve_chai', ts: Date.now() },
      transactions: [
        {
          id: `tx_chai_${Date.now()}`,
          timestamp: formatClockTime(s.worldTimeHours),
          title: `Chacha Tapri: ${chai.name}`,
          amount: -chai.price,
          balanceAfter: newWallet,
        },
        ...s.transactions,
      ],
      activeDialogue: dlg ? { ...dlg, lines: [servedLine], lineIndex: 0 } : null,
      toast: {
        id: Date.now(),
        title: `Served ${chai.name}`,
        detail: `+${chai.healthRestore} HP · +${chai.staminaRestore} Stamina · -₹${chai.price}`,
        tone: 'green',
      },
    });

    get().dispatchMissionEvent({
      type: 'activity',
      activityId: 'tea_brew',
      countDelta: 1,
      won: true,
    });

    void npcVoiceManager.playLine({
      line: servedLine,
      language: s.settings.voiceLanguage,
      voiceEnabled: s.settings.voiceEnabled && !s.settings.muted,
      volume: s.settings.muted ? 0 : s.settings.masterVolume * s.settings.voiceVolume,
      userGesture: true,
    });
    return { ok: true };
  },

  buyKiranaCounterItem: (itemId) => {
    const s = get();
    const item = KIRANA_COUNTER_ITEMS.find((i) => i.id === itemId) ?? KIRANA_COUNTER_ITEMS[0];
    if (s.wallet < item.price) {
      set({
        toast: {
          id: Date.now(),
          title: 'Insufficient Coins',
          detail: `Need ₹${item.price} for ${item.name}.`,
          tone: 'red',
        },
      });
      return { ok: false, reason: `Need ₹${item.price}` };
    }

    const newWallet = s.wallet - item.price;
    const nextHealth = Math.min(s.maxHealth, s.health + item.healthRestore);
    const nextStamina = Math.min(s.maxStamina, s.stamina + item.staminaRestore);
    const nextInv = item.addsToBag
      ? { ...s.kiranaInventory, [item.id]: (s.kiranaInventory[item.id] ?? 0) + 1 }
      : s.kiranaInventory;
    const nextMemory = recordNpcServiceTransaction(s.npcMemory, 'lala_gupta', 'groceries', item.name);
    const dlg = s.activeDialogue;

    const packedLine: DialogueLineRecord = {
      npcId: 'lala_gupta',
      npcName: 'Lala Gupta',
      dialogueId: 'gupta_packed_order',
      category: 'shop',
      hindiText: `हाँ भाई, तराज़ू से पूरा ${item.hindiName} तौलकर झोले में रख दिया है! बहुत बढ़िया!`,
      englishText: `Done brother—I weighed a full ${item.name} cleanly on the scale and packed it into your bag!`,
      hinglishText: `Haan bhai, abhi tol kar ${item.name} aapke jhole mein pack kar diya hai!`,
      voiceAssetPath: '',
      emotion: 'energetic',
      speakingSpeed: 1.0,
      subtitleTimingMs: 2800,
      gesture: 'weigh_scale',
      expression: 'happy',
      lookTarget: 'work',
    };

    set({
      wallet: newWallet,
      health: nextHealth,
      stamina: nextStamina,
      kiranaInventory: nextInv,
      npcMemory: nextMemory,
      pendingNpcServiceAnim: { npcId: 'lala_gupta', kind: 'weigh_pack', ts: Date.now() },
      transactions: [
        {
          id: `tx_kirana_${Date.now()}`,
          timestamp: formatClockTime(s.worldTimeHours),
          title: `Gupta Kirana: ${item.name}`,
          amount: -item.price,
          balanceAfter: newWallet,
        },
        ...s.transactions,
      ],
      activeDialogue: dlg ? { ...dlg, lines: [packedLine], lineIndex: 0 } : null,
      toast: {
        id: Date.now(),
        title: `Packed ${item.name}`,
        detail: item.addsToBag
          ? `Added to Jhola Bag (x${nextInv[item.id]}) · -₹${item.price}`
          : `Fresh snack enjoyed! +${item.staminaRestore} Stamina`,
        tone: 'green',
      },
    });

    void npcVoiceManager.playLine({
      line: packedLine,
      language: s.settings.voiceLanguage,
      voiceEnabled: s.settings.voiceEnabled && !s.settings.muted,
      volume: s.settings.muted ? 0 : s.settings.masterVolume * s.settings.voiceVolume,
      userGesture: true,
    });
    return { ok: true };
  },

  performGarageRepair: (serviceId) => {
    const s = get();
    const targetVehId = s.activeFleetVehicleId ?? s.activeVehicleId;
    const res = applyGarageRepairService({
      vehicleId: targetVehId,
      serviceId,
      wallet: s.wallet,
      vehicleHealth: s.vehicleHealth,
      vehicleEnergy: s.vehicleEnergy,
    });

    if (!res.ok) {
      set({
        toast: {
          id: Date.now(),
          title: 'Repair Declined',
          detail: res.reason,
          tone: 'red',
        },
      });
      return { ok: false, reason: res.reason };
    }

    const nextMemory = recordNpcServiceTransaction(
      s.npcMemory,
      'mechanic_raju',
      'repair',
      res.service.name,
    );
    const dlg = s.activeDialogue;
    const newHealthVal = res.newHealth[targetVehId] ?? 100;
    const newEnergyVal = res.newEnergy[targetVehId] ?? 100;

    const repairedLine: DialogueLineRecord = {
      npcId: 'mechanic_raju',
      npcName: 'Mechanic Raju',
      dialogueId: 'raju_repair_done',
      category: 'shop',
      hindiText: `हो गया उस्ताद! ${res.service.hindiName} पूरा हुआ—अब गाड़ी ${newHealthVal}% कंडीशन और ${newEnergyVal}% फ्यूल पर एकदम दहाड़ेगी!`,
      englishText: `All tuned up! ${res.service.name} complete—vehicle is now at ${newHealthVal}% condition and ${newEnergyVal}% fuel!`,
      hinglishText: `Ho gaya hero! ${res.service.name} done—ab bike ${newHealthVal}% condition pe ekdum makkhan chalegi!`,
      voiceAssetPath: '',
      emotion: 'celebratory',
      speakingSpeed: 1.02,
      subtitleTimingMs: 2800,
      gesture: 'thumbs_up',
      expression: 'happy',
      lookTarget: 'vehicle',
    };

    set({
      wallet: res.newWallet,
      vehicleHealth: res.newHealth,
      vehicleEnergy: res.newEnergy,
      fleetEnergyPct: newEnergyVal,
      npcMemory: nextMemory,
      pendingNpcServiceAnim: { npcId: 'mechanic_raju', kind: 'repair_bike', ts: Date.now() },
      transactions: [
        {
          id: `tx_garage_${Date.now()}`,
          timestamp: formatClockTime(s.worldTimeHours),
          title: `Vishwakarma Garage: ${res.service.name}`,
          amount: -res.service.cost,
          balanceAfter: res.newWallet,
        },
        ...s.transactions,
      ],
      activeDialogue: dlg ? { ...dlg, lines: [repairedLine], lineIndex: 0 } : null,
      toast: {
        id: Date.now(),
        title: `${res.service.name} Complete`,
        detail: `Condition ${newHealthVal}% · Fuel ${newEnergyVal}% · -₹${res.service.cost}`,
        tone: 'green',
      },
    });

    void npcVoiceManager.playLine({
      line: repairedLine,
      language: s.settings.voiceLanguage,
      voiceEnabled: s.settings.voiceEnabled && !s.settings.muted,
      volume: s.settings.muted ? 0 : s.settings.masterVolume * s.settings.voiceVolume,
      userGesture: true,
    });
    return { ok: true };
  },

  clearNpcServiceAnim: () => set({ pendingNpcServiceAnim: null }),

  advanceDialogue: () => {
    const dlg = get().activeDialogue;
    if (!dlg) return;
    const nextIndex = dlg.lineIndex + 1;
    if (nextIndex >= dlg.lines.length) {
      get().closeDialogue();
      return;
    }
    set({ activeDialogue: { ...dlg, lineIndex: nextIndex } });
    const nextLine = dlg.lines[nextIndex];
    if (nextLine) {
      const s = get().settings;
      void npcVoiceManager.playLine({
        line: nextLine,
        language: s.voiceLanguage,
        voiceEnabled: s.voiceEnabled && !s.muted,
        volume: s.muted ? 0 : s.masterVolume * s.voiceVolume,
        userGesture: true,
      });
    }
  },

  closeDialogue: () => {
    npcVoiceManager.stop();
    set({ activeDialogue: null });
  },

  playCurrentDialogueVoice: () => {
    const dlg = get().activeDialogue;
    if (!dlg) return;
    const line = dlg.lines[Math.min(dlg.lineIndex, dlg.lines.length - 1)];
    if (!line) return;
    const s = get().settings;
    void npcVoiceManager.playLine({
      line,
      language: s.voiceLanguage,
      voiceEnabled: s.voiceEnabled && !s.muted,
      volume: s.muted ? 0 : s.masterVolume * s.voiceVolume,
      userGesture: true,
    });
  },

  stopDialogueVoice: () => {
    npcVoiceManager.stop();
  },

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

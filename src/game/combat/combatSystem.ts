export interface CombatEncounterConfig {
  enemyId: string;
  name: string;
  title: string;
  maxHp: number;
  damage: number;
  isBoss: boolean;
  arenaCenter: { x: number; z: number };
}

export interface CombatRuntimeState {
  active: boolean;
  enemyId: string | null;
  enemyName: string;
  enemyTitle: string;
  enemyHp: number;
  enemyMaxHp: number;
  isBoss: boolean;
  bossStage: 1 | 2 | 3;
  stageLabel: string;
  playerCooldownSec: number;
  enemyAttackTimerSec: number;
  shockwaveTimerSec: number;
  shockwaveActive: boolean;
  shockwaveRadius: number;
  defeated: boolean;
  introBanner: string | null;
}

export const ENCOUNTER_CONFIGS: Record<string, CombatEncounterConfig> = {
  kaalia_henchman: {
    enemyId: 'kaalia_henchman',
    name: 'Kaalia',
    title: "Bhau's Tapri Enforcer",
    maxHp: 90,
    damage: 10,
    isBoss: false,
    arenaCenter: { x: -9.5, z: 16.5 },
  },
  highway_courier: {
    enemyId: 'highway_courier',
    name: 'Bhau Courier',
    title: 'Highway Smuggler',
    maxHp: 110,
    damage: 12,
    isBoss: false,
    arenaCenter: { x: 64, z: -56 },
  },
  raju_thugs: {
    enemyId: 'raju_thugs',
    name: 'Garage Vandals',
    title: "Bhau's Hired Muscle",
    maxHp: 130,
    damage: 13,
    isBoss: false,
    arenaCenter: { x: 41, z: -12 },
  },
  sher_singh: {
    enemyId: 'sher_singh',
    name: 'Sher Singh',
    title: "Bhau's Strongest Lieutenant",
    maxHp: 180,
    damage: 16,
    isBoss: false,
    arenaCenter: { x: -12, z: -24 },
  },
  bhau_singh: {
    enemyId: 'bhau_singh',
    name: 'Mahendra "Bhau" Singh',
    title: 'Don of Purana Shahar',
    maxHp: 300,
    damage: 18,
    isBoss: true,
    arenaCenter: { x: -64, z: -42 },
  },
};

export function createIdleCombatState(): CombatRuntimeState {
  return {
    active: false,
    enemyId: null,
    enemyName: '',
    enemyTitle: '',
    enemyHp: 0,
    enemyMaxHp: 0,
    isBoss: false,
    bossStage: 1,
    stageLabel: '',
    playerCooldownSec: 0,
    enemyAttackTimerSec: 1.6,
    shockwaveTimerSec: 3.0,
    shockwaveActive: false,
    shockwaveRadius: 0,
    defeated: false,
    introBanner: null,
  };
}

export function startCombatEncounter(enemyId: string): CombatRuntimeState {
  const cfg = ENCOUNTER_CONFIGS[enemyId];
  if (!cfg) return createIdleCombatState();
  return {
    active: true,
    enemyId: cfg.enemyId,
    enemyName: cfg.name,
    enemyTitle: cfg.title,
    enemyHp: cfg.maxHp,
    enemyMaxHp: cfg.maxHp,
    isBoss: cfg.isBoss,
    bossStage: 1,
    stageLabel: cfg.isBoss ? 'Stage 1: Intimidation' : 'Skirmish',
    playerCooldownSec: 0,
    enemyAttackTimerSec: cfg.isBoss ? 1.8 : 1.5,
    shockwaveTimerSec: cfg.isBoss ? 2.8 : 99,
    shockwaveActive: false,
    shockwaveRadius: 0,
    defeated: false,
    introBanner: cfg.isBoss
      ? 'MAHENDRA "BHAU" SINGH — FINAL SHOWDOWN'
      : `CONFRONTATION: ${cfg.name.toUpperCase()}`,
  };
}

export function computeBossStage(hp: number, maxHp: number): {
  stage: 1 | 2 | 3;
  label: string;
} {
  const ratio = maxHp > 0 ? hp / maxHp : 0;
  if (ratio > 0.65) {
    return { stage: 1, label: 'Stage 1: Intimidation' };
  }
  if (ratio > 0.3) {
    return { stage: 2, label: 'Stage 2: Enforcer Backup' };
  }
  return { stage: 3, label: 'Stage 3: Final Stand' };
}

export function applyPlayerStrike(
  state: CombatRuntimeState,
  distToEnemy: number,
  playerStamina: number,
): {
  nextState: CombatRuntimeState;
  hit: boolean;
  damageDealt: number;
  staminaCost: number;
  enemyDefeated: boolean;
} {
  if (!state.active || state.defeated || state.playerCooldownSec > 0 || playerStamina < 6) {
    return {
      nextState: state,
      hit: false,
      damageDealt: 0,
      staminaCost: 0,
      enemyDefeated: false,
    };
  }

  const staminaCost = 7;
  if (distToEnemy > 3.8) {
    return {
      nextState: { ...state, playerCooldownSec: 0.35 },
      hit: false,
      damageDealt: 0,
      staminaCost,
      enemyDefeated: false,
    };
  }

  const damageDealt = state.isBoss ? 26 : 30;
  const nextHp = Math.max(0, state.enemyHp - damageDealt);
  const defeated = nextHp <= 0;
  const stageInfo = state.isBoss
    ? computeBossStage(nextHp, state.enemyMaxHp)
    : { stage: state.bossStage, label: state.stageLabel };

  return {
    nextState: {
      ...state,
      enemyHp: nextHp,
      bossStage: stageInfo.stage,
      stageLabel: stageInfo.label,
      playerCooldownSec: 0.42,
      defeated,
      active: !defeated,
    },
    hit: true,
    damageDealt,
    staminaCost,
    enemyDefeated: defeated,
  };
}

export function stepCombatTick(
  state: CombatRuntimeState,
  dt: number,
  distToEnemy: number,
  playerAirborne: boolean,
): {
  nextState: CombatRuntimeState;
  playerDamageTaken: number;
  shockwaveTriggered: boolean;
} {
  if (!state.active || state.defeated) {
    return { nextState: state, playerDamageTaken: 0, shockwaveTriggered: false };
  }

  const cfg = state.enemyId ? ENCOUNTER_CONFIGS[state.enemyId] : undefined;
  let nextCooldown = Math.max(0, state.playerCooldownSec - dt);
  let nextAttackTimer = state.enemyAttackTimerSec - dt;
  let nextWaveTimer = state.shockwaveTimerSec - dt;
  let waveActive = state.shockwaveActive;
  let waveRadius = state.shockwaveRadius;
  let playerDamageTaken = 0;
  let shockwaveTriggered = false;

  // Stage-scaled cadence for Boss
  const stageSpeedMult = state.isBoss
    ? state.bossStage === 3
      ? 1.45
      : state.bossStage === 2
        ? 1.2
        : 1.0
    : 1.0;

  if (nextAttackTimer <= 0) {
    nextAttackTimer = (state.isBoss ? 2.1 : 2.3) / stageSpeedMult;
    if (distToEnemy <= 2.6 && !playerAirborne) {
      playerDamageTaken += cfg?.damage ?? 10;
    }
  }

  if (state.isBoss) {
    if (waveActive) {
      waveRadius += dt * (5.2 * stageSpeedMult);
      if (Math.abs(distToEnemy - waveRadius) < 0.75 && !playerAirborne) {
        playerDamageTaken += 11;
        waveActive = false;
      }
      if (waveRadius >= 8.5) {
        waveActive = false;
        waveRadius = 0;
      }
    } else if (nextWaveTimer <= 0) {
      nextWaveTimer = 3.8 / stageSpeedMult;
      waveActive = true;
      waveRadius = 0.6;
      shockwaveTriggered = true;
    }
  }

  return {
    nextState: {
      ...state,
      playerCooldownSec: nextCooldown,
      enemyAttackTimerSec: nextAttackTimer,
      shockwaveTimerSec: nextWaveTimer,
      shockwaveActive: waveActive,
      shockwaveRadius: waveRadius,
    },
    playerDamageTaken,
    shockwaveTriggered,
  };
}

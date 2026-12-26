import {
  MAIN_STORY_MISSIONS,
  type MissionDefinition,
  type MissionRuntimeState,
  type MissionStatus,
  type MissionStep,
} from './mainStoryMissions';
import {
  SIDE_MISSIONS,
  type SideMissionDefinition,
  type SideMissionRuntimeState,
} from './sideMissions';

export type MissionEvent =
  | { type: 'move'; distanceDelta: number; isRiding: boolean; isTractor?: boolean; x?: number; z?: number }
  | { type: 'npc'; npcId: string }
  | { type: 'location'; x: number; z: number }
  | { type: 'combat'; targetId: string }
  | { type: 'activity'; activityId: string; countDelta?: number; won?: boolean };

export type { MissionDefinition, MissionRuntimeState, MissionStatus, MissionStep };
export type { SideMissionDefinition, SideMissionRuntimeState };

export function createInitialMissionStates(): MissionRuntimeState[] {
  return MAIN_STORY_MISSIONS.map((m, idx) => ({
    id: m.id,
    status: idx === 0 ? 'active' : 'locked',
    stepIndex: 0,
    progressDistance: 0,
  }));
}

export function migrateMainMissionStates(saved?: MissionRuntimeState[]): MissionRuntimeState[] {
  if (!saved || saved.length === 0) return createInitialMissionStates();

  // Check if saved uses legacy 5-mission IDs (m2_first_delivery, etc.)
  const isLegacyV1 = saved.some((m) => m.id === 'm2_first_delivery');
  if (isLegacyV1) {
    const completedLegacyCount = saved.filter((m) => m.status === 'completed').length;
    return MAIN_STORY_MISSIONS.map((def, idx) => ({
      id: def.id,
      status:
        idx < completedLegacyCount
          ? 'completed'
          : idx === completedLegacyCount
            ? 'active'
            : 'locked',
      stepIndex: idx < completedLegacyCount ? def.steps.length : 0,
      progressDistance: 0,
    }));
  }

  // Merge existing 12-mission state safely, ensuring exactly one active if campaign isn't finished
  const byId = new Map(saved.map((m) => [m.id, m]));
  let foundActive = false;
  const merged = MAIN_STORY_MISSIONS.map((def) => {
    const existing = byId.get(def.id);
    if (existing) {
      if (existing.status === 'active') foundActive = true;
      return {
        id: def.id,
        status: existing.status,
        stepIndex: Math.min(existing.stepIndex ?? 0, def.steps.length),
        progressDistance: existing.progressDistance ?? 0,
      };
    }
    return {
      id: def.id,
      status: 'locked' as MissionStatus,
      stepIndex: 0,
      progressDistance: 0,
    };
  });

  if (!foundActive) {
    const firstNonCompleted = merged.find((m) => m.status !== 'completed');
    if (firstNonCompleted) {
      firstNonCompleted.status = 'active';
      firstNonCompleted.stepIndex = 0;
    }
  }
  return merged;
}

export function getActiveMission(states: MissionRuntimeState[]): {
  def: MissionDefinition;
  state: MissionRuntimeState;
  step: MissionStep;
} | null {
  const active = states.find((s) => s.status === 'active');
  if (!active) return null;
  const def = MAIN_STORY_MISSIONS.find((m) => m.id === active.id);
  if (!def) return null;
  const step = def.steps[Math.min(active.stepIndex, def.steps.length - 1)];
  return { def, state: active, step };
}

export interface MissionAdvanceResult {
  missions: MissionRuntimeState[];
  completedMission: MissionDefinition | null;
  stepCompleted: boolean;
}

function checkStepEvent(
  step: MissionStep,
  currentDist: number,
  currentCount: number,
  event: MissionEvent,
): { stepDone: boolean; nextDist: number; nextCount: number } {
  let stepDone = false;
  let nextDist = currentDist;
  let nextCount = currentCount;

  if (event.type === 'move') {
    if (step.targetType === 'move' && !event.isRiding && !event.isTractor) {
      if (!step.targetPos || (event.x !== undefined && event.z !== undefined && Math.hypot(event.x - step.targetPos.x, event.z - step.targetPos.z) <= 22)) {
        nextDist += event.distanceDelta;
        if (nextDist >= (step.requiredDistance ?? 10)) {
          stepDone = true;
        }
      }
    } else if (step.targetType === 'ride' && event.isRiding) {
      nextDist += event.distanceDelta;
      if (nextDist >= (step.requiredDistance ?? 20)) {
        stepDone = true;
      }
    } else if (step.targetType === 'tractor' && event.isTractor) {
      nextDist += event.distanceDelta;
      const reachedDest =
        !step.targetPos ||
        (event.x !== undefined &&
          event.z !== undefined &&
          Math.hypot(event.x - step.targetPos.x, event.z - step.targetPos.z) <= (step.radius ?? 8));
      if (nextDist >= (step.requiredDistance ?? 20) && reachedDest) {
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
  } else if (event.type === 'combat' && step.targetType === 'combat') {
    if (step.targetId === event.targetId) {
      stepDone = true;
    }
  } else if (event.type === 'activity' && step.targetType === 'activity') {
    if (step.targetId === event.activityId && event.won !== false) {
      nextCount += event.countDelta ?? 1;
      if (nextCount >= (step.requiredCount ?? 1)) {
        stepDone = true;
      }
    }
  }

  return { stepDone, nextDist, nextCount };
}

export function advanceMissionOnEvent(
  missions: MissionRuntimeState[],
  event: MissionEvent,
): MissionAdvanceResult {
  const activeIdx = missions.findIndex((m) => m.status === 'active');
  if (activeIdx === -1) {
    return { missions, completedMission: null, stepCompleted: false };
  }

  const current = missions[activeIdx];
  const def = MAIN_STORY_MISSIONS.find((m) => m.id === current.id);
  if (!def) return { missions, completedMission: null, stepCompleted: false };

  const step = def.steps[current.stepIndex];
  if (!step) return { missions, completedMission: null, stepCompleted: false };

  const { stepDone, nextDist } = checkStepEvent(step, current.progressDistance, 0, event);

  if (!stepDone && nextDist === current.progressDistance) {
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
    nextMissions[activeIdx].progressDistance = nextDist;
    return { missions: nextMissions, completedMission: null, stepCompleted: false };
  }
}

// ==========================================
// SIDE MISSION SYSTEM (15 Independent Quests)
// ==========================================

export function createInitialSideMissionStates(): SideMissionRuntimeState[] {
  return SIDE_MISSIONS.map((sm) => ({
    id: sm.id,
    status: 'available',
    stepIndex: 0,
    progressCount: 0,
    progressDistance: 0,
    rewardClaimed: false,
    completions: 0,
  }));
}

export function migrateSideMissionStates(
  saved?: SideMissionRuntimeState[],
): SideMissionRuntimeState[] {
  if (!saved || saved.length === 0) return createInitialSideMissionStates();
  const byId = new Map(saved.map((s) => [s.id, s]));
  return SIDE_MISSIONS.map((def) => {
    const existing = byId.get(def.id);
    if (!existing) {
      return {
        id: def.id,
        status: 'available',
        stepIndex: 0,
        progressCount: 0,
        progressDistance: 0,
        rewardClaimed: false,
        completions: 0,
      };
    }
    return {
      ...existing,
      stepIndex: Math.min(existing.stepIndex ?? 0, def.steps.length),
      progressCount: existing.progressCount ?? 0,
      progressDistance: existing.progressDistance ?? 0,
      rewardClaimed: Boolean(existing.rewardClaimed),
      completions: existing.completions ?? 0,
    };
  });
}

export function getActiveSideMission(
  states: SideMissionRuntimeState[],
  activeSideMissionId: string | null,
): {
  def: SideMissionDefinition;
  state: SideMissionRuntimeState;
  step: MissionStep;
} | null {
  const target =
    (activeSideMissionId
      ? states.find((s) => s.id === activeSideMissionId && s.status === 'active')
      : undefined) ?? states.find((s) => s.status === 'active');
  if (!target) return null;
  const def = SIDE_MISSIONS.find((m) => m.id === target.id);
  if (!def) return null;
  const step = def.steps[Math.min(target.stepIndex, def.steps.length - 1)];
  return { def, state: target, step };
}

export function activateSideMission(
  states: SideMissionRuntimeState[],
  missionId: string,
): {
  sideMissions: SideMissionRuntimeState[];
  activeSideMissionId: string | null;
  activated: SideMissionDefinition | null;
} {
  const def = SIDE_MISSIONS.find((m) => m.id === missionId);
  const current = states.find((s) => s.id === missionId);
  if (!def || !current) {
    return { sideMissions: states, activeSideMissionId: null, activated: null };
  }
  if (current.status === 'completed' && !def.replayable) {
    return { sideMissions: states, activeSideMissionId: null, activated: null };
  }

  const next = states.map((s) => {
    if (s.id === missionId) {
      return {
        ...s,
        status: 'active' as const,
        stepIndex: 0,
        progressCount: 0,
        progressDistance: 0,
      };
    }
    if (s.status === 'active') {
      return {
        ...s,
        status: s.completions > 0 ? ('completed' as const) : ('available' as const),
      };
    }
    return s;
  });

  return { sideMissions: next, activeSideMissionId: missionId, activated: def };
}

export interface SideMissionAdvanceResult {
  sideMissions: SideMissionRuntimeState[];
  completedSideMission: SideMissionDefinition | null;
  grantFirstTimeReward: boolean;
  stepCompleted: boolean;
  activeSideMissionId: string | null;
}

export function advanceSideMissionOnEvent(
  states: SideMissionRuntimeState[],
  activeSideMissionId: string | null,
  event: MissionEvent,
): SideMissionAdvanceResult {
  const active = getActiveSideMission(states, activeSideMissionId);
  if (!active) {
    return {
      sideMissions: states,
      completedSideMission: null,
      grantFirstTimeReward: false,
      stepCompleted: false,
      activeSideMissionId,
    };
  }

  const { def, state, step } = active;
  const { stepDone, nextDist, nextCount } = checkStepEvent(
    step,
    state.progressDistance,
    state.progressCount,
    event,
  );

  if (
    !stepDone &&
    nextDist === state.progressDistance &&
    nextCount === state.progressCount
  ) {
    return {
      sideMissions: states,
      completedSideMission: null,
      grantFirstTimeReward: false,
      stepCompleted: false,
      activeSideMissionId: state.id,
    };
  }

  const grantFirstTimeReward = stepDone && state.stepIndex + 1 >= def.steps.length && !state.rewardClaimed;
  let nextActiveId: string | null = state.id;
  let completedSideMission: SideMissionDefinition | null = null;

  const nextStates = states.map((s) => {
    if (s.id !== state.id) return s;
    if (stepDone) {
      const nextStepIdx = s.stepIndex + 1;
      if (nextStepIdx >= def.steps.length) {
        nextActiveId = null;
        completedSideMission = def;
        return {
          ...s,
          status: 'completed' as const,
          stepIndex: def.steps.length,
          progressCount: 0,
          progressDistance: 0,
          rewardClaimed: true,
          completions: s.completions + 1,
        };
      }
      return {
        ...s,
        stepIndex: nextStepIdx,
        progressCount: 0,
        progressDistance: 0,
      };
    }
    return {
      ...s,
      progressCount: nextCount,
      progressDistance: nextDist,
    };
  });

  return {
    sideMissions: nextStates,
    completedSideMission,
    grantFirstTimeReward,
    stepCompleted: stepDone,
    activeSideMissionId: nextActiveId,
  };
}

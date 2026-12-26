import type { NpcDefinition } from '../../config/worldData';
import type {
  NpcActivityState,
  NpcExpressionType,
  NpcGestureType,
  NpcHeldProp,
  NpcLookTarget,
  NpcReactionResult,
  NpcWorkRole,
  TimeOfDayPeriod,
} from './npcTypes';

export interface NpcStateMachineRuntime {
  state: NpcActivityState;
  stateTimer: number;
  stateDuration: number;
  microGesture: NpcGestureType;
  expression: NpcExpressionType;
  lookTarget: NpcLookTarget;
  heldProp: NpcHeldProp;
  reactionCooldown: number;
  evadeX: number;
  evadeZ: number;
  workStepIndex: number;
  workStepElapsed: number;
  oneShotServiceId: 'none' | 'serve_chai' | 'weigh_pack' | 'repair_bike';
  oneShotServiceTimer: number;
  greetedRecently: boolean;
}

export function createInitialNpcRuntime(def: NpcDefinition): NpcStateMachineRuntime {
  const initial: NpcActivityState =
    def.behavior === 'walking'
      ? 'walking'
      : def.behavior === 'working'
        ? 'working'
        : def.behavior === 'talking'
          ? 'talking'
          : 'idle';

  return {
    state: initial,
    stateTimer: 0,
    stateDuration: 4.5,
    microGesture: initial === 'talking' ? 'talk_cycle' : 'none',
    expression: 'neutral',
    lookTarget: initial === 'working' ? 'work' : 'away',
    heldProp: 'none',
    reactionCooldown: 0,
    evadeX: 0,
    evadeZ: 0,
    workStepIndex: 0,
    workStepElapsed: 0,
    oneShotServiceId: 'none',
    oneShotServiceTimer: 0,
    greetedRecently: false,
  };
}

export function inferNpcWorkRole(def: NpcDefinition): NpcWorkRole {
  if (def.id === 'chacha_ram') return 'chaiwala';
  if (def.id === 'lala_gupta') return 'kirana';
  if (def.id === 'mechanic_raju' || def.isMechanic) return 'mechanic';
  if (def.isVillain) return 'enforcer';
  if (def.id.includes('pandit') || def.id.includes('goswami') || def.id.includes('shastri')) {
    return 'priest';
  }
  if (def.id.includes('dhaba') || def.id.includes('harpreet')) return 'dhaba';
  if (def.id.includes('station')) return 'station';
  if (def.id.includes('showroom')) return 'showroom';
  if (def.isShopkeeper || def.id.includes('meera') || def.id.includes('radhika')) return 'vendor';
  if (def.hasTurban && !def.behavior.includes('walk')) return 'elder';
  return 'citizen';
}

export function resolveTimeOfDayPeriod(worldTimeHours: number): TimeOfDayPeriod {
  const h = ((worldTimeHours % 24) + 24) % 24;
  if (h >= 5 && h < 8) return 'early_morning';
  if (h >= 8 && h < 12) return 'morning';
  if (h >= 12 && h < 16.5) return 'afternoon';
  if (h >= 16.5 && h < 21.5) return 'evening';
  return 'night';
}

export function resolveScheduledNpcActivity(
  def: NpcDefinition,
  role: NpcWorkRole,
  worldTimeHours: number,
  phaseSeed: number,
): {
  activity: NpcActivityState;
  gesture: NpcGestureType;
  expression: NpcExpressionType;
  prop: NpcHeldProp;
  crowdActiveAtNight: boolean;
} {
  const period = resolveTimeOfDayPeriod(worldTimeHours);

  if (role === 'enforcer') {
    if (period === 'night') {
      return {
        activity: 'idle',
        gesture: 'arms_crossed',
        expression: 'angry',
        prop: 'none',
        crowdActiveAtNight: true,
      };
    }
    return {
      activity: phaseSeed % 2 === 0 ? 'arguing' : 'idle',
      gesture: 'arms_crossed',
      expression: 'angry',
      prop: 'none',
      crowdActiveAtNight: true,
    };
  }

  if (role === 'chaiwala' || role === 'kirana' || role === 'mechanic') {
    if (period === 'night') {
      return {
        activity: phaseSeed % 3 === 0 ? 'resting' : 'working',
        gesture: 'hand_on_waist',
        expression: 'neutral',
        prop: role === 'chaiwala' ? 'cloth' : 'none',
        crowdActiveAtNight: true,
      };
    }
    return {
      activity: 'working',
      gesture: 'none',
      expression: 'happy',
      prop: 'none',
      crowdActiveAtNight: true,
    };
  }

  if (role === 'priest') {
    if (period === 'morning' || period === 'evening') {
      return {
        activity: 'celebrating',
        gesture: 'namaste',
        expression: 'happy',
        prop: 'none',
        crowdActiveAtNight: true,
      };
    }
    if (period === 'night') {
      return {
        activity: 'resting',
        gesture: 'namaste',
        expression: 'neutral',
        prop: 'none',
        crowdActiveAtNight: false,
      };
    }
    return {
      activity: 'thinking',
      gesture: 'namaste',
      expression: 'neutral',
      prop: 'none',
      crowdActiveAtNight: true,
    };
  }

  if (role === 'vendor' || role === 'dhaba' || role === 'showroom' || role === 'station') {
    if (period === 'night') {
      return {
        activity: role === 'dhaba' || role === 'station' ? 'working' : 'resting',
        gesture: 'hand_on_waist',
        expression: 'neutral',
        prop: role === 'station' ? 'phone' : 'none',
        crowdActiveAtNight: role === 'dhaba' || role === 'station',
      };
    }
    if (period === 'afternoon' && phaseSeed % 3 === 1) {
      return {
        activity: 'drinking',
        gesture: 'none',
        expression: 'happy',
        prop: 'kulhad',
        crowdActiveAtNight: true,
      };
    }
    return {
      activity: 'working',
      gesture: 'open_palm',
      expression: 'happy',
      prop: def.id.includes('radhika') ? 'flower_basket' : 'none',
      crowdActiveAtNight: true,
    };
  }

  // Citizen & Elder schedules
  if (period === 'night') {
    const stayLate = def.id.includes('tapri') || def.id.includes('chowkidar');
    return {
      activity: stayLate ? 'resting' : 'returning_home',
      gesture: 'none',
      expression: 'neutral',
      prop: stayLate ? 'kulhad' : 'none',
      crowdActiveAtNight: stayLate || phaseSeed % 2 === 0,
    };
  }

  if (def.id.includes('bench')) {
    return {
      activity: 'sitting',
      gesture: phaseSeed % 2 === 0 ? 'none' : 'open_palm',
      expression: 'happy',
      prop: phaseSeed % 2 === 0 ? 'phone' : 'kulhad',
      crowdActiveAtNight: true,
    };
  }

  if (def.id.includes('tapri_customer')) {
    return {
      activity: period === 'evening' ? 'laughing' : 'drinking',
      gesture: 'open_palm',
      expression: period === 'evening' ? 'laughing' : 'happy',
      prop: 'kulhad',
      crowdActiveAtNight: true,
    };
  }

  if (def.behavior === 'talking') {
    return {
      activity: period === 'evening' && phaseSeed % 4 === 0 ? 'laughing' : 'talking',
      gesture: 'talk_cycle',
      expression: 'happy',
      prop: 'none',
      crowdActiveAtNight: true,
    };
  }

  if (def.behavior === 'walking') {
    return {
      activity: 'walking',
      gesture: 'none',
      expression: 'neutral',
      prop: def.id.includes('shopper') ? 'grocery_bag' : 'none',
      crowdActiveAtNight: phaseSeed % 2 === 0,
    };
  }

  if (period === 'afternoon' && phaseSeed % 3 === 0) {
    return {
      activity: 'using_phone',
      gesture: 'none',
      expression: 'neutral',
      prop: 'phone',
      crowdActiveAtNight: true,
    };
  }

  return {
    activity: 'idle',
    gesture: 'hand_on_waist',
    expression: 'neutral',
    prop: 'none',
    crowdActiveAtNight: true,
  };
}

export function evaluatePlayerProximityReaction(params: {
  npcId: string;
  role: NpcWorkRole;
  npcX: number;
  npcZ: number;
  playerX: number;
  playerZ: number;
  playerSpeed: number;
  hornActive: boolean;
  recentCrashNearby: boolean;
  reputationXp: number;
  isTalkingToMe: boolean;
  isVoiceActive: boolean;
  mustFinishWorkStep?: boolean;
  reactionCooldown: number;
  greetedRecently: boolean;
}): NpcReactionResult | null {
  const dx = params.npcX - params.playerX;
  const dz = params.npcZ - params.playerZ;
  const dist = Math.hypot(dx, dz);

  // Active conversation overrides ambient movement
  if (params.isTalkingToMe) {
    return {
      overrideState: params.isVoiceActive ? 'talking' : 'listening',
      gesture: params.isVoiceActive ? 'talk_cycle' : 'nod',
      expression: params.role === 'enforcer' ? 'angry' : 'happy',
      lookTarget: 'player',
      evadeX: 0,
      evadeZ: 0,
      durationSec: 0.25,
    };
  }

  if (params.role === 'enforcer') {
    return null;
  }

  // Shocked reaction when a vehicle crash happens close by
  if (params.recentCrashNearby && dist < 15) {
    const nx = dist > 0.05 ? dx / dist : 1;
    const nz = dist > 0.05 ? dz / dist : 0;
    return {
      overrideState: 'reacting',
      gesture: 'hand_on_waist',
      expression: 'surprised',
      lookTarget: 'vehicle',
      evadeX: nx * 1.4,
      evadeZ: nz * 1.4,
      durationSec: 2.2,
      reason: 'crash_shock',
    };
  }

  // Horn reaction: step aside & look startled
  if (params.hornActive && dist < 11.5 && params.reactionCooldown <= 0 && !params.mustFinishWorkStep) {
    const nx = dist > 0.05 ? dx / dist : 0;
    const nz = dist > 0.05 ? dz / dist : 1;
    return {
      overrideState: 'scared',
      gesture: 'wave',
      expression: 'surprised',
      lookTarget: 'vehicle',
      evadeX: nx * 2.2,
      evadeZ: nz * 2.2,
      durationSec: 1.9,
      reason: 'horn',
    };
  }

  // Fast approaching player (sprinting / vehicle): sidestep cleanly without overlapping
  if (dist < 4.8 && params.playerSpeed > 4.2 && !params.mustFinishWorkStep) {
    const nx = dist > 0.05 ? dx / dist : 1;
    const nz = dist > 0.05 ? dz / dist : 0;
    // Sidestep tangentially + slightly outward
    const perpX = -nz * 0.8 + nx * 0.6;
    const perpZ = nx * 0.8 + nz * 0.6;
    const mag = Math.hypot(perpX, perpZ) || 1;
    return {
      overrideState: params.playerSpeed > 9 ? 'running' : 'reacting',
      gesture: 'open_palm',
      expression: 'surprised',
      lookTarget: 'player',
      evadeX: (perpX / mag) * 2.4,
      evadeZ: (perpZ / mag) * 2.4,
      durationSec: 1.2,
      reason: 'sprint_dodge',
    };
  }

  // Friendly greeting on calm close approach
  if (
    dist < 3.9 &&
    params.playerSpeed <= 4.2 &&
    !params.greetedRecently &&
    params.reactionCooldown <= 0 &&
    !params.mustFinishWorkStep
  ) {
    const respected = params.reputationXp >= 200;
    return {
      overrideState: 'greeting',
      gesture: respected || params.role === 'priest' || params.role === 'elder' ? 'namaste' : 'wave',
      expression: 'happy',
      lookTarget: 'player',
      evadeX: 0,
      evadeZ: 0,
      durationSec: 1.6,
      reason: respected ? 'respect_greet' : 'approach_greet',
    };
  }

  return null;
}

const CITIZEN_IDLE_CYCLE: Array<{
  state: NpcActivityState;
  gesture: NpcGestureType;
  expression: NpcExpressionType;
  prop: NpcHeldProp;
  duration: number;
}> = [
  { state: 'idle', gesture: 'hand_on_waist', expression: 'neutral', prop: 'none', duration: 3.4 },
  { state: 'thinking', gesture: 'arms_crossed', expression: 'confused', prop: 'none', duration: 2.8 },
  { state: 'using_phone', gesture: 'none', expression: 'happy', prop: 'phone', duration: 4.0 },
  { state: 'resting', gesture: 'shrug', expression: 'neutral', prop: 'none', duration: 2.5 },
  { state: 'eating', gesture: 'none', expression: 'happy', prop: 'none', duration: 3.0 },
];

export function stepCitizenAmbientVariety(
  runtime: NpcStateMachineRuntime,
  dt: number,
  seed: number,
): void {
  runtime.stateTimer += dt;
  if (runtime.stateTimer < runtime.stateDuration) return;
  runtime.stateTimer = 0;
  const idx = (Math.floor(seed) + Math.floor(performance.now() * 0.0005) + runtime.workStepIndex) % CITIZEN_IDLE_CYCLE.length;
  runtime.workStepIndex = (runtime.workStepIndex + 1) % CITIZEN_IDLE_CYCLE.length;
  const next = CITIZEN_IDLE_CYCLE[Math.abs(idx) % CITIZEN_IDLE_CYCLE.length];
  runtime.state = next.state;
  runtime.microGesture = next.gesture;
  runtime.expression = next.expression;
  runtime.heldProp = next.prop;
  runtime.stateDuration = next.duration;
}

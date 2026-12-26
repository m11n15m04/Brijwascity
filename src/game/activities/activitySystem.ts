import { PHOTO_LANDMARKS } from '../../config/worldData';

export type ActivityType =
  | 'cricket'
  | 'kite'
  | 'tea_brew'
  | 'photo_hunt'
  | 'time_trial'
  | 'street_race';

export interface ActivitySpot {
  id: ActivityType;
  title: string;
  subtitle: string;
  x: number;
  z: number;
  radius: number;
}

export const ACTIVITY_SPOTS: ActivitySpot[] = [
  {
    id: 'cricket',
    title: 'Gully Cricket Pitch',
    subtitle: 'Press E to bat at Braj Maidan',
    x: 18,
    z: 32,
    radius: 5.2,
  },
  {
    id: 'kite',
    title: 'Rooftop Kite Pad',
    subtitle: 'Press E to fly kites for Makar Sankranti',
    x: -20,
    z: 12,
    radius: 5.0,
  },
  {
    id: 'tea_brew',
    title: 'Chacha Chai Counter',
    subtitle: 'Press E to brew Chacha Special Masala Chai',
    x: -4.2,
    z: 14,
    radius: 4.5,
  },
  {
    id: 'time_trial',
    title: 'Mechanic Time Trial Start',
    subtitle: 'Press E to start Bada Bazaar Time Trial',
    x: 36,
    z: -12,
    radius: 5.2,
  },
  {
    id: 'street_race',
    title: 'Closed Street Race Start',
    subtitle: 'Press E to start NH-19 & Bazaar Street Race',
    x: 33,
    z: -24,
    radius: 5.2,
  },
];

export interface RaceCheckpoint {
  x: number;
  z: number;
  label: string;
}

export const TIME_TRIAL_CHECKPOINTS: RaceCheckpoint[] = [
  { x: 36, z: 8, label: 'Bada Bazaar Gate' },
  { x: 10, z: 0, label: 'Old Town Cross' },
  { x: -12, z: -32, label: 'Mandir Chowk' },
  { x: -12, z: -58, label: 'NH-19 Junction' },
  { x: 36, z: -58, label: 'Highway East Turn' },
  { x: 36, z: -12, label: 'Auto Works Finish' },
];

export const STREET_RACE_CHECKPOINTS: RaceCheckpoint[] = [
  { x: 36, z: -58, label: 'NH-19 On-Ramp' },
  { x: 64, z: -58, label: 'Highway Chicane' },
  { x: 10, z: -58, label: 'Dhaba Straight' },
  { x: -36, z: -58, label: 'Sher-e-Punjab Hairpin' },
  { x: -12, z: 0, label: 'Old Town Spine' },
  { x: 36, z: 0, label: 'Bazaar Sprint' },
  { x: 36, z: -12, label: 'Checkered Flag' },
];

export interface RaceRuntimeState {
  active: boolean;
  mode: 'time_trial' | 'street_race' | null;
  checkpointIndex: number;
  checkpoints: RaceCheckpoint[];
  elapsedSec: number;
  targetSec: number;
}

export function createIdleRaceState(): RaceRuntimeState {
  return {
    active: false,
    mode: null,
    checkpointIndex: 0,
    checkpoints: [],
    elapsedSec: 0,
    targetSec: 65,
  };
}

export function startCheckpointRace(mode: 'time_trial' | 'street_race'): RaceRuntimeState {
  const checkpoints = mode === 'street_race' ? STREET_RACE_CHECKPOINTS : TIME_TRIAL_CHECKPOINTS;
  return {
    active: true,
    mode,
    checkpointIndex: 0,
    checkpoints,
    elapsedSec: 0,
    targetSec: mode === 'street_race' ? 75 : 65,
  };
}

export function stepCheckpointRace(
  state: RaceRuntimeState,
  dt: number,
  x: number,
  z: number,
): {
  nextState: RaceRuntimeState;
  checkpointReached: boolean;
  finished: boolean;
  won: boolean;
} {
  if (!state.active || !state.mode || state.checkpoints.length === 0) {
    return { nextState: state, checkpointReached: false, finished: false, won: false };
  }

  const nextElapsed = state.elapsedSec + dt;
  const cp = state.checkpoints[state.checkpointIndex];
  const dist = Math.hypot(x - cp.x, z - cp.z);

  if (dist <= 6.5) {
    const nextIdx = state.checkpointIndex + 1;
    if (nextIdx >= state.checkpoints.length) {
      const won = nextElapsed <= state.targetSec;
      return {
        nextState: {
          ...state,
          active: false,
          elapsedSec: nextElapsed,
          checkpointIndex: state.checkpoints.length,
        },
        checkpointReached: true,
        finished: true,
        won,
      };
    }
    return {
      nextState: {
        ...state,
        elapsedSec: nextElapsed,
        checkpointIndex: nextIdx,
      },
      checkpointReached: true,
      finished: false,
      won: false,
    };
  }

  return {
    nextState: { ...state, elapsedSec: nextElapsed },
    checkpointReached: false,
    finished: false,
    won: false,
  };
}

export function checkPhotoTarget(
  x: number,
  z: number,
  capturedIds: string[],
): {
  nearest: { id: string; name: string; distance: number; alreadyCaptured: boolean } | null;
  inRange: boolean;
} {
  let best: { id: string; name: string; distance: number; alreadyCaptured: boolean } | null = null;
  let inRange = false;

  for (const lm of PHOTO_LANDMARKS) {
    const d = Math.hypot(x - lm.x, z - lm.z);
    if (!best || d < best.distance) {
      best = {
        id: lm.id,
        name: lm.name,
        distance: Math.round(d),
        alreadyCaptured: capturedIds.includes(lm.id),
      };
      inRange = d <= lm.radius;
    }
  }
  return { nearest: best, inRange };
}

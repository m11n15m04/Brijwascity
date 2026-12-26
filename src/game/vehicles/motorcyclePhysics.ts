export type MotorcycleGear = 1 | 2 | 3 | 4 | 5 | 'R';

export interface MotorcycleSpec {
  idleRpm: number;
  peakTorqueRpm: number;
  redlineRpm: number;
  maxForwardSpeedMs: number;
  maxReverseSpeedMs: number;
  baseAccelMs2: number;
  brakeDecelMs2: number;
  handbrakeDecelMs2: number;
  engineBrakeDecelMs2: number;
  aeroDragCoeff: number;
  rollingResistanceMs2: number;
  turnRatePeakRadS: number;
  maxLeanRad: number;
  gearTopSpeedsMs: [number, number, number, number, number];
}

export interface MotorcyclePhysicsState {
  forwardSpeed: number;
  yaw: number;
  leanAngle: number;
  pitchAngle: number;
  steerAngle: number;
  suspensionOffset: number;
  suspensionVelocity: number;
  rpm: number;
  gear: MotorcycleGear;
  driftSlip: number;
}

export interface MotorcyclePhysicsStepInput {
  dt: number;
  throttle: number; // -1..1
  steer: number; // -1 (left) .. +1 (right)
  handbrake: boolean;
  isRidden: boolean;
  activeVehicleId: string;
  hasEngineTune: boolean;
  terrainSlopeSin?: number; // positive = uphill
  groundDeltaY?: number; // vertical terrain change over step
}

export interface MotorcyclePhysicsStepResult {
  speedKmh: number;
  rpm: number;
  rpmNorm: number; // 0..1
  gear: MotorcycleGear;
  gearChanged: 'up' | 'down' | null;
  isBraking: boolean;
  isDrifting: boolean;
  skidIntensity: number; // 0..1
  forwardStepDist: number;
  throttleLoad: number; // 0..1
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export function getMotorcycleSpec(activeVehicleId: string, hasEngineTune: boolean): MotorcycleSpec {
  const isCruiser = activeVehicleId === 'chambal_cruiser';
  const tuneScale = hasEngineTune ? 1.2 : 1.0;
  const maxForwardSpeedMs = (isCruiser ? 25.5 : 21.5) * tuneScale;

  return {
    idleRpm: isCruiser ? 950 : 1100,
    peakTorqueRpm: isCruiser ? 3800 : 4500,
    redlineRpm: isCruiser ? 6200 : 6900,
    maxForwardSpeedMs,
    maxReverseSpeedMs: -4.2,
    baseAccelMs2: (isCruiser ? 13.8 : 12.2) * (hasEngineTune ? 1.18 : 1.0),
    brakeDecelMs2: isCruiser ? 21.5 : 23.0,
    handbrakeDecelMs2: 18.5,
    engineBrakeDecelMs2: isCruiser ? 3.2 : 2.7,
    aeroDragCoeff: isCruiser ? 0.011 : 0.013,
    rollingResistanceMs2: 0.45,
    turnRatePeakRadS: isCruiser ? 2.4 : 2.75,
    maxLeanRad: isCruiser ? 0.46 : 0.54,
    gearTopSpeedsMs: [
      maxForwardSpeedMs * 0.23,
      maxForwardSpeedMs * 0.43,
      maxForwardSpeedMs * 0.64,
      maxForwardSpeedMs * 0.83,
      maxForwardSpeedMs * 1.03,
    ],
  };
}

/**
 * Smooth single/twin cylinder torque curve peaking in mid-range and tapering smoothly near redline.
 */
export function computeMotorcycleTorqueFactor(rpm: number, spec: MotorcycleSpec): number {
  if (rpm <= spec.idleRpm) return 0.72;
  if (rpm >= spec.redlineRpm) return 0.35;
  if (rpm <= spec.peakTorqueRpm) {
    const t = (rpm - spec.idleRpm) / Math.max(1, spec.peakTorqueRpm - spec.idleRpm);
    return 0.74 + 0.34 * Math.sin(t * (Math.PI * 0.5));
  }
  const t = (rpm - spec.peakTorqueRpm) / Math.max(1, spec.redlineRpm - spec.peakTorqueRpm);
  return 1.08 - 0.52 * (t * t);
}

/**
 * Samples terrain slope sin(theta) along heading from two symmetric probe points.
 */
export function computeTerrainSlopeSin(
  x: number,
  z: number,
  yaw: number,
  sampleGroundY: (px: number, pz: number) => number,
): number {
  const probeDist = 0.75;
  const dirX = -Math.sin(yaw);
  const dirZ = -Math.cos(yaw);
  const frontY = sampleGroundY(x + dirX * probeDist, z + dirZ * probeDist);
  const rearY = sampleGroundY(x - dirX * probeDist, z - dirZ * probeDist);
  const dy = frontY - rearY;
  const span = probeDist * 2;
  return clamp(dy / Math.hypot(span, dy), -0.45, 0.45);
}

export function createInitialMotorcyclePhysicsState(yaw: number): MotorcyclePhysicsState {
  return {
    forwardSpeed: 0,
    yaw,
    leanAngle: 0,
    pitchAngle: 0,
    steerAngle: 0,
    suspensionOffset: 0,
    suspensionVelocity: 0,
    rpm: 1100,
    gear: 1,
    driftSlip: 0,
  };
}

export function stepMotorcyclePhysics(
  state: MotorcyclePhysicsState,
  input: MotorcyclePhysicsStepInput,
): MotorcyclePhysicsStepResult {
  const dt = Math.min(Math.max(input.dt, 0.001), 0.05);
  const spec = getMotorcycleSpec(input.activeVehicleId, input.hasEngineTune);
  const prevSpeed = state.forwardSpeed;
  const prevGear = state.gear;
  const slopeSin = clamp(input.terrainSlopeSin ?? 0, -0.45, 0.45);
  const groundDeltaY = clamp(input.groundDeltaY ?? 0, -0.4, 0.4);

  let isBraking = false;
  let isDrifting = false;
  let skidIntensity = 0;
  let throttleLoad = 0;

  if (input.isRidden) {
    const throttle = clamp(input.throttle, -1, 1);
    const steer = clamp(input.steer, -1, 1);

    // Longitudinal acceleration, braking, engine braking & hill gravity
    const gravityDrag = 9.81 * slopeSin * 0.62;
    const speedMag = Math.abs(state.forwardSpeed);
    const aeroDrag = spec.aeroDragCoeff * state.forwardSpeed * speedMag;
    const rollSign = speedMag > 0.05 ? Math.sign(state.forwardSpeed) : 0;
    const rolling = spec.rollingResistanceMs2 * rollSign;

    let netAccel = -gravityDrag - aeroDrag - rolling;

    if (input.handbrake && state.forwardSpeed > 0.4) {
      isBraking = true;
      netAccel -= spec.handbrakeDecelMs2;
      if (state.forwardSpeed > 5.0 && Math.abs(steer) > 0.15) {
        isDrifting = true;
        skidIntensity = clamp((state.forwardSpeed / 16) * (0.45 + Math.abs(steer) * 0.55), 0.25, 1);
      } else {
        skidIntensity = clamp(state.forwardSpeed / 18, 0.1, 0.7);
      }
    } else if (throttle > 0.04) {
      throttleLoad = throttle;
      const torqueMul = computeMotorcycleTorqueFactor(state.rpm, spec);
      // Lower gears deliver crisp mechanical multiplication off the line
      const gearIndex = state.gear === 'R' ? 0 : state.gear - 1;
      const gearMul = [1.32, 1.12, 0.94, 0.8, 0.68][gearIndex] ?? 0.8;
      netAccel += spec.baseAccelMs2 * torqueMul * gearMul * throttle;
    } else if (throttle < -0.04) {
      if (state.forwardSpeed > 0.45) {
        isBraking = true;
        netAccel -= spec.brakeDecelMs2 * Math.abs(throttle);
        if (state.forwardSpeed > 8.5 && Math.abs(throttle) > 0.75) {
          skidIntensity = clamp((state.forwardSpeed - 8) / 14, 0.15, 0.65);
        }
      } else {
        // Gentle reverse walk-back
        netAccel -= 5.8 * Math.abs(throttle);
      }
    } else if (speedMag > 0.08) {
      // Smooth engine braking when coasting off-throttle
      netAccel -= spec.engineBrakeDecelMs2 * Math.sign(state.forwardSpeed);
    }

    state.forwardSpeed += netAccel * dt;
    if (Math.abs(throttle) <= 0.04 && !input.handbrake && Math.abs(state.forwardSpeed) < 0.06) {
      state.forwardSpeed = 0;
    }
    state.forwardSpeed = clamp(state.forwardSpeed, spec.maxReverseSpeedMs, spec.maxForwardSpeedMs);

    // Speed-sensitive steering envelope (agile in town lanes, planted at highway speed)
    const speedAbs = Math.abs(state.forwardSpeed);
    const lowSpeedRamp = clamp(speedAbs / 2.8, 0, 1);
    const highSpeedStability = 1 / (1 + speedAbs * 0.024);
    const driftYawBoost = isDrifting ? 1.38 : 1.0;
    const steerDir = state.forwardSpeed >= -0.08 ? 1 : -1;
    const turnRate = spec.turnRatePeakRadS * lowSpeedRamp * highSpeedStability * driftYawBoost * steerDir;
    state.yaw -= steer * turnRate * dt;

    // Drift rear slip & lean dynamics
    const targetDrift = isDrifting ? -steer * clamp(speedAbs / 12, 0.2, 1) * 0.22 : 0;
    state.driftSlip = damp(state.driftSlip, targetDrift, isDrifting ? 10 : 7, dt);

    const speedRatio = clamp(speedAbs / spec.maxForwardSpeedMs, 0, 1);
    const targetLean = -steer * spec.maxLeanRad * lowSpeedRamp * (0.72 + speedRatio * 0.28) + state.driftSlip * 0.45;
    state.leanAngle = damp(state.leanAngle, clamp(targetLean, -0.62, 0.62), 9.5, dt);

    // Front fork visual steer with subtle high-speed counter-steer impulse
    const counterSteerImpulse = speedAbs > 10 ? steer * 0.09 * clamp((speedAbs - 10) / 12, 0, 1) : 0;
    const targetForkSteer = -steer * (0.42 - speedRatio * 0.24) + counterSteerImpulse;
    state.steerAngle = damp(state.steerAngle, targetForkSteer, 13, dt);

    // Pitch dynamics: squat/lift on hard acceleration, front fork dive on braking
    const accelG = (state.forwardSpeed - prevSpeed) / dt;
    const targetPitch = isBraking
      ? clamp(accelG * 0.0085, -0.14, -0.02)
      : clamp(accelG * 0.0075 + slopeSin * 0.35, -0.12, 0.11);
    state.pitchAngle = damp(state.pitchAngle, targetPitch, 11, dt);
  } else {
    state.forwardSpeed *= Math.exp(-5.5 * dt);
    if (Math.abs(state.forwardSpeed) < 0.04) state.forwardSpeed = 0;
    state.leanAngle = damp(state.leanAngle, 0.09, 8, dt);
    state.pitchAngle = damp(state.pitchAngle, 0, 10, dt);
    state.steerAngle = damp(state.steerAngle, 0.22, 8, dt);
    state.driftSlip = damp(state.driftSlip, 0, 10, dt);
  }

  // Vertical spring-damper suspension over terrain bumps & braking dive
  const bumpVelocityKick = -groundDeltaY * 3.8 + (isBraking ? -0.35 * dt : 0);
  state.suspensionVelocity += bumpVelocityKick;
  const springForce = -145 * state.suspensionOffset - 16 * state.suspensionVelocity;
  state.suspensionVelocity += springForce * dt;
  state.suspensionOffset = clamp(state.suspensionOffset + state.suspensionVelocity * dt, -0.09, 0.09);

  // Automatic 5-speed gearbox with hysteresis to prevent rapid gear hunting
  let nextGear: MotorcycleGear = state.gear;
  if (state.forwardSpeed < -0.25) {
    nextGear = 'R';
  } else {
    const absPosSpeed = Math.max(0, state.forwardSpeed);
    let g: 1 | 2 | 3 | 4 | 5 = typeof state.gear === 'number' ? state.gear : 1;
    // Upshift thresholds (~84% of current gear top speed)
    while (g < 5 && absPosSpeed > spec.gearTopSpeedsMs[g - 1] * 0.86) {
      g = (g + 1) as 1 | 2 | 3 | 4 | 5;
    }
    // Downshift thresholds with hysteresis (~56% of gear below top speed)
    while (g > 1 && absPosSpeed < spec.gearTopSpeedsMs[g - 2] * 0.62) {
      g = (g - 1) as 1 | 2 | 3 | 4 | 5;
    }
    nextGear = g;
  }

  let gearChanged: 'up' | 'down' | null = null;
  if (typeof prevGear === 'number' && typeof nextGear === 'number' && nextGear !== prevGear) {
    gearChanged = nextGear > prevGear ? 'up' : 'down';
  }
  state.gear = nextGear;

  // Engine RPM driven by road speed in current gear + slip/clutch revving
  let targetRpm = spec.idleRpm;
  if (!input.isRidden) {
    targetRpm = 0;
  } else if (nextGear === 'R') {
    targetRpm = spec.idleRpm + (Math.abs(state.forwardSpeed) / 4.2) * 1800;
  } else {
    const gearMax = spec.gearTopSpeedsMs[nextGear - 1];
    const gearMin = nextGear === 1 ? 0 : spec.gearTopSpeedsMs[nextGear - 2] * 0.45;
    const ratioInGear = clamp((Math.max(0, state.forwardSpeed) - gearMin) / Math.max(0.5, gearMax - gearMin), 0, 1.05);
    const clutchBlip = throttleLoad * (nextGear === 1 && state.forwardSpeed < 2.5 ? 1150 : 380);
    targetRpm = spec.idleRpm + ratioInGear * (spec.redlineRpm - spec.idleRpm) * 0.92 + clutchBlip;
  }
  state.rpm = input.isRidden
    ? clamp(damp(state.rpm || spec.idleRpm, targetRpm, 12, dt), spec.idleRpm * 0.9, spec.redlineRpm)
    : damp(state.rpm, 0, 8, dt);

  const rpmNorm = input.isRidden
    ? clamp((state.rpm - spec.idleRpm) / Math.max(1, spec.redlineRpm - spec.idleRpm), 0, 1)
    : 0;

  return {
    speedKmh: Math.round(Math.abs(state.forwardSpeed) * 3.6),
    rpm: Math.round(state.rpm),
    rpmNorm,
    gear: state.gear,
    gearChanged,
    isBraking,
    isDrifting,
    skidIntensity,
    forwardStepDist: state.forwardSpeed * dt,
    throttleLoad,
  };
}

export interface CharacterLocomotionState {
  velX: number;
  velY: number;
  velZ: number;
  yaw: number;
  bankAngle: number;
  stamina: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  jumpCutApplied: boolean;
}

export interface CharacterLocomotionInput {
  dt: number;
  moveX: number;
  moveY: number;
  sprint: boolean;
  jumpJustPressed: boolean;
  jumpHeld: boolean;
  cameraYaw: number;
  uphillSlopeSin?: number; // positive = walking uphill
}

export interface CharacterLocomotionStepResult {
  wishSpeed: number;
  isSprinting: boolean;
  jumped: boolean;
  jumpCutTriggered: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function normalizeAngleDiff(target: number, current: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function createInitialCharacterLocomotionState(yaw: number): CharacterLocomotionState {
  return {
    velX: 0,
    velY: 0,
    velZ: 0,
    yaw,
    bankAngle: 0,
    stamina: 100,
    grounded: true,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    jumpCutApplied: false,
  };
}

/**
 * Pure third-person character locomotion velocity, variable jump, turn-in banking, and slope traction step.
 */
export function stepCharacterLocomotion(
  state: CharacterLocomotionState,
  input: CharacterLocomotionInput,
): CharacterLocomotionStepResult {
  const dt = Math.min(Math.max(input.dt, 0.001), 0.05);

  if (input.jumpJustPressed) {
    state.jumpBufferTimer = 0.13;
  } else {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);
  }

  if (state.grounded) {
    state.coyoteTimer = 0.11;
    state.jumpCutApplied = false;
  } else {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - dt);
  }

  const moveMag = Math.min(1, Math.hypot(input.moveX, input.moveY));
  const hasMove = moveMag > 0.05;
  const isSprinting = hasMove && input.sprint && state.stamina > 2;

  if (isSprinting) {
    state.stamina = Math.max(0, state.stamina - 22 * dt);
  } else {
    state.stamina = Math.min(100, state.stamina + 17 * dt);
  }

  // Uphill slopes subtly slow sprint/walk pace while preserving smooth traction
  const slopeSlow = clamp(Math.max(0, input.uphillSlopeSin ?? 0) * 0.45, 0, 0.34);
  const baseSpeed = isSprinting ? 11.2 : 6.35;
  const targetSpeed = hasMove ? baseSpeed * moveMag * (1 - slopeSlow) : 0;

  const sinY = Math.sin(input.cameraYaw);
  const cosY = Math.cos(input.cameraYaw);
  let wishX = -sinY * input.moveY + cosY * input.moveX;
  let wishZ = -cosY * input.moveY - sinY * input.moveX;
  const wishLen = Math.hypot(wishX, wishZ);
  if (wishLen > 1e-4) {
    wishX /= wishLen;
    wishZ /= wishLen;
  } else {
    wishX = 0;
    wishZ = 0;
  }

  const accel = state.grounded ? (hasMove ? 18 : 14) : 7.2;
  const dampFactor = 1 - Math.exp(-accel * dt);
  state.velX += (wishX * targetSpeed - state.velX) * dampFactor;
  state.velZ += (wishZ * targetSpeed - state.velZ) * dampFactor;

  let jumped = false;
  if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0) {
    state.velY = 8.45;
    state.grounded = false;
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;
    state.jumpCutApplied = false;
    jumped = true;
  }

  // Variable jump height: releasing jump while rising trims upward impulse cleanly
  let jumpCutTriggered = false;
  if (!state.grounded && !state.jumpCutApplied && !input.jumpHeld && state.velY > 2.2) {
    state.velY *= 0.54;
    state.jumpCutApplied = true;
    jumpCutTriggered = true;
  }

  state.velY -= 22.5 * dt;

  const horizSpeed = Math.hypot(state.velX, state.velZ);
  let targetBank = 0;
  if (hasMove && horizSpeed > 0.35) {
    const targetYaw = Math.atan2(-state.velX, -state.velZ);
    const diff = normalizeAngleDiff(targetYaw, state.yaw);
    const yawStep = diff * (1 - Math.exp(-13 * dt));
    state.yaw += yawStep;
    targetBank = clamp(-diff * clamp(horizSpeed / 10, 0.25, 1) * 0.14, -0.18, 0.18);
  }
  state.bankAngle += (targetBank - state.bankAngle) * (1 - Math.exp(-11 * dt));

  return {
    wishSpeed: targetSpeed,
    isSprinting,
    jumped,
    jumpCutTriggered,
  };
}

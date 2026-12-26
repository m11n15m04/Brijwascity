import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialCharacterLocomotionState,
  stepCharacterLocomotion,
} from './characterLocomotion';

test('third-person character locomotion aligns to camera yaw and drains/recovers stamina on sprint', () => {
  const state = createInitialCharacterLocomotionState(0);
  for (let i = 0; i < 30; i++) {
    const res = stepCharacterLocomotion(state, {
      dt: 1 / 60,
      moveX: 0,
      moveY: 1,
      sprint: true,
      jumpJustPressed: false,
      jumpHeld: false,
      cameraYaw: 0,
    });
    assert.equal(res.isSprinting, true);
  }

  assert.ok(state.velZ < -8, `Expected sprint velocity along -Z, got ${state.velZ}`);
  assert.ok(state.stamina < 100, 'Expected stamina drain during sprint');

  const drainedStamina = state.stamina;
  for (let i = 0; i < 30; i++) {
    stepCharacterLocomotion(state, {
      dt: 1 / 60,
      moveX: 0,
      moveY: 0,
      sprint: false,
      jumpJustPressed: false,
      jumpHeld: false,
      cameraYaw: 0,
    });
  }
  assert.ok(state.stamina > drainedStamina, 'Expected stamina recovery while resting');
});

test('variable jump height trims upward velocity on early release and coyote time allows late jump', () => {
  const fullJumpState = createInitialCharacterLocomotionState(0);
  const shortHopState = createInitialCharacterLocomotionState(0);

  stepCharacterLocomotion(fullJumpState, {
    dt: 1 / 60,
    moveX: 0,
    moveY: 0,
    sprint: false,
    jumpJustPressed: true,
    jumpHeld: true,
    cameraYaw: 0,
  });
  stepCharacterLocomotion(shortHopState, {
    dt: 1 / 60,
    moveX: 0,
    moveY: 0,
    sprint: false,
    jumpJustPressed: true,
    jumpHeld: true,
    cameraYaw: 0,
  });

  // Hold Space on fullJumpState vs release immediately on shortHopState
  const fullStep = stepCharacterLocomotion(fullJumpState, {
    dt: 1 / 60,
    moveX: 0,
    moveY: 0,
    sprint: false,
    jumpJustPressed: false,
    jumpHeld: true,
    cameraYaw: 0,
  });
  const cutStep = stepCharacterLocomotion(shortHopState, {
    dt: 1 / 60,
    moveX: 0,
    moveY: 0,
    sprint: false,
    jumpJustPressed: false,
    jumpHeld: false,
    cameraYaw: 0,
  });

  assert.equal(fullStep.jumpCutTriggered, false);
  assert.equal(cutStep.jumpCutTriggered, true);
  assert.ok(fullJumpState.velY > shortHopState.velY + 2.0);

  // Coyote time test: step slightly after leaving ground
  const coyoteState = createInitialCharacterLocomotionState(0);
  stepCharacterLocomotion(coyoteState, {
    dt: 0.016,
    moveX: 0,
    moveY: 1,
    sprint: false,
    jumpJustPressed: false,
    jumpHeld: false,
    cameraYaw: 0,
  });
  coyoteState.grounded = false;
  const lateJump = stepCharacterLocomotion(coyoteState, {
    dt: 0.016,
    moveX: 0,
    moveY: 1,
    sprint: false,
    jumpJustPressed: true,
    jumpHeld: true,
    cameraYaw: 0,
  });
  assert.equal(lateJump.jumped, true);
});

test('turn-in banking leans smoothly during sharp sprint turns and slope slows uphill stride', () => {
  const flatState = createInitialCharacterLocomotionState(0);
  const uphillState = createInitialCharacterLocomotionState(0);

  // Build straight sprint momentum
  for (let i = 0; i < 30; i++) {
    stepCharacterLocomotion(flatState, {
      dt: 1 / 60,
      moveX: 0,
      moveY: 1,
      sprint: true,
      jumpJustPressed: false,
      jumpHeld: false,
      cameraYaw: 0,
      uphillSlopeSin: 0,
    });
    stepCharacterLocomotion(uphillState, {
      dt: 1 / 60,
      moveX: 0,
      moveY: 1,
      sprint: true,
      jumpJustPressed: false,
      jumpHeld: false,
      cameraYaw: 0,
      uphillSlopeSin: 0.35,
    });
  }

  // Initiate sharp right turn while sprinting
  for (let i = 0; i < 6; i++) {
    stepCharacterLocomotion(flatState, {
      dt: 1 / 60,
      moveX: 1,
      moveY: 0.2,
      sprint: true,
      jumpJustPressed: false,
      jumpHeld: false,
      cameraYaw: 0,
      uphillSlopeSin: 0,
    });
  }

  assert.ok(Math.abs(flatState.bankAngle) > 0.01, `Expected turn-in banking angle during sharp turn, got ${flatState.bankAngle}`);
  const flatSpeed = Math.hypot(flatState.velX, flatState.velZ);
  const uphillSpeed = Math.hypot(uphillState.velX, uphillState.velZ);
  assert.ok(flatSpeed > uphillSpeed, 'Expected uphill slope to moderate sprint speed');
});

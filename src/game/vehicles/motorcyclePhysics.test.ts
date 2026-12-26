import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMotorcycleTorqueFactor,
  computeTerrainSlopeSin,
  createInitialMotorcyclePhysicsState,
  getMotorcycleSpec,
  stepMotorcyclePhysics,
} from './motorcyclePhysics';

test('motorcycle accelerates through 5 gears and shifts up smoothly with RPM dynamics', () => {
  const state = createInitialMotorcyclePhysicsState(0);
  const gearChanges: Array<'up' | 'down'> = [];
  let maxGearSeen = 1;
  let maxSpeedSeen = 0;

  for (let i = 0; i < 240; i++) {
    const res = stepMotorcyclePhysics(state, {
      dt: 1 / 60,
      throttle: 1,
      steer: 0,
      handbrake: false,
      isRidden: true,
      activeVehicleId: 'rajdoot_350',
      hasEngineTune: false,
    });
    if (res.gearChanged) gearChanges.push(res.gearChanged);
    if (typeof res.gear === 'number') maxGearSeen = Math.max(maxGearSeen, res.gear);
    maxSpeedSeen = Math.max(maxSpeedSeen, res.speedKmh);
  }

  assert.ok(maxGearSeen >= 4, `Expected bike to reach gear 4+, got G${maxGearSeen}`);
  assert.ok(gearChanges.includes('up'), 'Expected sequential upshift events');
  assert.ok(maxSpeedSeen >= 65, `Expected realistic top speed >= 65 km/h, got ${maxSpeedSeen}`);
  assert.ok(state.rpm >= 1100 && state.rpm <= 6900);
});

test('chambal_cruiser + engine_tune outperforms stock rajdoot_350 top speed and torque curve peaks mid-range', () => {
  const stockSpec = getMotorcycleSpec('rajdoot_350', false);
  const tunedCruiserSpec = getMotorcycleSpec('chambal_cruiser', true);
  assert.ok(tunedCruiserSpec.maxForwardSpeedMs > stockSpec.maxForwardSpeedMs);

  const idleTorque = computeMotorcycleTorqueFactor(stockSpec.idleRpm, stockSpec);
  const peakTorque = computeMotorcycleTorqueFactor(stockSpec.peakTorqueRpm, stockSpec);
  const redlineTorque = computeMotorcycleTorqueFactor(stockSpec.redlineRpm - 50, stockSpec);
  assert.ok(peakTorque > idleTorque);
  assert.ok(peakTorque > redlineTorque);
});

test('braking triggers fork dive, brake light flag, downshifts, and handbrake drift increases yaw rate', () => {
  const state = createInitialMotorcyclePhysicsState(0);
  for (let i = 0; i < 150; i++) {
    stepMotorcyclePhysics(state, {
      dt: 1 / 60,
      throttle: 1,
      steer: 0,
      handbrake: false,
      isRidden: true,
      activeVehicleId: 'rajdoot_350',
      hasEngineTune: false,
    });
  }
  const cruisingYaw = state.yaw;

  // Handbrake + corner steer triggers drift skid and tighter yaw turn-in
  const driftRes = stepMotorcyclePhysics(state, {
    dt: 0.03,
    throttle: 0,
    steer: 1,
    handbrake: true,
    isRidden: true,
    activeVehicleId: 'rajdoot_350',
    hasEngineTune: false,
  });

  assert.equal(driftRes.isBraking, true);
  assert.equal(driftRes.isDrifting, true);
  assert.ok(driftRes.skidIntensity > 0.2);
  assert.ok(state.pitchAngle < 0, 'Expected negative pitch (fork nose-dive) under braking');
  assert.ok(state.yaw < cruisingYaw, 'Expected cornering yaw change during right steer');

  // Continue braking to verify downshift event
  let sawDownshift = false;
  for (let i = 0; i < 90; i++) {
    const r = stepMotorcyclePhysics(state, {
      dt: 1 / 60,
      throttle: -1,
      steer: 0,
      handbrake: false,
      isRidden: true,
      activeVehicleId: 'rajdoot_350',
      hasEngineTune: false,
    });
    if (r.gearChanged === 'down') sawDownshift = true;
  }
  assert.equal(sawDownshift, true, 'Expected sequential downshift when braking from high speed');
});

test('terrain slope slows uphill climb and bump impulse activates suspension spring', () => {
  const flatState = createInitialMotorcyclePhysicsState(0);
  const uphillState = createInitialMotorcyclePhysicsState(0);

  for (let i = 0; i < 90; i++) {
    stepMotorcyclePhysics(flatState, {
      dt: 1 / 60,
      throttle: 1,
      steer: 0,
      handbrake: false,
      isRidden: true,
      activeVehicleId: 'rajdoot_350',
      hasEngineTune: false,
      terrainSlopeSin: 0,
    });
    stepMotorcyclePhysics(uphillState, {
      dt: 1 / 60,
      throttle: 1,
      steer: 0,
      handbrake: false,
      isRidden: true,
      activeVehicleId: 'rajdoot_350',
      hasEngineTune: false,
      terrainSlopeSin: 0.28,
    });
  }

  assert.ok(flatState.forwardSpeed > uphillState.forwardSpeed);

  const bumpRes = stepMotorcyclePhysics(flatState, {
    dt: 0.02,
    throttle: 0.5,
    steer: 0,
    handbrake: false,
    isRidden: true,
    activeVehicleId: 'rajdoot_350',
    hasEngineTune: false,
    groundDeltaY: 0.18,
  });
  assert.ok(Math.abs(flatState.suspensionOffset) > 0.0005 || Math.abs(flatState.suspensionVelocity) > 0.1);
  assert.ok(bumpRes.speedKmh > 0);

  // Slope probe helper sanity check (facing north = -Z)
  const uphillSin = computeTerrainSlopeSin(0, 0, 0, (_x, z) => (z < 0 ? 1.5 : 0));
  assert.ok(uphillSin > 0.4);
});

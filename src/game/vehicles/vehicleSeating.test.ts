import assert from 'node:assert/strict';
import test from 'node:test';
import { VEHICLE_CATALOG } from './vehicleCatalog';
import {
  computePedalLimbAngles,
  computeSafeExitPosition,
  getCameraBehindVehicleYaw,
  getVehicleSeatConfig,
  VEHICLE_SEAT_CONFIGS,
} from './vehicleSeating';

test('every vehicle in catalog has a valid riderSeat configuration', () => {
  for (const spec of VEHICLE_CATALOG) {
    const cfg = VEHICLE_SEAT_CONFIGS[spec.id];
    assert.ok(cfg, `Missing seat config for vehicle ${spec.id}`);
    assert.equal(Number.isFinite(cfg.localPos.x), true);
    assert.equal(Number.isFinite(cfg.localPos.y), true);
    assert.equal(Number.isFinite(cfg.localPos.z), true);
    assert.ok(
      cfg.exitSideClearance > cfg.vehicleCollisionRadius,
      `${spec.id} exitSideClearance must exceed vehicleCollisionRadius`,
    );

    if (spec.managedByLegacyController) {
      assert.equal(cfg.forwardAxis, '-z');
      assert.equal(cfg.localYaw, 0);
    } else {
      assert.equal(cfg.forwardAxis, '+z');
      assert.equal(cfg.localYaw, Math.PI);
    }
  }
});

test('specific vehicle posture mapping matches design requirements', () => {
  assert.equal(getVehicleSeatConfig('heritage_hand_rickshaw').posture, 'hand_cart');
  assert.equal(getVehicleSeatConfig('e_rickshaw').posture, 'rickshaw_cab');
  assert.equal(getVehicleSeatConfig('auto_rickshaw').posture, 'rickshaw_cab');
  assert.equal(getVehicleSeatConfig('desi_bicycle').posture, 'bicycle');
  assert.equal(getVehicleSeatConfig('cycle_rickshaw').posture, 'cycle_rickshaw');
  assert.equal(getVehicleSeatConfig('braj_scooty').posture, 'scooter');
  assert.equal(getVehicleSeatConfig('chetan_scooter').posture, 'scooter');
  assert.equal(getVehicleSeatConfig('maruti_hatchback').posture, 'car_driver');
  assert.ok(getVehicleSeatConfig('maruti_hatchback').localPos.x < 0, 'RHD car driver sits on right side (-X in +Z car frame)');
});

test('getCameraBehindVehicleYaw aligns behind both +Z and -Z vehicles', () => {
  assert.equal(getCameraBehindVehicleYaw(0.5, '-z'), 0.5);
  assert.equal(getCameraBehindVehicleYaw(0.5, '+z'), 0.5 + Math.PI);
});

test('computePedalLimbAngles drives left and right legs in opposing phase', () => {
  const quarter = computePedalLimbAngles(Math.PI / 2);
  assert.ok(quarter.leftThighX > quarter.rightThighX);
  assert.ok(quarter.leftShinX < quarter.rightShinX);

  const threeQuarter = computePedalLimbAngles((3 * Math.PI) / 2);
  assert.ok(threeQuarter.rightThighX > threeQuarter.leftThighX);
});

test('computeSafeExitPosition clears vehicle collider and switches sides if obstacle blocks left exit', () => {
  const seatCfg = getVehicleSeatConfig('heritage_hand_rickshaw');
  const blockedLeftObstacles = [
    { x: -2.2, z: 0, halfW: 1.5, halfD: 3 },
  ];

  const exitPos = computeSafeExitPosition({
    vehicleX: 0,
    vehicleZ: 0,
    vehicleYaw: 0,
    seatConfig: seatCfg,
    obstacles: blockedLeftObstacles,
    worldHalfLimit: 500,
    waterSeason: 'normal',
    sampleGroundY: () => 0,
  });

  // Left side (-X) is blocked by wall, so exit should land cleanly on right side (+X) outside vehicle radius
  assert.ok(exitPos.x >= seatCfg.vehicleCollisionRadius, `Expected right-side exit, got x=${exitPos.x}`);
  assert.ok(Math.hypot(exitPos.x, exitPos.z) >= seatCfg.vehicleCollisionRadius);
});

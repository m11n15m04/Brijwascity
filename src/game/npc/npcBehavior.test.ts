import test from 'node:test';
import assert from 'node:assert/strict';
import { getNpcDailyPace, stepNpcWaypoint } from './npcBehavior';

test('getNpcDailyPace peaks during morning and evening bazaar hours and slows at night', () => {
  assert.ok(getNpcDailyPace(9) > 1.0);
  assert.ok(getNpcDailyPace(18.5) > 1.1);
  assert.ok(getNpcDailyPace(23.5) < 0.7);
  assert.ok(getNpcDailyPace(2.0) < 0.7);
});

test('stepNpcWaypoint moves along path and advances waypoint index on arrival', () => {
  const path = [
    { x: 0, z: 0 },
    { x: 10, z: 0 },
    { x: 10, z: 10 },
  ];
  const step1 = stepNpcWaypoint(0, 0, path, 1, 2.0, 1.0);
  assert.equal(step1.waypointIndex, 1);
  assert.ok(Math.abs(step1.x - 2.0) < 1e-6);
  assert.equal(step1.z, 0);

  const stepArrive = stepNpcWaypoint(9.8, 0, path, 1, 2.0, 0.5);
  assert.equal(stepArrive.waypointIndex, 2);
});

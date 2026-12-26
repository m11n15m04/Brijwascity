import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildingsToBoxObstacles,
  getDistrictAt,
  groundHeightAt,
  resolveCircleObstacles,
} from './collisionMath';
import { BUILDINGS, WORLD_BOUNDS } from '../../config/worldData';

test('town basin terrain is flat at y=0 and countryside varies gently', () => {
  assert.equal(groundHeightAt(0, 0), 0);
  assert.equal(groundHeightAt(-12, 6), 0);
  assert.notEqual(groundHeightAt(120, 120), 0);
});

test('district lookup maps Mathura zones accurately', () => {
  assert.equal(getDistrictAt(-12, 6), 'old_town');
  assert.equal(getDistrictAt(36, 0), 'market');
  assert.equal(getDistrictAt(-25, 45), 'residential');
  assert.equal(getDistrictAt(0, -58), 'highway');
  assert.equal(getDistrictAt(95, 50), 'countryside');
});

test('player circle collision pushes out of Shri Krishna Mandir and respects bounds', () => {
  const obstacles = buildingsToBoxObstacles(BUILDINGS);
  // Temple is at (0, -28) width 14 depth 14 -> edges x in [-7,7], z in [-35,-21]
  const res = resolveCircleObstacles(0, -22, 0.6, obstacles, WORLD_BOUNDS.playableHalfSize);
  assert.equal(res.collided, true);
  assert.ok(res.z >= -21 + 0.59, `Expected z >= -20.41, got ${res.z}`);

  const boundRes = resolveCircleObstacles(
    WORLD_BOUNDS.playableHalfSize + 80,
    0,
    0.6,
    obstacles,
    WORLD_BOUNDS.playableHalfSize,
  );
  assert.equal(boundRes.collided, true);
  assert.ok(boundRes.x <= WORLD_BOUNDS.playableHalfSize - 0.6 + 1e-6);
});

test('rotated buildings swap width and depth in collision bounds', () => {
  const obstacles = buildingsToBoxObstacles(BUILDINGS);
  // gupta_kirana: x=-24, z=-12, width=10, depth=9, facing=PI/2 -> halfW=4.5, halfD=5.0
  const kiranaIdx = BUILDINGS.findIndex((b) => b.id === 'gupta_kirana');
  assert.ok(kiranaIdx >= 0);
  const kiranaOb = obstacles[kiranaIdx];
  assert.ok(Math.abs(kiranaOb.halfW - 4.5) < 1e-5, `Expected halfW=4.5, got ${kiranaOb.halfW}`);
  assert.ok(Math.abs(kiranaOb.halfD - 5.0) < 1e-5, `Expected halfD=5.0, got ${kiranaOb.halfD}`);

  // Walking just outside rotated east edge (-24 + 4.5 + 0.65 = -18.85) should not collide
  const clearEast = resolveCircleObstacles(-18.8, -12, 0.55, obstacles, WORLD_BOUNDS.playableHalfSize);
  assert.equal(clearEast.collided, false);
});


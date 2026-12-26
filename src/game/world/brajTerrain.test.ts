import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveCircleObstacles } from '../physics/collisionMath';
import {
  GOVARDHAN_HILL,
  getBridgeDeckHeightAt,
  getDistrictAt,
  getRegionAt,
  getWaterDepthAt,
  groundHeightAt,
  isInDeepWater,
  isInSacredZone,
  terrainHeightOnly,
  yamunaCenterX,
} from './brajTerrain';

test('Mathura core stays flat while Govardhan Hill rises organically', () => {
  assert.equal(groundHeightAt(0, 0), 0);
  assert.equal(groundHeightAt(-12, 6), 0);

  const hillHeight = groundHeightAt(GOVARDHAN_HILL.centerX, GOVARDHAN_HILL.centerZ);
  assert.ok(hillHeight > 15, `Expected Govardhan peak > 15m, got ${hillHeight}`);
});

test('Yamuna bridges span above the sunken river channel with zero water depth on deck', () => {
  const deckY = getBridgeDeckHeightAt(135, -58);
  assert.ok(deckY !== null && deckY > 2.5);
  assert.equal(groundHeightAt(135, -58), deckY);
  assert.ok(terrainHeightOnly(135, -58) < -1.5);
  assert.equal(getWaterDepthAt(135, -58, 'normal'), 0);
});

test('seasonal Yamuna water level changes depth and waterGuard blocks land entry into deep water', () => {
  const riverX = yamunaCenterX(0);
  const lowDepth = getWaterDepthAt(riverX, 0, 'low_season');
  const normDepth = getWaterDepthAt(riverX, 0, 'normal');
  const monsoonDepth = getWaterDepthAt(riverX, 0, 'monsoon_high');

  assert.ok(lowDepth > 0);
  assert.ok(normDepth > lowDepth);
  assert.ok(monsoonDepth > normDepth);
  assert.equal(isInDeepWater(riverX, 0, 'normal'), true);

  const blocked = resolveCircleObstacles(riverX, 0, 0.5, [], 620, {
    prevX: 95,
    prevZ: 0,
    season: 'normal',
    allowWater: false,
  });
  assert.equal(blocked.waterBlocked, true);
  assert.equal(blocked.x, 95);

  const allowedBoat = resolveCircleObstacles(riverX, 0, 1.5, [], 620, {
    prevX: 120,
    prevZ: 0,
    season: 'normal',
    allowWater: true,
  });
  assert.equal(allowedBoat.waterBlocked, false);
  assert.equal(allowedBoat.x, riverX);
});

test('region, district, and sacred zone lookups match all 4 Braj regions', () => {
  assert.equal(getRegionAt(0, 0), 'mathura');
  assert.equal(getRegionAt(-24, -310), 'vrindavan');
  assert.equal(getRegionAt(260, 20), 'gokul');
  assert.equal(getRegionAt(-365, -18), 'govardhan');

  assert.equal(getDistrictAt(-104, 112), 'mathura_newtown');
  assert.equal(getDistrictAt(-24, -310), 'vrindavan_temples');
  assert.equal(getDistrictAt(260, 20), 'gokul_village');
  assert.equal(getDistrictAt(-365, -18), 'govardhan_hill');

  assert.equal(isInSacredZone(-24, -310)?.id, 'sacred_banke_bihari');
  assert.equal(isInSacredZone(-360, -175)?.id, 'sacred_kusum_sarovar');
  assert.equal(isInSacredZone(45, -60), null);
});

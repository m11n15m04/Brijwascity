import test from 'node:test';
import assert from 'node:assert/strict';
import { getReputationStatus, REPUTATION_TIERS } from './reputationSystem';

test('reputation tiers advance from Level 1 Newcomer to Level 5 Legend of Braj and unlock outfits/properties', () => {
  assert.equal(REPUTATION_TIERS.length, 5);

  const lv1 = getReputationStatus(0);
  assert.equal(lv1.tier.level, 1);
  assert.equal(lv1.tier.title, 'Newcomer');
  assert.deepEqual(lv1.unlockedOutfits, ['kurta_classic']);

  const lv3 = getReputationStatus(320);
  assert.equal(lv3.tier.level, 3);
  assert.equal(lv3.tier.title, 'Town Favourite');
  assert.ok(lv3.unlockedAccessories.includes('aviator_shades'));
  assert.ok(lv3.unlockedProperties.includes('Chacha Tapri Corner'));

  const lv5 = getReputationStatus(1150);
  assert.equal(lv5.tier.level, 5);
  assert.equal(lv5.tier.title, 'Legend of Braj');
  assert.ok(lv5.unlockedOutfits.includes('royal_indigo'));
  assert.ok(lv5.unlockedAccessories.includes('braj_turban'));
  assert.ok(lv5.unlockedProperties.includes('Braj Heritage Haveli'));
});

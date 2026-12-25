import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceMissionOnEvent,
  createInitialMissionStates,
  getActiveMission,
  validateAndApplyPurchase,
} from './missionLogic';
import { SHOP_ITEMS } from '../../config/gameConfig';

test('mission progression completes Mission 1 and unlocks Mission 2', () => {
  let states = createInitialMissionStates();
  assert.equal(getActiveMission(states)?.def.id, 'm1_homecoming');

  // Step 1: walk 12m
  let r1 = advanceMissionOnEvent(states, { type: 'move', distanceDelta: 13, isRiding: false });
  assert.equal(r1.stepCompleted, true);
  assert.equal(r1.completedMission, null);
  states = r1.missions;
  assert.equal(getActiveMission(states)?.step.id, 'm1_chacha');

  // Step 2: talk to Chacha Ram
  let r2 = advanceMissionOnEvent(states, { type: 'npc', npcId: 'chacha_ram' });
  assert.equal(r2.completedMission?.id, 'm1_homecoming');
  assert.equal(r2.completedMission?.reward, 300);
  states = r2.missions;
  assert.equal(getActiveMission(states)?.def.id, 'm2_first_delivery');
});

test('shop purchase validation enforces wallet balance and duplicate ownership', () => {
  const chai = SHOP_ITEMS.find((i) => i.id === 'masala_chai')!;
  const cruiser = SHOP_ITEMS.find((i) => i.id === 'chambal_cruiser')!;

  const okRes = validateAndApplyPurchase({
    item: chai,
    wallet: 1500,
    ownedVehicles: [],
    ownedUpgrades: [],
    worldTimeLabel: '09:30 AM',
  });
  assert.equal(okRes.ok, true);
  assert.equal(okRes.newWallet, 1475);
  assert.equal(okRes.healthDelta, 30);

  const poorRes = validateAndApplyPurchase({
    item: cruiser,
    wallet: 1500,
    ownedVehicles: [],
    ownedUpgrades: [],
    worldTimeLabel: '09:30 AM',
  });
  assert.equal(poorRes.ok, false);
  assert.equal(poorRes.newWallet, 1500);

  const dupRes = validateAndApplyPurchase({
    item: cruiser,
    wallet: 5000,
    ownedVehicles: ['chambal_cruiser'],
    ownedUpgrades: [],
    worldTimeLabel: '09:30 AM',
  });
  assert.equal(dupRes.ok, false);
});

test('full campaign advances cleanly through Missions 1 to 5', () => {
  let states = createInitialMissionStates();

  // Mission 1
  states = advanceMissionOnEvent(states, { type: 'move', distanceDelta: 12, isRiding: false }).missions;
  states = advanceMissionOnEvent(states, { type: 'npc', npcId: 'chacha_ram' }).missions;
  assert.equal(getActiveMission(states)?.def.id, 'm2_first_delivery');

  // Mission 2
  states = advanceMissionOnEvent(states, { type: 'npc', npcId: 'lala_gupta' }).missions;
  states = advanceMissionOnEvent(states, { type: 'npc', npcId: 'sharma_ji' }).missions;
  assert.equal(getActiveMission(states)?.def.id, 'm3_new_wheels');

  // Mission 3
  states = advanceMissionOnEvent(states, { type: 'npc', npcId: 'mechanic_raju' }).missions;
  const m3Done = advanceMissionOnEvent(states, { type: 'move', distanceDelta: 25, isRiding: true });
  assert.equal(m3Done.completedMission?.unlocksVehicle, 'rajdoot_350');
  states = m3Done.missions;
  assert.equal(getActiveMission(states)?.def.id, 'm4_lost_customer');

  // Mission 4
  states = advanceMissionOnEvent(states, { type: 'location', x: 48, z: -64 }).missions;
  states = advanceMissionOnEvent(states, { type: 'npc', npcId: 'traveler_kabir' }).missions;
  states = advanceMissionOnEvent(states, { type: 'npc', npcId: 'sardar_harpreet' }).missions;
  assert.equal(getActiveMission(states)?.def.id, 'm5_new_opportunity');

  // Mission 5
  states = advanceMissionOnEvent(states, { type: 'location', x: 78, z: 44 }).missions;
  const m5Done = advanceMissionOnEvent(states, { type: 'npc', npcId: 'meera_didi' });
  assert.equal(m5Done.completedMission?.unlocksChapter, 'Chapter 2: Braj Rising');
  assert.equal(getActiveMission(m5Done.missions), null);
});


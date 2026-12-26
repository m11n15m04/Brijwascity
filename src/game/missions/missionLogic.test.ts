import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS, SHOP_ITEMS } from '../../config/gameConfig';
import {
  checkPhotoTarget,
  startCheckpointRace,
  stepCheckpointRace,
} from '../activities/activitySystem';
import { migrateSavePayload, SAVE_VERSION } from '../../services/saveService';
import {
  advanceMissionOnEvent,
  createInitialMissionStates,
  getActiveMission,
  validateAndApplyPurchase,
} from './missionLogic';
import {
  activateSideMission,
  advanceSideMissionOnEvent,
  createInitialSideMissionStates,
  migrateMainMissionStates,
} from './missionManager';
import { MAIN_STORY_MISSIONS } from './mainStoryMissions';
import { SIDE_MISSIONS } from './sideMissions';

test('mission progression completes Mission 1 and unlocks Mission 2 (Trouble at the Tapri)', () => {
  let states = createInitialMissionStates();
  assert.equal(MAIN_STORY_MISSIONS.length, 12);
  assert.equal(getActiveMission(states)?.def.id, 'm1_homecoming');

  // Step 1: walk 12m
  const r1 = advanceMissionOnEvent(states, { type: 'move', distanceDelta: 13, isRiding: false });
  assert.equal(r1.stepCompleted, true);
  assert.equal(r1.completedMission, null);
  states = r1.missions;
  assert.equal(getActiveMission(states)?.step.id, 'm1_chacha');

  // Step 2: talk to Chacha Ram
  const r2 = advanceMissionOnEvent(states, { type: 'npc', npcId: 'chacha_ram' });
  assert.equal(r2.completedMission?.id, 'm1_homecoming');
  assert.equal(r2.completedMission?.reward, 300);
  states = r2.missions;
  assert.equal(getActiveMission(states)?.def.id, 'm2_trouble_tapri');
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

test('full 12-mission campaign THE RISE AND FALL OF BHAU advances cleanly from M1 to M12', () => {
  let states = createInitialMissionStates();

  // M1 Homecoming
  states = advanceMissionOnEvent(states, { type: 'move', distanceDelta: 12, isRiding: false }).missions;
  states = advanceMissionOnEvent(states, { type: 'npc', npcId: 'chacha_ram' }).missions;
  assert.equal(getActiveMission(states)?.def.id, 'm2_trouble_tapri');

  // M2 Trouble at the Tapri
  states = advanceMissionOnEvent(states, { type: 'combat', targetId: 'kaalia_henchman' }).missions;
  states = advanceMissionOnEvent(states, { type: 'npc', npcId: 'chacha_ram' }).missions;
  assert.equal(getActiveMission(states)?.def.id, 'm3_missing_parcel');

  // M3 The Missing Parcel
  states = advanceMissionOnEvent(states, { type: 'npc', npcId: 'lala_gupta' }).missions;
  states = advanceMissionOnEvent(states, { type: 'npc', npcId: 'sharma_ji' }).missions;
  assert.equal(getActiveMission(states)?.def.id, 'm4_market_pressure');

  // M4 Market Under Pressure
  states = advanceMissionOnEvent(states, { type: 'npc', npcId: 'meera_didi' }).missions;
  states = advanceMissionOnEvent(states, { type: 'npc', npcId: 'kamlesh_ji' }).missions;
  const m4Done = advanceMissionOnEvent(states, { type: 'npc', npcId: 'ananya_bazaar' });
  assert.equal(m4Done.completedMission?.unlocksChapter, 'Chapter 2: Rising Resistance');
  states = m4Done.missions;
  assert.equal(getActiveMission(states)?.def.id, 'm5_highway_chase');

  // M5 Highway Chase
  states = advanceMissionOnEvent(states, { type: 'location', x: 48, z: -64 }).missions;
  states = advanceMissionOnEvent(states, { type: 'move', distanceDelta: 36, isRiding: true }).missions;
  states = advanceMissionOnEvent(states, { type: 'combat', targetId: 'highway_courier' }).missions;
  const m5Done = advanceMissionOnEvent(states, { type: 'npc', npcId: 'sardar_harpreet' });
  assert.equal(m5Done.completedMission?.unlocksVehicle, 'rajdoot_350');
  states = m5Done.missions;
  assert.equal(getActiveMission(states)?.def.id, 'm6_village_secret');

  // M6 The Village Secret
  states = advanceMissionOnEvent(states, { type: 'npc', npcId: 'ramu_kaka' }).missions;
  states = advanceMissionOnEvent(states, { type: 'npc', npcId: 'kisan_raghav' }).missions;
  assert.equal(getActiveMission(states)?.def.id, 'm7_garage_trouble');

  // M7 Garage Trouble
  states = advanceMissionOnEvent(states, { type: 'npc', npcId: 'mechanic_raju' }).missions;
  states = advanceMissionOnEvent(states, { type: 'combat', targetId: 'raju_thugs' }).missions;
  const m7Done = advanceMissionOnEvent(states, { type: 'move', distanceDelta: 42, isRiding: true });
  assert.equal(m7Done.completedMission?.unlocksUpgrade, 'engine_tune');
  states = m7Done.missions;
  assert.equal(getActiveMission(states)?.def.id, 'm8_festival_lights');

  // M8 Festival of Lights
  states = advanceMissionOnEvent(states, { type: 'npc', npcId: 'pandit_ramesh' }).missions;
  states = advanceMissionOnEvent(states, { type: 'npc', npcId: 'traveler_kabir' }).missions;
  states = advanceMissionOnEvent(states, { type: 'npc', npcId: 'pandit_ramesh' }).missions;
  assert.equal(getActiveMission(states)?.def.id, 'm9_hidden_ledger');

  // M9 The Hidden Ledger
  states = advanceMissionOnEvent(states, { type: 'location', x: -58, z: -18 }).missions;
  states = advanceMissionOnEvent(states, { type: 'npc', npcId: 'sharma_ji' }).missions;
  assert.equal(getActiveMission(states)?.def.id, 'm10_bhau_warning');

  // M10 Bhau's Warning
  states = advanceMissionOnEvent(states, { type: 'npc', npcId: 'bhau_singh' }).missions;
  states = advanceMissionOnEvent(states, { type: 'location', x: -6.8, z: 14 }).missions;
  assert.equal(getActiveMission(states)?.def.id, 'm11_last_stand');

  // M11 The Last Stand
  states = advanceMissionOnEvent(states, { type: 'npc', npcId: 'chacha_ram' }).missions;
  states = advanceMissionOnEvent(states, { type: 'combat', targetId: 'sher_singh' }).missions;
  assert.equal(getActiveMission(states)?.def.id, 'm12_fall_of_bhau');

  // M12 The Fall of Bhau
  states = advanceMissionOnEvent(states, { type: 'combat', targetId: 'bhau_singh' }).missions;
  const m12Done = advanceMissionOnEvent(states, { type: 'npc', npcId: 'chacha_ram' });
  assert.equal(m12Done.completedMission?.id, 'm12_fall_of_bhau');
  assert.equal(m12Done.completedMission?.unlocksProperty, 'Braj Heritage Haveli');
  assert.equal(m12Done.completedMission?.unlocksChapter, 'Legend of Braj');
  assert.equal(getActiveMission(m12Done.missions), null);
});

test('legacy v1 save migrates cleanly into v3 12-mission & 22-side-mission structure', () => {
  const legacySaved = [
    { id: 'm1_homecoming', status: 'completed' as const, stepIndex: 2, progressDistance: 0 },
    { id: 'm2_first_delivery', status: 'completed' as const, stepIndex: 2, progressDistance: 0 },
    { id: 'm3_new_wheels', status: 'active' as const, stepIndex: 1, progressDistance: 5 },
  ];
  const migratedMissions = migrateMainMissionStates(legacySaved);
  assert.equal(migratedMissions.length, 12);
  assert.equal(migratedMissions[0].status, 'completed');
  assert.equal(migratedMissions[1].status, 'completed');
  assert.equal(migratedMissions[2].status, 'active');

  const migratedPayload = migrateSavePayload({
    version: 1,
    wallet: 4200,
    missions: legacySaved,
    settings: { ...DEFAULT_SETTINGS, graphicsQuality: 'balanced' as unknown as 'medium' },
  });
  assert.equal(migratedPayload.version, SAVE_VERSION);
  assert.equal(migratedPayload.wallet, 4200);
  assert.equal(migratedPayload.missions.length, 12);
  assert.equal(migratedPayload.sideMissions.length, 22);
  assert.deepEqual(migratedPayload.discoveredRegions, ['mathura']);
  assert.equal(migratedPayload.settings.graphicsQuality, 'medium');
});

test('22 side missions activate, complete (including regional quests), and block infinite reward farming', () => {
  assert.equal(SIDE_MISSIONS.length, 22);
  let sides = createInitialSideMissionStates();

  const act = activateSideMission(sides, 'sm3_gully_cricket');
  assert.equal(act.activated?.id, 'sm3_gully_cricket');
  sides = act.sideMissions;

  // Step 1: visit Braj Maidan pitch
  const s1 = advanceSideMissionOnEvent(sides, act.activeSideMissionId, {
    type: 'location',
    x: 18,
    z: 32,
  });
  assert.equal(s1.stepCompleted, true);
  sides = s1.sideMissions;

  // Step 2: win cricket match -> first time grants reward
  const s2 = advanceSideMissionOnEvent(sides, s1.activeSideMissionId, {
    type: 'activity',
    activityId: 'cricket',
    won: true,
  });
  assert.equal(s2.completedSideMission?.id, 'sm3_gully_cricket');
  assert.equal(s2.grantFirstTimeReward, true);

  // Replay sm3_gully_cricket -> second completion MUST NOT re-grant reward
  const replayAct = activateSideMission(s2.sideMissions, 'sm3_gully_cricket');
  assert.equal(replayAct.activated?.id, 'sm3_gully_cricket');
  const r1 = advanceSideMissionOnEvent(replayAct.sideMissions, replayAct.activeSideMissionId, {
    type: 'location',
    x: 18,
    z: 32,
  });
  const r2 = advanceSideMissionOnEvent(r1.sideMissions, r1.activeSideMissionId, {
    type: 'activity',
    activityId: 'cricket',
    won: true,
  });
  assert.equal(r2.completedSideMission?.id, 'sm3_gully_cricket');
  assert.equal(r2.grantFirstTimeReward, false);

  // Activate & complete regional Vrindavan Flower Seva side mission
  const vAct = activateSideMission(r2.sideMissions, 'sm16_vrindavan_flowers');
  assert.equal(vAct.activated?.id, 'sm16_vrindavan_flowers');
  const v1 = advanceSideMissionOnEvent(vAct.sideMissions, vAct.activeSideMissionId, {
    type: 'npc',
    npcId: 'phoolwali_radhika',
  });
  const v2 = advanceSideMissionOnEvent(v1.sideMissions, v1.activeSideMissionId, {
    type: 'npc',
    npcId: 'goswami_vrindavan',
  });
  const v3 = advanceSideMissionOnEvent(v2.sideMissions, v2.activeSideMissionId, {
    type: 'location',
    x: -95,
    z: -260,
  });
  assert.equal(v3.completedSideMission?.id, 'sm16_vrindavan_flowers');
  assert.equal(v3.grantFirstTimeReward, true);
});

test('checkpoint races and photo landmarks evaluate distance & completion accurately', () => {
  let race = startCheckpointRace('time_trial');
  assert.equal(race.active, true);
  const cpCount = race.checkpoints.length;
  for (let i = 0; i < cpCount; i++) {
    const cp = race.checkpoints[i];
    const res = stepCheckpointRace(race, 2.5, cp.x, cp.z);
    assert.equal(res.checkpointReached, true);
    race = res.nextState;
    if (i === cpCount - 1) {
      assert.equal(res.finished, true);
      assert.equal(res.won, true);
    }
  }

  const nearMandir = checkPhotoTarget(2, -25, []);
  assert.equal(nearMandir.inRange, true);
  assert.equal(nearMandir.nearest?.id, 'photo_mandir');
});

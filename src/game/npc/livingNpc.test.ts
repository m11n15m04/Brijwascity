import test from 'node:test';
import assert from 'node:assert/strict';
import { NPCS } from '../../config/worldData';
import { createInitialMissionStates } from '../missions/missionLogic';
import { migrateSavePayload, SAVE_VERSION } from '../../services/saveService';
import {
  buildChoiceResponseLines,
  buildNpcDialogueChoices,
  inferDialogueLineAnimation,
} from './npcConversationSystem';
import {
  getNpcMemoryCallbackText,
  migrateNpcMemoryMap,
  recordNpcServiceTransaction,
  recordNpcTopicMemory,
  recordNpcVisitMemory,
} from './npcMemory';
import { steerNpcToward } from './npcNavigation';
import {
  createInitialNpcRuntime,
  evaluatePlayerProximityReaction,
  inferNpcWorkRole,
  resolveScheduledNpcActivity,
  resolveTimeOfDayPeriod,
} from './npcStateMachine';
import {
  applyGarageRepairService,
  CHACHA_TEA_STEPS,
  GUPTA_KIRANA_STEPS,
  inspectVehicleCondition,
  RAJU_MECHANIC_STEPS,
  stepWorkRoutine,
} from './npcWorkActivities';

test('daily schedule reflects morning, afternoon, evening, and night periods accurately', () => {
  assert.equal(resolveTimeOfDayPeriod(6.5), 'early_morning');
  assert.equal(resolveTimeOfDayPeriod(9.5), 'morning');
  assert.equal(resolveTimeOfDayPeriod(14.0), 'afternoon');
  assert.equal(resolveTimeOfDayPeriod(19.0), 'evening');
  assert.equal(resolveTimeOfDayPeriod(23.5), 'night');

  const walker = NPCS.find((n) => n.id === 'walker_1')!;
  const nightAct = resolveScheduledNpcActivity(walker, 'citizen', 23.5, 1);
  assert.equal(nightAct.activity, 'returning_home');

  const pandit = NPCS.find((n) => n.id === 'pandit_ramesh')!;
  const eveningPrayer = resolveScheduledNpcActivity(pandit, 'priest', 18.5, 0);
  assert.equal(eveningPrayer.gesture, 'namaste');
});

test('Chacha Ram 12-step chai sequence covers pour/serve steps and honors mustFinishBeforeInterrupt', () => {
  assert.equal(CHACHA_TEA_STEPS.length, 12);
  let idx = 0;
  let elapsed = 0;
  const seenIds = new Set<string>();

  for (let tick = 0; tick < 200; tick++) {
    const res = stepWorkRoutine(CHACHA_TEA_STEPS, idx, elapsed, 0.3);
    idx = res.stepIndex;
    elapsed = res.elapsed;
    seenIds.add(res.currentStep.id);
  }
  assert.equal(seenIds.size, 12);

  const pourStep = CHACHA_TEA_STEPS.find((s) => s.id === 'pour_tea')!;
  assert.equal(pourStep.mustFinishBeforeInterrupt, true);

  // While pouring tea, horn proximity should not abruptly break pour animation
  const reactionBlocked = evaluatePlayerProximityReaction({
    npcId: 'chacha_ram',
    role: 'chaiwala',
    npcX: -6.8,
    npcZ: 14,
    playerX: -6.8,
    playerZ: 18,
    playerSpeed: 0,
    hornActive: true,
    recentCrashNearby: false,
    reputationXp: 0,
    isTalkingToMe: false,
    isVoiceActive: false,
    mustFinishWorkStep: true,
    reactionCooldown: 0,
    greetedRecently: false,
  });
  assert.equal(reactionBlocked, null);
});

test('Lala Gupta and Mechanic Raju work steps include scale weighing, bag packing, crouching & wrenching', () => {
  assert.ok(GUPTA_KIRANA_STEPS.some((s) => s.id === 'weigh_rice_dal' && s.prop === 'scale'));
  assert.ok(GUPTA_KIRANA_STEPS.some((s) => s.id === 'pack_shopping_bag' && s.prop === 'grocery_bag'));
  assert.ok(RAJU_MECHANIC_STEPS.some((s) => s.id === 'crouch_examine_tyres' && (s.crouchAmount ?? 0) > 0.5));
  assert.ok(RAJU_MECHANIC_STEPS.some((s) => s.id === 'use_spanner' && s.prop === 'spanner'));
  assert.ok(RAJU_MECHANIC_STEPS.some((s) => s.id === 'pump_tyres' && s.prop === 'air_pump'));
});

test('player proximity reactions handle horn startle, sprint dodge, crash shock, and high-reputation namaste', () => {
  const hornReact = evaluatePlayerProximityReaction({
    npcId: 'walker_1',
    role: 'citizen',
    npcX: 0,
    npcZ: 0,
    playerX: 4,
    playerZ: 0,
    playerSpeed: 6,
    hornActive: true,
    recentCrashNearby: false,
    reputationXp: 0,
    isTalkingToMe: false,
    isVoiceActive: false,
    reactionCooldown: 0,
    greetedRecently: false,
  });
  assert.equal(hornReact?.overrideState, 'scared');
  assert.equal(hornReact?.reason, 'horn');
  assert.ok(hornReact!.evadeX < 0);

  const sprintReact = evaluatePlayerProximityReaction({
    npcId: 'walker_1',
    role: 'citizen',
    npcX: 0,
    npcZ: 0,
    playerX: 0,
    playerZ: 2.5,
    playerSpeed: 7.2,
    hornActive: false,
    recentCrashNearby: false,
    reputationXp: 0,
    isTalkingToMe: false,
    isVoiceActive: false,
    reactionCooldown: 0,
    greetedRecently: false,
  });
  assert.equal(sprintReact?.reason, 'sprint_dodge');

  const crashReact = evaluatePlayerProximityReaction({
    npcId: 'walker_1',
    role: 'citizen',
    npcX: 0,
    npcZ: 0,
    playerX: 3,
    playerZ: 0,
    playerSpeed: 0,
    hornActive: false,
    recentCrashNearby: true,
    reputationXp: 0,
    isTalkingToMe: false,
    isVoiceActive: false,
    reactionCooldown: 0,
    greetedRecently: false,
  });
  assert.equal(crashReact?.expression, 'surprised');

  const respectGreet = evaluatePlayerProximityReaction({
    npcId: 'walker_1',
    role: 'citizen',
    npcX: 0,
    npcZ: 0,
    playerX: 2.2,
    playerZ: 0,
    playerSpeed: 1.5,
    hornActive: false,
    recentCrashNearby: false,
    reputationXp: 300,
    isTalkingToMe: false,
    isVoiceActive: false,
    reactionCooldown: 0,
    greetedRecently: false,
  });
  assert.equal(respectGreet?.gesture, 'namaste');
  assert.equal(respectGreet?.reason, 'respect_greet');
});

test('interactive dialogue choices and persistent NPC memory generate natural context responses', () => {
  const chacha = NPCS.find((n) => n.id === 'chacha_ram')!;
  const raju = NPCS.find((n) => n.id === 'mechanic_raju')!;
  let mem = recordNpcVisitMemory({}, 'chacha_ram', 1, 9.5);
  mem = recordNpcTopicMemory(mem, 'chacha_ram', 'work');
  mem = recordNpcServiceTransaction(mem, 'chacha_ram', 'chai', 'Kulhad Masala Chai');
  mem = recordNpcVisitMemory(mem, 'mechanic_raju', 1, 10.0);
  mem = recordNpcServiceTransaction(mem, 'mechanic_raju', 'repair', 'Engine & Carburetor Fix');

  const rajuCallback = getNpcMemoryCallbackText(mem.mechanic_raju, 1, 12.0, 'hinglish');
  assert.ok(rajuCallback && rajuCallback.includes('makkhan'));

  const chachaChoices = buildNpcDialogueChoices({
    npc: chacha,
    missions: createInitialMissionStates(),
    memory: mem.chacha_ram,
  });
  assert.ok(chachaChoices.some((c) => c.actionType === 'chai_counter'));
  assert.ok(chachaChoices.some((c) => c.category === 'work'));

  const workChoice = chachaChoices.find((c) => c.category === 'work')!;
  const lines = buildChoiceResponseLines({
    npc: chacha,
    choice: workChoice,
    missions: createInitialMissionStates(),
    memory: mem.chacha_ram,
    reputationXp: 250,
    worldTimeHours: 10.0,
    dayNumber: 1,
    currentWorkStep: CHACHA_TEA_STEPS[4],
    activeVehicleId: 'rajdoot_350',
    vehicleHealth: { rajdoot_350: 72 },
    vehicleEnergy: { rajdoot_350: 68 },
  });
  assert.equal(lines.length, 1);
  assert.match(lines[0].hindiText, /[\u0900-\u097F]/);

  const anim = inferDialogueLineAnimation(lines[0], raju);
  assert.ok(anim.gesture);
  assert.ok(anim.expression);
});

test('Mechanic Raju inspection and garage repair genuinely update vehicle condition and wallet', () => {
  const reportBefore = inspectVehicleCondition({
    vehicleId: 'rajdoot_350',
    vehicleHealth: { rajdoot_350: 48 },
    vehicleEnergy: { rajdoot_350: 52 },
  });
  assert.equal(reportBefore.needsService, true);
  assert.match(reportBefore.diagnosisEn, /knocking/i);

  const failPoor = applyGarageRepairService({
    vehicleId: 'rajdoot_350',
    serviceId: 'full_overhaul',
    wallet: 50,
    vehicleHealth: { rajdoot_350: 48 },
    vehicleEnergy: { rajdoot_350: 52 },
  });
  assert.equal(failPoor.ok, false);

  const repaired = applyGarageRepairService({
    vehicleId: 'rajdoot_350',
    serviceId: 'engine_tune',
    wallet: 500,
    vehicleHealth: { rajdoot_350: 48 },
    vehicleEnergy: { rajdoot_350: 52 },
  });
  assert.equal(repaired.ok, true);
  assert.equal(repaired.newWallet, 380);
  assert.equal(repaired.newHealth.rajdoot_350, 93);
  assert.equal(repaired.newEnergy.rajdoot_350, 77);
});

test('pedestrian navigation steers around building obstacles and vehicles cleanly', () => {
  const obs = [{ id: 'wall', x: 5, z: 0, halfW: 2, halfD: 3 }];
  const res = steerNpcToward({
    x: 2.2,
    z: 0,
    targetX: 10,
    targetZ: 0,
    speed: 1.5,
    dt: 0.4,
    npcId: 'walker_1',
    worldHalfSize: 500,
    context: {
      obstacles: obs,
      vehicles: [{ id: 'bike', x: 3.5, z: 0.5 }],
      otherNpcs: [{ id: 'other', x: 2.0, z: -0.3 }],
    },
  });
  assert.equal(res.avoidedObstacle, true);
  // Ensure resolved position does not sit inside the wall AABB
  assert.ok(Math.abs(res.x - 5) >= 2.0 || Math.abs(res.z) >= 3.0);
});

test('save migration upgrades v3 saves to v4 without erasing existing player progress', () => {
  const v3Raw = {
    version: 3,
    savedAt: '2026-01-01T00:00:00.000Z',
    wallet: 3250,
    reputationXp: 420,
    discoveredRegions: ['mathura', 'vrindavan'] as Array<'mathura' | 'vrindavan'>,
    ownedVehicles: ['rajdoot_350', 'e_rickshaw'],
  };
  const migrated = migrateSavePayload(v3Raw);
  assert.equal(migrated.version, SAVE_VERSION);
  assert.equal(migrated.wallet, 3250);
  assert.equal(migrated.reputationXp, 420);
  assert.deepEqual(migrated.discoveredRegions, ['mathura', 'vrindavan']);
  assert.deepEqual(migrated.ownedVehicles, ['rajdoot_350', 'e_rickshaw']);
  assert.deepEqual(migrated.npcMemory, {});
  assert.deepEqual(migrated.kiranaInventory, {});

  const migratedMem = migrateNpcMemoryMap({
    chacha_ram: { npcId: 'chacha_ram', met: true, conversations: 3, boughtChaiCount: 2 },
  });
  assert.equal(migratedMem.chacha_ram.boughtChaiCount, 2);
});

test('all NPCs initialize cleanly in state machine runtime without missing roles', () => {
  for (const npc of NPCS) {
    const role = inferNpcWorkRole(npc);
    const rt = createInitialNpcRuntime(npc);
    assert.ok(role);
    assert.ok(rt.state);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { NPCS } from './worldData';
import {
  NPC_DIALOGUE_CATALOG,
  NPC_VOICE_PROFILES,
  resolveDialogueText,
  selectNpcDialogueSequence,
} from './dialogueData';
import { createInitialMissionStates, advanceMissionOnEvent } from '../game/missions/missionLogic';

test('every NPC in worldData has a unique voice profile and trilingual Devanagari dialogue catalog', () => {
  const seenSignatures = new Set<string>();

  for (const npc of NPCS) {
    const profile = NPC_VOICE_PROFILES[npc.id];
    assert.ok(profile, `Missing voice profile for ${npc.id}`);
    assert.equal(profile.npcId, npc.id);
    assert.equal(profile.gender, npc.isFemale ? 'female' : 'male');

    const sig = `${profile.gender}:${profile.ageTone}:${profile.basePitch}:${profile.baseRate}`;
    assert.equal(
      seenSignatures.has(sig),
      false,
      `Expected unique voice prosody signature for ${npc.id} (${sig})`,
    );
    seenSignatures.add(sig);

    const lines = NPC_DIALOGUE_CATALOG[npc.id];
    assert.ok(Array.isArray(lines) && lines.length >= 4, `Expected >=4 lines for ${npc.id}`);
    for (const line of lines) {
      assert.match(line.hindiText, /[\u0900-\u097F]/, `Expected Devanagari Hindi text on ${npc.id}.${line.dialogueId}`);
      assert.ok(line.englishText.length > 5);
      assert.ok((line.hinglishText ?? '').length > 5);
      assert.match(line.voiceAssetPath, new RegExp(`^/audio/voices/${npc.id}/.+\\.mp3$`));
    }
  }
});

test('resolveDialogueText switches cleanly between Hindi (Devanagari), English, and Hinglish', () => {
  const line = NPC_DIALOGUE_CATALOG.chacha_ram[0];
  assert.match(resolveDialogueText(line, 'hi'), /[\u0900-\u097F]/);
  assert.equal(resolveDialogueText(line, 'en'), line.englishText);
  assert.equal(resolveDialogueText(line, 'hinglish'), line.hinglishText);
});

test('selectNpcDialogueSequence prioritizes mission instructions, completions, shop cues, and repeat variations', () => {
  let missions = createInitialMissionStates();
  // Walk 12m so m1_homecoming activates Chacha Ram step
  missions = advanceMissionOnEvent(missions, { type: 'move', distanceDelta: 13, isRiding: false }).missions;

  const chachaFirst = selectNpcDialogueSequence({
    npcId: 'chacha_ram',
    missions,
    visitCount: 0,
  });
  assert.ok(chachaFirst.some((l) => l.category === 'mission_instruction'));

  const chachaCompleted = selectNpcDialogueSequence({
    npcId: 'chacha_ram',
    missions,
    visitCount: 0,
    missionJustCompleted: true,
  });
  assert.ok(chachaCompleted.some((l) => l.category === 'mission_completion'));

  const guptaShop = selectNpcDialogueSequence({
    npcId: 'lala_gupta',
    missions,
    visitCount: 1,
    isShopkeeper: true,
  });
  assert.ok(guptaShop.some((l) => l.category === 'repeat'));
  assert.ok(guptaShop.some((l) => l.category === 'shop'));
});

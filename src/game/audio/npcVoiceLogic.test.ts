import test from 'node:test';
import assert from 'node:assert/strict';
import { NPC_VOICE_PROFILES } from '../../config/dialogueData';
import {
  computeEmotionProsody,
  computeWordSpans,
  pickBestSpeechVoice,
  type SpeechVoiceLike,
} from './npcVoiceLogic';

test('pickBestSpeechVoice selects native Hindi voice when available and respects speaker gender', () => {
  const voices: SpeechVoiceLike[] = [
    { name: 'Google US English', lang: 'en-US' },
    { name: 'Microsoft Madhur - Hindi (India)', lang: 'hi-IN' },
    { name: 'Microsoft Swara - Hindi (India)', lang: 'hi-IN' },
    { name: 'Rishi', lang: 'en-IN' },
  ];

  const chacha = pickBestSpeechVoice(voices, 'hi', NPC_VOICE_PROFILES.chacha_ram);
  assert.equal(chacha.hasHindiVoice, true);
  assert.equal(chacha.needsPhoneticFallback, false);
  assert.equal(chacha.voice?.name, 'Microsoft Madhur - Hindi (India)');

  const meera = pickBestSpeechVoice(voices, 'hi', NPC_VOICE_PROFILES.meera_didi);
  assert.equal(meera.hasHindiVoice, true);
  assert.equal(meera.needsPhoneticFallback, false);
  assert.equal(meera.voice?.name, 'Microsoft Swara - Hindi (India)');
});

test('pickBestSpeechVoice falls back to Indian English phonetic speech when OS lacks Hindi TTS', () => {
  const voices: SpeechVoiceLike[] = [
    { name: 'Google UK English Male', lang: 'en-GB' },
    { name: 'Google हिन्दी? No', lang: 'en-US' },
    { name: 'Rishi', lang: 'en-IN' },
  ];

  const res = pickBestSpeechVoice(voices, 'hi', NPC_VOICE_PROFILES.pandit_ramesh);
  assert.equal(res.hasHindiVoice, false);
  assert.equal(res.needsPhoneticFallback, true);
  assert.equal(res.voice?.lang, 'en-IN');

  const enRes = pickBestSpeechVoice(voices, 'en', NPC_VOICE_PROFILES.pandit_ramesh);
  assert.equal(enRes.needsPhoneticFallback, false);
  assert.equal(enRes.voice?.lang, 'en-IN');
});

test('computeEmotionProsody differentiates emotions while clamping pitch and rate safely', () => {
  const priest = NPC_VOICE_PROFILES.pandit_ramesh;
  const calm = computeEmotionProsody(priest, 'calm', 0.86);
  const celeb = computeEmotionProsody(priest, 'celebratory', 1.0);
  const energetic = computeEmotionProsody(NPC_VOICE_PROFILES.ananya_bazaar, 'energetic', 1.15);

  assert.ok(celeb.pitch > calm.pitch);
  assert.ok(celeb.rate > calm.rate);
  assert.ok(energetic.pitch <= 1.65 && energetic.pitch >= 0.55);
  assert.ok(energetic.rate <= 1.38 && energetic.rate >= 0.72);
});

test('computeWordSpans produces contiguous millisecond spans for Devanagari and English text', () => {
  const spans = computeWordSpans('अरे बेटा! स्वागत है।', 2400);
  assert.equal(spans.length, 4);
  assert.equal(spans[0].startMs, 0);
  assert.equal(spans[spans.length - 1].endMs, 2400);
  for (let i = 1; i < spans.length; i++) {
    assert.equal(spans[i].startMs, spans[i - 1].endMs);
    assert.ok(spans[i].endMs > spans[i].startMs);
  }
});

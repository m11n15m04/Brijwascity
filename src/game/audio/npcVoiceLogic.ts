import type { NpcVoiceProfile, VoiceEmotion } from '../../config/dialogueData';
import type { VoiceLanguage } from '../../config/gameConfig';

export interface SpeechVoiceLike {
  name: string;
  lang: string;
  default?: boolean;
}

export interface WordTimingSpan {
  word: string;
  index: number;
  startMs: number;
  endMs: number;
}

const FEMALE_NAME_HINTS = /female|woman|lekha|swara|heera|neerja|veena|raveena|priya|aditi|samantha|victoria|karen|serena|aria|jenny|zira/i;
const MALE_NAME_HINTS = /male|man|hemant|madhur|prabhat|rishi|ravi|daniel|alex|david|mark|george|ryan/i;

export function pickBestSpeechVoice<T extends SpeechVoiceLike>(
  voices: readonly T[],
  language: VoiceLanguage,
  profile: NpcVoiceProfile,
): {
  voice: T | null;
  speechLang: string;
  hasHindiVoice: boolean;
  needsPhoneticFallback: boolean;
} {
  const hindiVoices = voices.filter((v) => /^hi([-_]|$)/i.test(v.lang));
  const hasHindiVoice = hindiVoices.length > 0;

  if (language === 'hi' && hasHindiVoice) {
    const picked = scoreVoices(hindiVoices, profile);
    return {
      voice: picked,
      speechLang: picked?.lang || 'hi-IN',
      hasHindiVoice: true,
      needsPhoneticFallback: false,
    };
  }

  // Indian English preferred for English, Hinglish, or Hindi fallback when no hi-IN voice is installed
  const indianEnglish = voices.filter((v) => /^en[-_]IN/i.test(v.lang));
  const otherEnglish = voices.filter((v) => /^en([-_]|$)/i.test(v.lang));
  const pool = indianEnglish.length > 0 ? indianEnglish : otherEnglish;
  const picked = pool.length > 0 ? scoreVoices(pool, profile) : (voices[0] ?? null);

  return {
    voice: picked,
    speechLang: picked?.lang || 'en-IN',
    hasHindiVoice,
    needsPhoneticFallback: language === 'hi' && !hasHindiVoice,
  };
}

function scoreVoices<T extends SpeechVoiceLike>(pool: readonly T[], profile: NpcVoiceProfile): T | null {
  if (pool.length === 0) return null;
  let best = pool[0];
  let bestScore = -1;

  for (const v of pool) {
    let score = 0;
    if (/natural|neural|google|microsoft|apple|online/i.test(v.name)) score += 3;
    if (/IN$/i.test(v.lang)) score += 2;
    if (profile.gender === 'female' && FEMALE_NAME_HINTS.test(v.name)) score += 5;
    if (profile.gender === 'male' && MALE_NAME_HINTS.test(v.name)) score += 5;
    if (profile.gender === 'female' && MALE_NAME_HINTS.test(v.name)) score -= 2;
    if (profile.gender === 'male' && FEMALE_NAME_HINTS.test(v.name)) score -= 2;
    if (v.default) score += 0.5;
    if (score > bestScore) {
      bestScore = score;
      best = v;
    }
  }
  return best;
}

export function computeEmotionProsody(
  profile: NpcVoiceProfile,
  emotion: VoiceEmotion,
  lineSpeed: number,
): { pitch: number; rate: number } {
  let pitchOffset = 0;
  let rateMult = 1;

  switch (emotion) {
    case 'warm':
      pitchOffset = 0.02;
      rateMult = 0.96;
      break;
    case 'calm':
      pitchOffset = -0.04;
      rateMult = 0.91;
      break;
    case 'energetic':
      pitchOffset = 0.07;
      rateMult = 1.07;
      break;
    case 'celebratory':
      pitchOffset = 0.1;
      rateMult = 1.04;
      break;
    case 'concerned':
      pitchOffset = -0.03;
      rateMult = 0.97;
      break;
    case 'friendly':
    default:
      pitchOffset = 0.03;
      rateMult = 1.0;
      break;
  }

  const pitch = Math.min(1.65, Math.max(0.55, profile.basePitch + pitchOffset));
  const rate = Math.min(1.38, Math.max(0.72, profile.baseRate * lineSpeed * rateMult));
  return {
    pitch: Number(pitch.toFixed(2)),
    rate: Number(rate.toFixed(2)),
  };
}

export function computeWordSpans(text: string, totalDurationMs: number): WordTimingSpan[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const safeTotal = Math.max(600, totalDurationMs);

  const weights = words.map((w) => {
    const pauseBonus = /[।.,!?—;:]$/.test(w) ? 3.5 : 0;
    return Math.max(2, w.length * 0.8 + pauseBonus);
  });
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  const spans: WordTimingSpan[] = [];
  let cursorMs = 0;
  for (let i = 0; i < words.length; i++) {
    const slice = (weights[i] / totalWeight) * safeTotal;
    const endMs = i === words.length - 1 ? safeTotal : cursorMs + slice;
    spans.push({
      word: words[i],
      index: i,
      startMs: Math.round(cursorMs),
      endMs: Math.round(endMs),
    });
    cursorMs = endMs;
  }
  return spans;
}

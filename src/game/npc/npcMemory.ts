import type { VoiceLanguage } from '../../config/gameConfig';
import type { NpcMemoryEntry, NpcMemoryMap } from './npcTypes';

export function createEmptyNpcMemoryEntry(npcId: string): NpcMemoryEntry {
  return {
    npcId,
    met: false,
    conversations: 0,
    lastMetDay: 0,
    lastMetHour: 9,
    topicsAsked: [],
    missionsDiscussed: [],
    boughtChaiCount: 0,
    boughtGroceriesCount: 0,
    repairedBikeCount: 0,
    relationshipScore: 0,
  };
}

export function getNpcMemoryEntry(memory: NpcMemoryMap, npcId: string): NpcMemoryEntry {
  return memory[npcId] ?? createEmptyNpcMemoryEntry(npcId);
}

export function recordNpcVisitMemory(
  memory: NpcMemoryMap,
  npcId: string,
  dayNumber: number,
  worldTimeHours: number,
): NpcMemoryMap {
  const prev = getNpcMemoryEntry(memory, npcId);
  const next: NpcMemoryEntry = {
    ...prev,
    met: true,
    conversations: prev.conversations + 1,
    lastMetDay: dayNumber,
    lastMetHour: Number(worldTimeHours.toFixed(2)),
    relationshipScore: Math.min(100, prev.relationshipScore + 5),
  };
  return { ...memory, [npcId]: next };
}

export function recordNpcTopicMemory(
  memory: NpcMemoryMap,
  npcId: string,
  topic: string,
): NpcMemoryMap {
  const prev = getNpcMemoryEntry(memory, npcId);
  if (prev.topicsAsked.includes(topic)) return memory;
  return {
    ...memory,
    [npcId]: {
      ...prev,
      topicsAsked: [...prev.topicsAsked.slice(-11), topic],
      relationshipScore: Math.min(100, prev.relationshipScore + 3),
    },
  };
}

export function recordNpcMissionDiscussed(
  memory: NpcMemoryMap,
  npcId: string,
  missionId: string,
): NpcMemoryMap {
  const prev = getNpcMemoryEntry(memory, npcId);
  if (prev.missionsDiscussed.includes(missionId)) return memory;
  return {
    ...memory,
    [npcId]: {
      ...prev,
      missionsDiscussed: [...prev.missionsDiscussed, missionId],
      relationshipScore: Math.min(100, prev.relationshipScore + 6),
    },
  };
}

export function recordNpcServiceTransaction(
  memory: NpcMemoryMap,
  npcId: string,
  kind: 'chai' | 'groceries' | 'repair',
  itemLabel: string,
): NpcMemoryMap {
  const prev = getNpcMemoryEntry(memory, npcId);
  return {
    ...memory,
    [npcId]: {
      ...prev,
      met: true,
      boughtChaiCount: prev.boughtChaiCount + (kind === 'chai' ? 1 : 0),
      boughtGroceriesCount: prev.boughtGroceriesCount + (kind === 'groceries' ? 1 : 0),
      repairedBikeCount: prev.repairedBikeCount + (kind === 'repair' ? 1 : 0),
      lastPurchaseLabel: itemLabel,
      relationshipScore: Math.min(100, prev.relationshipScore + 10),
    },
  };
}

export function migrateNpcMemoryMap(raw: unknown): NpcMemoryMap {
  if (!raw || typeof raw !== 'object') return {};
  const out: NpcMemoryMap = {};
  for (const [npcId, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as Partial<NpcMemoryEntry>;
    out[npcId] = {
      npcId,
      met: Boolean(e.met),
      conversations: typeof e.conversations === 'number' ? e.conversations : 0,
      lastMetDay: typeof e.lastMetDay === 'number' ? e.lastMetDay : 0,
      lastMetHour: typeof e.lastMetHour === 'number' ? e.lastMetHour : 9,
      topicsAsked: Array.isArray(e.topicsAsked) ? e.topicsAsked.filter((x): x is string => typeof x === 'string') : [],
      missionsDiscussed: Array.isArray(e.missionsDiscussed)
        ? e.missionsDiscussed.filter((x): x is string => typeof x === 'string')
        : [],
      boughtChaiCount: typeof e.boughtChaiCount === 'number' ? e.boughtChaiCount : 0,
      boughtGroceriesCount: typeof e.boughtGroceriesCount === 'number' ? e.boughtGroceriesCount : 0,
      repairedBikeCount: typeof e.repairedBikeCount === 'number' ? e.repairedBikeCount : 0,
      lastPurchaseLabel: typeof e.lastPurchaseLabel === 'string' ? e.lastPurchaseLabel : undefined,
      relationshipScore: typeof e.relationshipScore === 'number' ? e.relationshipScore : 0,
    };
  }
  return out;
}

export function getNpcMemoryCallbackText(
  entry: NpcMemoryEntry,
  currentDay: number,
  currentHour: number,
  language: VoiceLanguage,
): string | null {
  if (!entry.met || entry.conversations === 0) return null;

  const dayDiff = Math.max(0, currentDay - entry.lastMetDay);
  const longAbsence = dayDiff >= 1 || (dayDiff === 0 && currentHour - entry.lastMetHour >= 6);

  if (entry.npcId === 'mechanic_raju' && entry.repairedBikeCount > 0) {
    if (language === 'hi') {
      return 'अरे उस्ताद! पिछली सर्विस के बाद गाड़ी एकदम मक्खन चल रही है ना?';
    }
    if (language === 'hinglish') {
      return 'Arre ustad! Pichhli service ke baad wali bike ab ekdum makkhan chal rahi hai na?';
    }
    return 'Hey champ! Since our last repair service, that motorcycle is running butter-smooth, right?';
  }

  if (entry.npcId === 'chacha_ram' && entry.boughtChaiCount > 0) {
    if (language === 'hi') {
      return `फिर से स्वागत है बेटा! तुम्हारी पिछली ${entry.lastPurchaseLabel ?? 'कुल्हड़ चाय'} याद है—आज भी गरमा-गरम बना दूँ?`;
    }
    if (language === 'hinglish') {
      return `Phir se swagat hai beta! Pichhli baar wali ${entry.lastPurchaseLabel ?? 'kulhad chai'} pasand aayi na—aaj bhi bana doon?`;
    }
    return `Welcome back, son! Remember that ${entry.lastPurchaseLabel ?? 'kulhad chai'} last time—shall I brew another hot cup?`;
  }

  if (entry.npcId === 'lala_gupta' && entry.boughtGroceriesCount > 0) {
    if (language === 'hi') {
      return `आइए आइए! पिछली बार ${entry.lastPurchaseLabel ?? 'राशन'} लिया था, आज घर के लिए और क्या तौल दूँ?`;
    }
    if (language === 'hinglish') {
      return `Aaiye aaiye! Pichhli baar ${entry.lastPurchaseLabel ?? 'rashan'} le gaye the, aaj ghar ke liye kya tol doon?`;
    }
    return `Welcome back! Last time you picked up ${entry.lastPurchaseLabel ?? 'groceries'}—what can I weigh for you today?`;
  }

  if (longAbsence) {
    if (language === 'hi') {
      return 'अरे बड़े दिनों बाद नज़र आए! शहर में सब कुशल-मंगल है ना?';
    }
    if (language === 'hinglish') {
      return 'Arre kaafi der baad nazar aaye! Shahar mein sab theek-thaak chal raha hai na?';
    }
    return 'Good to see you after a while! How have things been around Brajpur?';
  }

  return null;
}

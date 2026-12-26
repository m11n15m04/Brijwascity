import {
  NPC_DIALOGUE_CATALOG,
  type DialogueLineRecord,
  type VoiceEmotion,
} from '../../config/dialogueData';
import type { NpcDefinition } from '../../config/worldData';
import { MAIN_STORY_MISSIONS, type MissionRuntimeState } from '../missions/mainStoryMissions';
import { getNpcMemoryCallbackText } from './npcMemory';
import { resolveTimeOfDayPeriod } from './npcStateMachine';
import type {
  DialogueChoice,
  NpcExpressionType,
  NpcGestureType,
  NpcLookTarget,
  NpcMemoryEntry,
  NpcWorkStepSpec,
} from './npcTypes';
import { inspectVehicleCondition } from './npcWorkActivities';

export function inferDialogueLineAnimation(
  line: DialogueLineRecord,
  npc: NpcDefinition,
): { gesture: NpcGestureType; expression: NpcExpressionType; lookTarget: NpcLookTarget } {
  if (line.gesture && line.expression && line.lookTarget) {
    return { gesture: line.gesture, expression: line.expression, lookTarget: line.lookTarget };
  }
  const gesture: NpcGestureType =
    line.gesture ??
    (line.category === 'greeting'
      ? npc.hasTurban || npc.id.includes('pandit') || npc.id.includes('gupta')
        ? 'namaste'
        : 'wave'
      : line.category === 'mission_completion'
        ? 'thumbs_up'
        : line.category === 'shop'
          ? 'open_palm'
          : line.category === 'mission_instruction'
            ? 'point'
            : 'talk_cycle');

  const emotionToExpression: Record<VoiceEmotion, NpcExpressionType> = {
    warm: 'happy',
    friendly: 'happy',
    celebratory: 'laughing',
    energetic: 'happy',
    calm: 'neutral',
    concerned: npc.isVillain ? 'angry' : 'worried',
  };

  return {
    gesture,
    expression: line.expression ?? emotionToExpression[line.emotion] ?? 'neutral',
    lookTarget: line.lookTarget ?? (line.category === 'shop' ? 'work' : 'player'),
  };
}

export function buildNpcDialogueChoices(params: {
  npc: NpcDefinition;
  missions: MissionRuntimeState[];
  memory: NpcMemoryEntry;
}): DialogueChoice[] {
  const { npc, missions } = params;
  const choices: DialogueChoice[] = [];

  if (npc.id === 'chacha_ram') {
    choices.push({
      id: 'choice_chai_counter',
      category: 'service_chai',
      label: 'Order Garma-Garam Chai',
      hindiLabel: 'गरमा-गरम चाय पिएँ',
      hinglishLabel: 'Chai order karo',
      gesture: 'pour_tea',
      expression: 'happy',
      actionType: 'chai_counter',
    });
  } else if (npc.id === 'lala_gupta') {
    choices.push({
      id: 'choice_kirana_counter',
      category: 'service_kirana',
      label: 'Buy Kirana Groceries',
      hindiLabel: 'राशन व सामान खरीदें',
      hinglishLabel: 'Kirana saman lo',
      gesture: 'weigh_scale',
      expression: 'happy',
      actionType: 'kirana_counter',
    });
  } else if (npc.id === 'mechanic_raju') {
    choices.push({
      id: 'choice_garage_counter',
      category: 'service_repair',
      label: 'Inspect & Repair Bike',
      hindiLabel: 'बाइक जाँच व रिपेयर',
      hinglishLabel: 'Bike inspect & repair',
      gesture: 'use_spanner',
      expression: 'happy',
      actionType: 'garage_counter',
    });
  } else if (npc.id === 'showroom_vikram') {
    choices.push({
      id: 'choice_open_showroom',
      category: 'trade',
      label: 'Browse Braj Motors Showroom',
      hindiLabel: 'शोरूम गाड़ियाँ देखें',
      hinglishLabel: 'Showroom dekho',
      gesture: 'open_palm',
      expression: 'happy',
      actionType: 'open_showroom',
    });
  } else if (npc.isShopkeeper) {
    choices.push({
      id: 'choice_open_shop',
      category: 'trade',
      label: 'Browse Bazaar Goods',
      hindiLabel: 'दुकान का सामान देखें',
      hinglishLabel: 'Shop dekho',
      gesture: 'open_palm',
      expression: 'happy',
      actionType: 'open_shop',
    });
  }

  choices.push({
    id: 'choice_greet',
    category: 'greeting',
    label: 'Friendly Greeting',
    hindiLabel: 'हाल-चाल पूछें',
    hinglishLabel: 'Kaise ho?',
    gesture: 'namaste',
    expression: 'happy',
    actionType: 'respond',
  });

  if (!npc.isVillain) {
    choices.push({
      id: 'choice_work',
      category: 'work',
      label: 'Ask About Work',
      hindiLabel: 'काम के बारे में पूछें',
      hinglishLabel: 'Kaam kaisa chal raha hai?',
      gesture: 'open_palm',
      expression: 'happy',
      actionType: 'respond',
    });
  }

  const activeMission = missions.find((m) => m.status === 'active');
  if (activeMission || !npc.isVillain) {
    choices.push({
      id: 'choice_mission',
      category: 'mission',
      label: 'Ask About Mission & Town',
      hindiLabel: 'मिशन और शहर का हाल',
      hinglishLabel: 'Mission aur shahar ka haal',
      gesture: 'point',
      expression: 'neutral',
      actionType: 'respond',
    });
  }

  choices.push({
    id: 'choice_help',
    category: 'help',
    label: 'Ask for Help / Directions',
    hindiLabel: 'मदद या रास्ता पूछें',
    hinglishLabel: 'Madad ya rasta poochho',
    gesture: 'point',
    expression: 'happy',
    actionType: 'respond',
  });

  choices.push({
    id: 'choice_bye',
    category: 'farewell',
    label: 'End Conversation',
    hindiLabel: 'विदा लें (चलो फिर मिलते हैं)',
    hinglishLabel: 'Chalo phir milte hain',
    gesture: 'wave',
    expression: 'happy',
    actionType: 'close',
  });

  return choices;
}

function makeDynamicLine(params: {
  npc: NpcDefinition;
  dialogueId: string;
  hindiText: string;
  englishText: string;
  hinglishText: string;
  emotion: VoiceEmotion;
  gesture: NpcGestureType;
  expression: NpcExpressionType;
  lookTarget: NpcLookTarget;
}): DialogueLineRecord {
  const words = Math.max(4, params.englishText.split(/\s+/).length);
  return {
    npcId: params.npc.id,
    npcName: params.npc.name,
    dialogueId: params.dialogueId,
    category: 'ambient',
    hindiText: params.hindiText,
    englishText: params.englishText,
    hinglishText: params.hinglishText,
    voiceAssetPath: '', // Synthesize/subtitle cleanly without missing file 404 fetches
    emotion: params.emotion,
    speakingSpeed: 1.0,
    subtitleTimingMs: Math.round((words / 2.6) * 1000),
    gesture: params.gesture,
    expression: params.expression,
    lookTarget: params.lookTarget,
  };
}

export function buildChoiceResponseLines(params: {
  npc: NpcDefinition;
  choice: DialogueChoice;
  missions: MissionRuntimeState[];
  memory: NpcMemoryEntry;
  reputationXp: number;
  worldTimeHours: number;
  dayNumber: number;
  currentWorkStep?: NpcWorkStepSpec | null;
  activeVehicleId: string;
  vehicleHealth: Record<string, number>;
  vehicleEnergy: Record<string, number>;
}): DialogueLineRecord[] {
  const {
    npc,
    choice,
    missions,
    memory,
    reputationXp,
    worldTimeHours,
    dayNumber,
    currentWorkStep,
    activeVehicleId,
    vehicleHealth,
    vehicleEnergy,
  } = params;

  const period = resolveTimeOfDayPeriod(worldTimeHours);
  const respected = reputationXp >= 200;

  if (choice.actionType === 'chai_counter' && npc.id === 'chacha_ram') {
    const workRemark = currentWorkStep ? ` (${currentWorkStep.hindiLabel})` : '';
    return [
      makeDynamicLine({
        npc,
        dialogueId: 'chacha_order_prompt',
        hindiText: `बिल्कुल बेटा!${workRemark} केतली उबाल पर है—नीचे से बताओ कौन-सी गरमा-गरम चाय दूँ?`,
        englishText:
          'Sure thing, son! The kettle is simmering hot—pick your cup of masala chai below!',
        hinglishText:
          'Bilkul beta! Kettle ubal rahi hai—neeche se chuno kaunsi garma-garam chai bana doon?',
        emotion: 'warm',
        gesture: 'pour_tea',
        expression: 'happy',
        lookTarget: 'work',
      }),
    ];
  }

  if (choice.actionType === 'kirana_counter' && npc.id === 'lala_gupta') {
    return [
      makeDynamicLine({
        npc,
        dialogueId: 'gupta_kirana_prompt',
        hindiText:
          'हाँ भाई, बिल्कुल! बासमती चावल, अरहर दाल, चाय पत्ती या मथुरा पेड़ा—बोलो क्या तौल दूँ?',
        englishText:
          'Yes brother! Basmati rice, arhar dal, Assam tea or Mathura peda—tell me what to weigh on the scale!',
        hinglishText:
          'Haan bhai! Ek kilo chawal, arhar dal, chai patti ya peda—batao kya tol doon abhi?',
        emotion: 'energetic',
        gesture: 'weigh_scale',
        expression: 'happy',
        lookTarget: 'work',
      }),
    ];
  }

  if (choice.actionType === 'garage_counter' && npc.id === 'mechanic_raju') {
    const report = inspectVehicleCondition({
      vehicleId: activeVehicleId,
      vehicleHealth,
      vehicleEnergy,
    });
    return [
      makeDynamicLine({
        npc,
        dialogueId: 'raju_garage_inspect',
        hindiText: `रुको ज़रा, मैं गाड़ी की आवाज़ और टायर देखता हूँ... ${report.diagnosisHi}`,
        englishText: `Hold on, let me inspect the engine and tyres... ${report.diagnosisEn}`,
        hinglishText: `Ruko, bike check karta hoon... ${report.diagnosisHinglish}`,
        emotion: report.needsService ? 'concerned' : 'energetic',
        gesture: 'use_spanner',
        expression: report.needsService ? 'confused' : 'happy',
        lookTarget: 'vehicle',
      }),
    ];
  }

  if (choice.category === 'greeting') {
    const memCueHi = getNpcMemoryCallbackText(memory, dayNumber, worldTimeHours, 'hi');
    const memCueEn = getNpcMemoryCallbackText(memory, dayNumber, worldTimeHours, 'en');
    const memCueHinglish = getNpcMemoryCallbackText(memory, dayNumber, worldTimeHours, 'hinglish');

    const timeGreetHi =
      period === 'morning' || period === 'early_morning'
        ? 'सुप्रभात'
        : period === 'evening'
          ? 'शुभ संध्या'
          : period === 'night'
            ? 'अरे रात में कैसे आना हुआ'
            : 'नमस्ते';
    const repHi = respected ? ' पूरा शहर आपकी मेहनत और सच्चाई की तारीफ़ कर रहा है!' : '';
    const repEn = respected ? ' Folks all over Brajpur respect how you stand up for the town!' : '';
    const repHinglish = respected ? ' Poora shahar aapki izzat karta hai!' : '';

    return [
      makeDynamicLine({
        npc,
        dialogueId: `${npc.id}_dyn_greet`,
        hindiText:
          memCueHi ??
          `${timeGreetHi}! मैं ${npc.name} हूँ—बोलो कैसे हो?${repHi}`,
        englishText:
          memCueEn ??
          `Namaste! Always good talking with you here in Brajpur.${repEn}`,
        hinglishText:
          memCueHinglish ??
          `Namaste bhai! Badiya sab, batao kaise ho?${repHinglish}`,
        emotion: 'warm',
        gesture: 'namaste',
        expression: 'happy',
        lookTarget: 'player',
      }),
    ];
  }

  if (choice.category === 'work') {
    if (npc.id === 'chacha_ram') {
      return [
        makeDynamicLine({
          npc,
          dialogueId: 'chacha_work',
          hindiText: `अभी ${currentWorkStep?.hindiLabel ?? 'अदरक-इलायची वाली चाय बना रहा हूँ'}! सुबह से शाम तक ग्राहकों की भीड़ लगी रहती है।`,
          englishText: `Right now I'm ${currentWorkStep?.label.toLowerCase() ?? 'brewing ginger-cardamom chai'}. Fresh kulhads keep the whole street smiling!`,
          hinglishText: `Abhi ${currentWorkStep?.label.toLowerCase() ?? 'garam masala chai bana raha hoon'}! Subah se shaam tak tapri chalti rehti hai.`,
          emotion: 'warm',
          gesture: 'stir_tea',
          expression: 'happy',
          lookTarget: 'work',
        }),
      ];
    }
    if (npc.id === 'lala_gupta') {
      return [
        makeDynamicLine({
          npc,
          dialogueId: 'gupta_work',
          hindiText: `अभी ${currentWorkStep?.hindiLabel ?? 'राशन तौल रहा हूँ'}। सुबह मंडी से नया चावल और दाल आया है—सब एक नंबर माल है!`,
          englishText: `I'm busy ${currentWorkStep?.label.toLowerCase() ?? 'checking kirana stock'}. Fresh basmati rice and arhar dal just arrived this morning!`,
          hinglishText: `Abhi ${currentWorkStep?.label.toLowerCase() ?? 'saman tol raha hoon'}. Naya chawal aur dal mandi se aaya hai!`,
          emotion: 'energetic',
          gesture: 'weigh_scale',
          expression: 'happy',
          lookTarget: 'work',
        }),
      ];
    }
    if (npc.id === 'mechanic_raju') {
      return [
        makeDynamicLine({
          npc,
          dialogueId: 'raju_work',
          hindiText: `वर्कशॉप में हर वक़्त काम चलता रहता है—अभी ${currentWorkStep?.hindiLabel ?? 'इंजन की सर्विस कर रहा हूँ'}। कोई आवाज़ आए तो तुरंत बताना!`,
          englishText: `Always wrenching at the bay—currently ${currentWorkStep?.label.toLowerCase() ?? 'tuning an engine'}. Bring your bike by anytime it rattles!`,
          hinglishText: `Garage mein kaam rukta nahi—abhi ${currentWorkStep?.label.toLowerCase() ?? 'engine check kar raha hoon'}. Bike mein awaaz aaye toh seedha yahan le aana!`,
          emotion: 'energetic',
          gesture: 'use_spanner',
          expression: 'happy',
          lookTarget: 'vehicle',
        }),
      ];
    }

    const catalog = NPC_DIALOGUE_CATALOG[npc.id] ?? [];
    const shopOrRepeat = catalog.find((l) => l.category === 'shop' || l.category === 'repeat') ?? catalog[0];
    if (shopOrRepeat) {
      return [{ ...shopOrRepeat, gesture: 'open_palm', expression: 'happy', lookTarget: 'away' }];
    }
  }

  if (choice.category === 'mission') {
    const activeRuntime = missions.find((m) => m.status === 'active');
    const activeDef = activeRuntime
      ? MAIN_STORY_MISSIONS.find((d) => d.id === activeRuntime.id)
      : undefined;
    const step = activeDef?.steps[activeRuntime?.stepIndex ?? 0];
    const catalog = NPC_DIALOGUE_CATALOG[npc.id] ?? [];
    const missionLine = catalog.find((l) => l.category === 'mission_instruction');

    if (step?.targetId === npc.id && missionLine) {
      return [{ ...missionLine, gesture: 'point', expression: 'worried', lookTarget: 'player' }];
    }
    if (activeDef && step) {
      return [
        makeDynamicLine({
          npc,
          dialogueId: `${npc.id}_mission_hint`,
          hindiText: `अभी शहर में "${activeDef.title}" की चर्चा है—अगला काम "${step.label}" पूरा करो। हम सब तुम्हारे साथ हैं!`,
          englishText: `Word around town is about "${activeDef.title}". Focus on "${step.label}" next—you have Brajpur behind you!`,
          hinglishText: `Shahar mein "${activeDef.title}" ki baat chal rahi hai—agla kadam "${step.label}" poora karo!`,
          emotion: 'friendly',
          gesture: 'point',
          expression: 'neutral',
          lookTarget: 'player',
        }),
      ];
    }
  }

  if (choice.category === 'help') {
    const helpMap: Record<string, { hi: string; en: string; hiEn: string }> = {
      chacha_ram: {
        hi: 'यहाँ से सीधा उत्तर जाओ तो श्री कृष्ण मंदिर और गुप्ता किराना मिलेगा, और पूरब में बड़ा बाज़ार व राजू की गैराज है।',
        en: 'Head north from my tapri for Shri Krishna Mandir and Gupta Kirana, or east into Bada Bazaar for Mechanic Raju’s garage!',
        hiEn: 'Yahan se seedha north mein Mandir aur Gupta Kirana hai, aur east mein Bada Bazaar aur Raju garage!',
      },
      lala_gupta: {
        hi: 'शास्त्री नगर दक्षिण में है, और अगर थकान लगे तो चाचा राम की टपरी या हमारी दुकान से नाश्ता ले सकते हो।',
        en: 'Shastri Nagar lies to the south, and if your stamina runs low grab snacks here or chai from Chacha Ram!',
        hiEn: 'Shastri Nagar south mein hai, aur stamina kam ho toh hamari dukaan se rashan ya peda le lena!',
      },
      mechanic_raju: {
        hi: 'बाइक समन करने या नई गाड़ियाँ देखने के लिए G दबाओ, या हाईवे NH-19 के भारत पेट्रोल पंप पर ईंधन भरवाओ।',
        en: 'Press G anytime to summon your ride or check the showroom, and use NH-19’s Bharat Petrol station for free quick top-ups!',
        hiEn: 'G dabao showroom ke liye, ya bike mein koi kharabi ho toh yahin garage mein service karwa lo!',
      },
    };
    const msg = helpMap[npc.id] ?? {
      hi: 'पूरा नक्शा देखने के लिए M दबाओ और मिशन डायरी के लिए J दबाओ। ज़रूरत हो तो यहीं रुककर बात कर सकते हो!',
      en: 'Press M for the full Braj region map or J for your mission journal anytime—stay safe on the roads!',
      hiEn: 'Full map ke liye M dabao aur missions ke liye J—koi dikkat ho toh aas-paas ke logon se poochh lena!',
    };
    return [
      makeDynamicLine({
        npc,
        dialogueId: `${npc.id}_help`,
        hindiText: msg.hi,
        englishText: msg.en,
        hinglishText: msg.hiEn,
        emotion: 'friendly',
        gesture: 'point',
        expression: 'happy',
        lookTarget: 'away',
      }),
    ];
  }

  return [
    makeDynamicLine({
      npc,
      dialogueId: `${npc.id}_fallback`,
      hindiText: npc.dialogue.lines[0] ?? 'सब बढ़िया चल रहा है!',
      englishText: npc.dialogue.lines[0] ?? 'Everything around Brajpur is moving along well!',
      hinglishText: npc.dialogue.lines[0] ?? 'Sab badiya chal raha hai!',
      emotion: 'friendly',
      gesture: 'talk_cycle',
      expression: 'happy',
      lookTarget: 'player',
    }),
  ];
}

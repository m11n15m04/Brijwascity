import type { NpcWorkStepSpec } from './npcTypes';

/**
 * Complete 12-step Tea Stall workflow for Chacha Ram.
 */
export const CHACHA_TEA_STEPS: readonly NpcWorkStepSpec[] = [
  {
    id: 'stand_counter',
    label: 'Ready at Tapri Counter',
    hindiLabel: 'टपरी काउंटर पर तैयार',
    activity: 'idle',
    gesture: 'hand_on_waist',
    expression: 'happy',
    prop: 'none',
    lookTarget: 'away',
    durationSec: 2.0,
  },
  {
    id: 'pickup_kettle',
    label: 'Picking up Tea Kettle',
    hindiLabel: 'केतली उठा रहे हैं',
    activity: 'working',
    gesture: 'open_palm',
    expression: 'neutral',
    prop: 'kettle',
    lookTarget: 'work',
    durationSec: 2.1,
  },
  {
    id: 'pour_milk',
    label: 'Pouring Fresh Milk',
    hindiLabel: 'ताज़ा दूध डाल रहे हैं',
    activity: 'working',
    gesture: 'pour_tea',
    expression: 'happy',
    prop: 'kettle',
    lookTarget: 'work',
    durationSec: 2.5,
    sfxKind: 'tea_simmer',
  },
  {
    id: 'add_tea_leaves_masala',
    label: 'Adding Chai Patti & Masala',
    hindiLabel: 'चाय पत्ती व इलायची डाल रहे हैं',
    activity: 'working',
    gesture: 'open_palm',
    expression: 'happy',
    prop: 'spoon',
    lookTarget: 'work',
    durationSec: 2.2,
  },
  {
    id: 'stir_tea',
    label: 'Stirring Boiling Tea',
    hindiLabel: 'उबलती चाय चला रहे हैं',
    activity: 'working',
    gesture: 'stir_tea',
    expression: 'neutral',
    prop: 'spoon',
    lookTarget: 'work',
    durationSec: 3.1,
    sfxKind: 'tea_simmer',
  },
  {
    id: 'wait_boil',
    label: 'Simmering Masala Chai',
    hindiLabel: 'चाय में उबाल आ रहा है',
    activity: 'thinking',
    gesture: 'arms_crossed',
    expression: 'happy',
    prop: 'none',
    lookTarget: 'work',
    durationSec: 3.0,
    sfxKind: 'tea_simmer',
  },
  {
    id: 'pickup_glasses',
    label: 'Arranging Kulhad Cups',
    hindiLabel: 'कुल्हड़ सजा रहे हैं',
    activity: 'working',
    gesture: 'open_palm',
    expression: 'neutral',
    prop: 'kulhad',
    lookTarget: 'work',
    durationSec: 2.0,
    sfxKind: 'cup_clink',
  },
  {
    id: 'pour_tea',
    label: 'Pouring Piping Hot Chai',
    hindiLabel: 'गरमा-गरम चाय छान रहे हैं',
    activity: 'working',
    gesture: 'pour_tea',
    expression: 'happy',
    prop: 'kettle',
    lookTarget: 'work',
    durationSec: 2.6,
    sfxKind: 'cup_clink',
    mustFinishBeforeInterrupt: true,
  },
  {
    id: 'serve_customer',
    label: 'Serving Kulhad Chai',
    hindiLabel: 'ग्राहक को चाय दे रहे हैं',
    activity: 'greeting',
    gesture: 'open_palm',
    expression: 'happy',
    prop: 'kulhad',
    lookTarget: 'player',
    durationSec: 2.4,
    mustFinishBeforeInterrupt: true,
  },
  {
    id: 'collect_payment',
    label: 'Counting Earnings',
    hindiLabel: 'पैसे सँभाल रहे हैं',
    activity: 'working',
    gesture: 'thumbs_up',
    expression: 'happy',
    prop: 'none',
    lookTarget: 'player',
    durationSec: 1.9,
    sfxKind: 'cash_bell',
  },
  {
    id: 'clean_counter',
    label: 'Wiping Counter & Glasses',
    hindiLabel: 'काउंटर साफ़ कर रहे हैं',
    activity: 'working',
    gesture: 'stir_tea',
    expression: 'neutral',
    prop: 'cloth',
    lookTarget: 'work',
    durationSec: 2.4,
    sfxKind: 'cup_clink',
  },
  {
    id: 'chacha_sip',
    label: 'Tasting a Kulhad Sip',
    hindiLabel: 'चाय की चुस्की ले रहे हैं',
    activity: 'drinking',
    gesture: 'none',
    expression: 'happy',
    prop: 'kulhad',
    lookTarget: 'away',
    durationSec: 2.2,
  },
];

/**
 * Multi-step Kirana Shopkeeper routine for Lala Gupta.
 */
export const GUPTA_KIRANA_STEPS: readonly NpcWorkStepSpec[] = [
  {
    id: 'arrange_shelves',
    label: 'Arranging Kirana Shelves',
    hindiLabel: 'दुकान के शेल्फ़ सजा रहे हैं',
    activity: 'working',
    gesture: 'open_palm',
    expression: 'neutral',
    prop: 'rice_packet',
    lookTarget: 'work',
    durationSec: 2.8,
  },
  {
    id: 'pickup_packets',
    label: 'Checking Stock Packets',
    hindiLabel: 'राशन पैकेट जाँच रहे हैं',
    activity: 'shopping',
    gesture: 'nod',
    expression: 'happy',
    prop: 'rice_packet',
    lookTarget: 'work',
    durationSec: 2.4,
  },
  {
    id: 'weigh_rice_dal',
    label: 'Weighing Rice & Dal on Tarazu',
    hindiLabel: 'तराज़ू पर चावल-दाल तौल रहे हैं',
    activity: 'working',
    gesture: 'weigh_scale',
    expression: 'neutral',
    prop: 'scale',
    lookTarget: 'work',
    durationSec: 3.1,
    sfxKind: 'scale_weigh',
    mustFinishBeforeInterrupt: true,
  },
  {
    id: 'pack_shopping_bag',
    label: 'Packing Grocery Jhola Bag',
    hindiLabel: 'झोले में सामान पैक कर रहे हैं',
    activity: 'working',
    gesture: 'pack_bag',
    expression: 'happy',
    prop: 'grocery_bag',
    lookTarget: 'work',
    durationSec: 2.6,
  },
  {
    id: 'cash_drawer',
    label: 'Opening Cash Drawer (Galla)',
    hindiLabel: 'गल्ला खोलकर हिसाब रख रहे हैं',
    activity: 'working',
    gesture: 'thumbs_up',
    expression: 'happy',
    prop: 'none',
    lookTarget: 'work',
    durationSec: 2.1,
    sfxKind: 'cash_bell',
  },
  {
    id: 'greet_passersby',
    label: 'Welcoming Bazaar Customers',
    hindiLabel: 'ग्राहकों का स्वागत कर रहे हैं',
    activity: 'greeting',
    gesture: 'namaste',
    expression: 'happy',
    prop: 'none',
    lookTarget: 'player',
    durationSec: 2.2,
  },
  {
    id: 'restock_sacks',
    label: 'Stacking Burlap Grain Sacks',
    hindiLabel: 'अनाज की बोरियाँ सँभाल रहे हैं',
    activity: 'working',
    gesture: 'hand_on_waist',
    expression: 'neutral',
    prop: 'rice_packet',
    lookTarget: 'work',
    crouchAmount: 0.28,
    durationSec: 2.6,
  },
  {
    id: 'sweep_clean_shop',
    label: 'Dusting Counter & Scales',
    hindiLabel: 'काउंटर की सफ़ाई कर रहे हैं',
    activity: 'working',
    gesture: 'stir_tea',
    expression: 'neutral',
    prop: 'cloth',
    lookTarget: 'work',
    durationSec: 2.4,
  },
];

/**
 * Detailed Bike Garage routine for Mechanic Raju.
 */
export const RAJU_MECHANIC_STEPS: readonly NpcWorkStepSpec[] = [
  {
    id: 'inspect_bike',
    label: 'Inspecting Motorcycle Frame',
    hindiLabel: 'बाइक की जाँच कर रहे हैं',
    activity: 'thinking',
    gesture: 'hand_on_waist',
    expression: 'neutral',
    prop: 'none',
    lookTarget: 'vehicle',
    durationSec: 2.5,
  },
  {
    id: 'crouch_examine_tyres',
    label: 'Crouching to Check Tyres & Chain',
    hindiLabel: 'झुककर टायर और चेन देख रहे हैं',
    activity: 'working',
    gesture: 'point',
    expression: 'confused',
    prop: 'none',
    lookTarget: 'vehicle',
    crouchAmount: 0.65,
    durationSec: 3.0,
  },
  {
    id: 'use_spanner',
    label: 'Tightening Bolts with Spanner',
    hindiLabel: 'पाना से नट-बोल्ट कस रहे हैं',
    activity: 'working',
    gesture: 'use_spanner',
    expression: 'neutral',
    prop: 'spanner',
    lookTarget: 'vehicle',
    crouchAmount: 0.45,
    durationSec: 3.2,
    sfxKind: 'wrench_clank',
    mustFinishBeforeInterrupt: true,
  },
  {
    id: 'swap_parts',
    label: 'Tuning Spark Plug & Carburetor',
    hindiLabel: 'स्पार्क प्लग व कार्बुरेटर सेट कर रहे हैं',
    activity: 'working',
    gesture: 'use_spanner',
    expression: 'happy',
    prop: 'spanner',
    lookTarget: 'vehicle',
    crouchAmount: 0.35,
    durationSec: 2.8,
    sfxKind: 'wrench_clank',
  },
  {
    id: 'pump_tyres',
    label: 'Pumping Tyre Air Pressure',
    hindiLabel: 'टायर में हवा भर रहे हैं',
    activity: 'working',
    gesture: 'pump_tyre',
    expression: 'neutral',
    prop: 'air_pump',
    lookTarget: 'vehicle',
    crouchAmount: 0.3,
    durationSec: 2.9,
    sfxKind: 'air_pump',
  },
  {
    id: 'clean_bike',
    label: 'Polishing Chrome Tank',
    hindiLabel: 'टंकी और क्रोम चमका रहे हैं',
    activity: 'working',
    gesture: 'stir_tea',
    expression: 'happy',
    prop: 'cloth',
    lookTarget: 'vehicle',
    durationSec: 2.6,
  },
  {
    id: 'test_throttle',
    label: 'Testing Engine Idle & Note',
    hindiLabel: 'इंजन की आवाज़ परख रहे हैं',
    activity: 'celebrating',
    gesture: 'thumbs_up',
    expression: 'happy',
    prop: 'none',
    lookTarget: 'vehicle',
    durationSec: 2.2,
  },
];

export function getWorkStepsForNpc(npcId: string): readonly NpcWorkStepSpec[] | null {
  if (npcId === 'chacha_ram') return CHACHA_TEA_STEPS;
  if (npcId === 'lala_gupta') return GUPTA_KIRANA_STEPS;
  if (npcId === 'mechanic_raju') return RAJU_MECHANIC_STEPS;
  return null;
}

export function stepWorkRoutine(
  steps: readonly NpcWorkStepSpec[],
  stepIndex: number,
  elapsed: number,
  dt: number,
): { stepIndex: number; elapsed: number; currentStep: NpcWorkStepSpec; enteredNewStep: boolean } {
  const safeIdx = ((stepIndex % steps.length) + steps.length) % steps.length;
  let nextElapsed = elapsed + dt;
  let nextIdx = safeIdx;
  let enteredNewStep = false;
  const currentDuration = steps[safeIdx].durationSec;
  if (nextElapsed >= currentDuration) {
    nextElapsed = 0;
    nextIdx = (safeIdx + 1) % steps.length;
    enteredNewStep = true;
  }
  return {
    stepIndex: nextIdx,
    elapsed: nextElapsed,
    currentStep: steps[nextIdx],
    enteredNewStep,
  };
}

export interface ChaiMenuItem {
  id: 'kulhad_masala_chai' | 'adrak_chai' | 'bun_maska_chai';
  name: string;
  hindiName: string;
  price: number;
  healthRestore: number;
  staminaRestore: number;
}

export const CHACHA_CHAI_MENU: readonly ChaiMenuItem[] = [
  {
    id: 'kulhad_masala_chai',
    name: 'Kulhad Masala Chai',
    hindiName: 'कुल्हड़ मसाला चाय',
    price: 25,
    healthRestore: 30,
    staminaRestore: 40,
  },
  {
    id: 'adrak_chai',
    name: 'Special Adrak Elaichi Chai',
    hindiName: 'अदरक इलायची स्पेशल चाय',
    price: 35,
    healthRestore: 40,
    staminaRestore: 55,
  },
  {
    id: 'bun_maska_chai',
    name: 'Chai & Garam Bun-Maska',
    hindiName: 'चाय और बन-मस्का',
    price: 55,
    healthRestore: 55,
    staminaRestore: 75,
  },
];

export interface KiranaCounterItem {
  id: 'basmati_rice_1kg' | 'arhar_dal_1kg' | 'braj_tea_pack' | 'peda_box' | 'samosa_plate';
  name: string;
  hindiName: string;
  price: number;
  weightLabel: string;
  healthRestore: number;
  staminaRestore: number;
  addsToBag: boolean;
}

export const KIRANA_COUNTER_ITEMS: readonly KiranaCounterItem[] = [
  {
    id: 'basmati_rice_1kg',
    name: '1 kg Basmati Rice',
    hindiName: '१ किलो बासमती चावल',
    price: 45,
    weightLabel: '1 kg',
    healthRestore: 10,
    staminaRestore: 20,
    addsToBag: true,
  },
  {
    id: 'arhar_dal_1kg',
    name: '1 kg Arhar Dal',
    hindiName: '१ किलो अरहर दाल',
    price: 75,
    weightLabel: '1 kg',
    healthRestore: 15,
    staminaRestore: 25,
    addsToBag: true,
  },
  {
    id: 'braj_tea_pack',
    name: '250g Assam Chai Patti',
    hindiName: '२५० ग्राम चाय पत्ती',
    price: 55,
    weightLabel: '250 g',
    healthRestore: 10,
    staminaRestore: 25,
    addsToBag: true,
  },
  {
    id: 'peda_box',
    name: 'Mathura Peda Box',
    hindiName: 'मथुरा पेड़ा डिब्बा',
    price: 120,
    weightLabel: '500 g',
    healthRestore: 60,
    staminaRestore: 60,
    addsToBag: true,
  },
  {
    id: 'samosa_plate',
    name: 'Hot Samosa & Chutney',
    hindiName: 'गरम समोसा प्लेट',
    price: 40,
    weightLabel: '2 pcs',
    healthRestore: 25,
    staminaRestore: 50,
    addsToBag: false,
  },
];

export type GarageServiceId = 'engine_tune' | 'tyre_brakes' | 'full_overhaul';

export interface GarageRepairOption {
  id: GarageServiceId;
  name: string;
  hindiName: string;
  cost: number;
  healthGain: number;
  energyGain: number;
  description: string;
}

export const GARAGE_REPAIR_OPTIONS: readonly GarageRepairOption[] = [
  {
    id: 'engine_tune',
    name: 'Engine & Carburetor Fix',
    hindiName: 'इंजन ट्यूनिंग व रिपेयर',
    cost: 120,
    healthGain: 45,
    energyGain: 25,
    description: 'Eliminates knocking sounds, cleans spark plug, +45% Condition.',
  },
  {
    id: 'tyre_brakes',
    name: 'Tyre Air, Chain & Brakes',
    hindiName: 'टायर हवा, चेन और ब्रेक सर्विस',
    cost: 80,
    healthGain: 30,
    energyGain: 40,
    description: 'Pumps tyre pressure, oils drive chain & sharpens brakes.',
  },
  {
    id: 'full_overhaul',
    name: 'Full Vishwakarma Overhaul & Wash',
    hindiName: 'फुल सर्विस और वॉश',
    cost: 180,
    healthGain: 100,
    energyGain: 100,
    description: 'Restores 100% Vehicle Condition, 100% Fuel/Charge & shiny finish.',
  },
];

export interface GarageConditionReport {
  vehicleId: string;
  healthPct: number;
  energyPct: number;
  diagnosisEn: string;
  diagnosisHi: string;
  diagnosisHinglish: string;
  needsService: boolean;
}

export function inspectVehicleCondition(params: {
  vehicleId: string;
  vehicleHealth: Record<string, number>;
  vehicleEnergy: Record<string, number>;
}): GarageConditionReport {
  const healthPct = Math.round(params.vehicleHealth[params.vehicleId] ?? 86);
  const energyPct = Math.round(params.vehicleEnergy[params.vehicleId] ?? 92);
  const needsService = healthPct < 95 || energyPct < 90;

  if (healthPct < 55) {
    return {
      vehicleId: params.vehicleId,
      healthPct,
      energyPct,
      needsService: true,
      diagnosisHi: `इंजन से खट-खट की आवाज़ आ रही है (हालत ${healthPct}%, ईंधन ${energyPct}%)। तुरंत सर्विस ज़रूरी है!`,
      diagnosisHinglish: `Engine se khat-khat awaaz aa rahi hai (Condition ${healthPct}%, Fuel ${energyPct}%). Turant service karni padegi!`,
      diagnosisEn: `I hear knocking near the cylinder block (${healthPct}% condition, ${energyPct}% fuel). Needs immediate service!`,
    };
  }
  if (healthPct < 92) {
    return {
      vehicleId: params.vehicleId,
      healthPct,
      energyPct,
      needsService: true,
      diagnosisHi: `टायर प्रेशर और चेन थोड़ा ढीले हैं (हालत ${healthPct}%, ईंधन ${energyPct}%)। एक बढ़िया ट्यूनिंग कर दूँ?`,
      diagnosisHinglish: `Tyre pressure aur chain thoda loose hai (Condition ${healthPct}%, Fuel ${energyPct}%). Ek kadak tune-up kar doon?`,
      diagnosisEn: `Tyre pressure and chain slack need attention (${healthPct}% condition, ${energyPct}% fuel). Want a quick tune-up?`,
    };
  }
  return {
    vehicleId: params.vehicleId,
    healthPct,
    energyPct,
    needsService,
    diagnosisHi: `गाड़ी एकदम कड़क है (${healthPct}% हालत, ${energyPct}% ईंधन)! फिर भी पॉलिश और चेक-अप करवाना चाहो तो बताओ।`,
    diagnosisHinglish: `Gaadi ekdum kadak hai (${healthPct}% condition, ${energyPct}% fuel)! Phir bhi service ya wash karwana ho toh bolo!`,
    diagnosisEn: `Bike sounds crisp (${healthPct}% condition, ${energyPct}% fuel), though a fresh wash and oil check never hurts!`,
  };
}

export function applyGarageRepairService(params: {
  vehicleId: string;
  serviceId: GarageServiceId;
  wallet: number;
  vehicleHealth: Record<string, number>;
  vehicleEnergy: Record<string, number>;
}): {
  ok: boolean;
  reason?: string;
  newWallet: number;
  newHealth: Record<string, number>;
  newEnergy: Record<string, number>;
  service: GarageRepairOption;
} {
  const service = GARAGE_REPAIR_OPTIONS.find((s) => s.id === params.serviceId) ?? GARAGE_REPAIR_OPTIONS[0];
  if (params.wallet < service.cost) {
    return {
      ok: false,
      reason: `Need ₹${service.cost} for ${service.name}.`,
      newWallet: params.wallet,
      newHealth: params.vehicleHealth,
      newEnergy: params.vehicleEnergy,
      service,
    };
  }
  const curHealth = params.vehicleHealth[params.vehicleId] ?? 86;
  const curEnergy = params.vehicleEnergy[params.vehicleId] ?? 92;
  const nextHealth = Math.min(100, curHealth + service.healthGain);
  const nextEnergy = Math.min(100, curEnergy + service.energyGain);

  return {
    ok: true,
    newWallet: params.wallet - service.cost,
    newHealth: { ...params.vehicleHealth, [params.vehicleId]: nextHealth },
    newEnergy: { ...params.vehicleEnergy, [params.vehicleId]: nextEnergy },
    service,
  };
}

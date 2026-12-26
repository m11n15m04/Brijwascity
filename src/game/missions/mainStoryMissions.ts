export type MissionStatus = 'locked' | 'active' | 'completed';

export type MissionStepType =
  | 'move'
  | 'ride'
  | 'npc'
  | 'location'
  | 'combat'
  | 'activity'
  | 'tractor';

export interface MissionStep {
  id: string;
  label: string;
  targetType: MissionStepType;
  targetId?: string;
  targetPos?: { x: number; z: number };
  radius?: number;
  requiredDistance?: number;
  requiredCount?: number;
}

export interface MissionRuntimeState {
  id: string;
  status: MissionStatus;
  stepIndex: number;
  progressDistance: number;
}

export interface MissionDefinition {
  id: string;
  order: number;
  title: string;
  hindiTitle: string;
  chapter: string;
  description: string;
  introSummary: string;
  startLabel: string;
  destinationLabel: string;
  reward: number;
  reputationReward: number;
  unlocksVehicle?: string;
  unlocksUpgrade?: string;
  unlocksProperty?: string;
  unlocksLocation?: string;
  unlocksChapter?: string;
  achievementId?: string;
  steps: MissionStep[];
}

export const MAIN_STORY_MISSIONS: MissionDefinition[] = [
  {
    id: 'm1_homecoming',
    order: 1,
    title: 'Homecoming',
    hindiTitle: 'घर वापसी',
    chapter: 'Chapter 1: Homecoming',
    description:
      'Welcome back to Purana Shahar, Mathura! Walk the Old Town bazaar road and meet Chacha Ram at his Chai Tapri to hear what has changed.',
    introSummary: 'Explore Old Town and check in with Chacha Ram at his tea stall.',
    startLabel: 'Old Town Square',
    destinationLabel: 'Chacha Chai Tapri',
    reward: 300,
    reputationReward: 40,
    achievementId: 'ach_homecoming',
    steps: [
      {
        id: 'm1_explore',
        label: 'Walk through Old Town bazaar (12m)',
        targetType: 'move',
        requiredDistance: 12,
      },
      {
        id: 'm1_chacha',
        label: 'Talk to Chacha Ram at the Chai Tapri [E]',
        targetType: 'npc',
        targetId: 'chacha_ram',
        targetPos: { x: -6.8, z: 14 },
        radius: 4.5,
      },
    ],
  },
  {
    id: 'm2_trouble_tapri',
    order: 2,
    title: 'Trouble at the Tapri',
    hindiTitle: 'टपरी पर संकट',
    chapter: 'Chapter 1: Homecoming',
    description:
      "Mahendra 'Bhau' Singh's enforcer Kaalia is threatening Chacha Ram for protection money. Stand up for Chacha and drive Kaalia off!",
    introSummary: 'Confront Kaalia near Chacha Chai Tapri and protect Chacha Ram.',
    startLabel: 'Chacha Chai Tapri',
    destinationLabel: 'Tapri Courtyard',
    reward: 450,
    reputationReward: 60,
    steps: [
      {
        id: 'm2_confront_kaalia',
        label: 'Defeat Bhau’s enforcer Kaalia near the Tapri [F]',
        targetType: 'combat',
        targetId: 'kaalia_henchman',
        targetPos: { x: -9.5, z: 16.5 },
        radius: 6,
      },
      {
        id: 'm2_check_chacha',
        label: 'Check on Chacha Ram after defending the stall [E]',
        targetType: 'npc',
        targetId: 'chacha_ram',
        targetPos: { x: -6.8, z: 14 },
        radius: 4.5,
      },
    ],
  },
  {
    id: 'm3_missing_parcel',
    order: 3,
    title: 'The Missing Parcel',
    hindiTitle: 'गुमशुदा पार्सल',
    chapter: 'Chapter 1: Homecoming',
    description:
      'Lala Gupta has an urgent delivery for Sharma Ji in Shastri Nagar, alongside a mysterious unsigned letter tucked inside the crate.',
    introSummary: 'Collect Lala Gupta’s parcel and deliver it safely to Sharma Ji.',
    startLabel: 'Gupta Kirana Store',
    destinationLabel: 'Sharma Niwas (Shastri Nagar)',
    reward: 550,
    reputationReward: 65,
    steps: [
      {
        id: 'm3_gupta',
        label: 'Collect grocery parcel from Lala Gupta [E]',
        targetType: 'npc',
        targetId: 'lala_gupta',
        targetPos: { x: -18.5, z: -12 },
        radius: 4.5,
      },
      {
        id: 'm3_sharma',
        label: 'Deliver parcel & mysterious letter to Sharma Ji [E]',
        targetType: 'npc',
        targetId: 'sharma_ji',
        targetPos: { x: -36, z: 45.5 },
        radius: 4.5,
      },
    ],
  },
  {
    id: 'm4_market_pressure',
    order: 4,
    title: 'Market Under Pressure',
    hindiTitle: 'बाज़ार पर दबाव',
    chapter: 'Chapter 2: Rising Resistance',
    description:
      'Bhau’s collectors are pressuring Bada Bazaar vendors. Reassure Meera Didi, Kamlesh Ji, and Ananya to build neighborhood solidarity.',
    introSummary: 'Speak with three Bada Bazaar locals to unite the market against Bhau.',
    startLabel: 'Bada Bazaar',
    destinationLabel: 'Taaza Sabzi Mandi',
    reward: 700,
    reputationReward: 80,
    unlocksChapter: 'Chapter 2: Rising Resistance',
    steps: [
      {
        id: 'm4_meera',
        label: 'Reassure Meera Didi at Sabzi Mandi [E]',
        targetType: 'npc',
        targetId: 'meera_didi',
        targetPos: { x: 42, z: 14 },
        radius: 4.5,
      },
      {
        id: 'm4_kamlesh',
        label: 'Check in with Kamlesh Ji near Mandir Plaza [E]',
        targetType: 'npc',
        targetId: 'kamlesh_ji',
        targetPos: { x: -5.3, z: -14.8 },
        radius: 4.5,
      },
      {
        id: 'm4_ananya',
        label: 'Rally support with Ananya in Bada Bazaar [E]',
        targetType: 'npc',
        targetId: 'ananya_bazaar',
        targetPos: { x: 22, z: 0 },
        radius: 5,
      },
    ],
  },
  {
    id: 'm5_highway_chase',
    order: 5,
    title: 'Highway Chase',
    hindiTitle: 'राजमार्ग पीछा',
    chapter: 'Chapter 2: Rising Resistance',
    description:
      'Bhau’s courier seized stolen bazaar goods along NH-19. Grab fuel clues, ride hard along the highway, and recover the shipment!',
    introSummary: 'Trace the courier along NH-19, recover stolen goods, and report to Harpreet Paaji.',
    startLabel: 'Braj Fuel Station (NH-19)',
    destinationLabel: 'Sher-e-Punjab Dhaba',
    reward: 850,
    reputationReward: 85,
    unlocksVehicle: 'rajdoot_350',
    steps: [
      {
        id: 'm5_fuel_clue',
        label: 'Inspect tire tracks at Braj Fuel Station (NH-19)',
        targetType: 'location',
        targetPos: { x: 48, z: -64 },
        radius: 6,
      },
      {
        id: 'm5_chase_ride',
        label: 'Ride along NH-19 toward the countryside ambush (35m)',
        targetType: 'ride',
        requiredDistance: 35,
      },
      {
        id: 'm5_courier_combat',
        label: 'Stop Bhau’s Highway Courier & recover goods [F]',
        targetType: 'combat',
        targetId: 'highway_courier',
        targetPos: { x: 64, z: -56 },
        radius: 6,
      },
      {
        id: 'm5_harpreet',
        label: 'Report the recovered shipment to Harpreet Paaji [E]',
        targetType: 'npc',
        targetId: 'sardar_harpreet',
        targetPos: { x: -36, z: -67.5 },
        radius: 5,
      },
    ],
  },
  {
    id: 'm6_village_secret',
    order: 6,
    title: 'The Village Secret',
    hindiTitle: 'गाँव का राज़',
    chapter: 'Chapter 2: Rising Resistance',
    description:
      'Ramu Kaka remembers your father’s final days. Ride out to the countryside farm to meet Raghav Kaka, your father’s closest confidant.',
    introSummary: 'Learn the truth about your father’s old partnership from Ramu Kaka and Raghav Kaka.',
    startLabel: 'Old Town Plaza',
    destinationLabel: 'Braj Kisan Farm',
    reward: 900,
    reputationReward: 95,
    unlocksLocation: 'Countryside Village Farm',
    steps: [
      {
        id: 'm6_ramu',
        label: 'Ask Ramu Kaka about the old letter [E]',
        targetType: 'npc',
        targetId: 'ramu_kaka',
        targetPos: { x: -6.8, z: -14.8 },
        radius: 4.5,
      },
      {
        id: 'm6_raghav',
        label: 'Meet father’s friend Raghav Kaka at Kisan Farm [E]',
        targetType: 'npc',
        targetId: 'kisan_raghav',
        targetPos: { x: 78, z: 42 },
        radius: 5,
      },
    ],
  },
  {
    id: 'm7_garage_trouble',
    order: 7,
    title: 'Garage Trouble',
    hindiTitle: 'गैरेज पर हमला',
    chapter: 'Chapter 3: Counterstrike',
    description:
      'Bhau sent thugs to wreck Vishwakarma Auto Works after Raju refused to tamper with town bikes. Protect Raju and test the new carburetor tune!',
    introSummary: 'Defend Mechanic Raju’s garage and unlock custom motorcycle tuning.',
    startLabel: 'Vishwakarma Auto Works',
    destinationLabel: 'Bada Bazaar Loop',
    reward: 1000,
    reputationReward: 100,
    unlocksUpgrade: 'engine_tune',
    unlocksChapter: 'Chapter 3: Counterstrike',
    steps: [
      {
        id: 'm7_raju_start',
        label: 'Speak with Mechanic Raju at Auto Works [E]',
        targetType: 'npc',
        targetId: 'mechanic_raju',
        targetPos: { x: 39.5, z: -16 },
        radius: 4.5,
      },
      {
        id: 'm7_defend_garage',
        label: 'Defeat Bhau’s garage vandals [F]',
        targetType: 'combat',
        targetId: 'raju_thugs',
        targetPos: { x: 41, z: -12 },
        radius: 6,
      },
      {
        id: 'm7_test_tune',
        label: 'Test the tuned Rajdoot 350 on Bazaar Road (40m)',
        targetType: 'ride',
        requiredDistance: 40,
      },
    ],
  },
  {
    id: 'm8_festival_lights',
    order: 8,
    title: 'Festival of Lights',
    hindiTitle: 'दीपोत्सव बचाव',
    chapter: 'Chapter 3: Counterstrike',
    description:
      'During the Mandir Deepawali celebration, Bhau’s men abduct traveler Kabir near Yamuna Ghat to scare the town. Rescue him before aarti!',
    introSummary: 'Assist Pandit Ramesh with the celebration and rescue Kabir near Yamuna Ghat.',
    startLabel: 'Shri Krishna Mandir',
    destinationLabel: 'Yamuna Ghat',
    reward: 1150,
    reputationReward: 115,
    steps: [
      {
        id: 'm8_pandit',
        label: 'Speak with Pandit Ramesh at Shri Krishna Mandir [E]',
        targetType: 'npc',
        targetId: 'pandit_ramesh',
        targetPos: { x: 0, z: -19.2 },
        radius: 4.5,
      },
      {
        id: 'm8_ghat_rescue',
        label: 'Locate & rescue Kabir near Yamuna Ghat road [E]',
        targetType: 'npc',
        targetId: 'traveler_kabir',
        targetPos: { x: 96, z: -18 },
        radius: 6,
      },
      {
        id: 'm8_return_temple',
        label: 'Escort word back to Pandit Ramesh at the Mandir [E]',
        targetType: 'npc',
        targetId: 'pandit_ramesh',
        targetPos: { x: 0, z: -19.2 },
        radius: 4.5,
      },
    ],
  },
  {
    id: 'm9_hidden_ledger',
    order: 9,
    title: 'The Hidden Ledger',
    hindiTitle: 'छिपा हुआ बहीखाता',
    chapter: 'Chapter 3: Counterstrike',
    description:
      'Raghav Kaka reveals Bhau keeps forged property deeds inside his Old Town warehouse. Slip in, recover the ledger, and get out cleanly.',
    introSummary: 'Search Bhau’s warehouse for the forged property deeds and bring them to Sharma Ji.',
    startLabel: 'Bhau’s Warehouse',
    destinationLabel: 'Sharma Niwas',
    reward: 1300,
    reputationReward: 120,
    unlocksLocation: 'Bhau Haveli Grounds',
    steps: [
      {
        id: 'm9_warehouse',
        label: 'Infiltrate Bhau’s Warehouse & grab the ledger',
        targetType: 'location',
        targetPos: { x: -58, z: -18 },
        radius: 6,
      },
      {
        id: 'm9_sharma_verify',
        label: 'Show the ledger evidence to Sharma Ji [E]',
        targetType: 'npc',
        targetId: 'sharma_ji',
        targetPos: { x: -36, z: 45.5 },
        radius: 4.5,
      },
    ],
  },
  {
    id: 'm10_bhau_warning',
    order: 10,
    title: "Bhau's Warning",
    hindiTitle: 'भाऊ की चेतावनी',
    chapter: 'Chapter 4: The Reckoning',
    description:
      'Mahendra "Bhau" Singh summons you to his Haveli courtyard in person. Face the Don without blinking, then break past his guards!',
    introSummary: 'Confront Bhau at his Haveli and escape his ambush back to Old Town.',
    startLabel: 'Bhau Haveli Courtyard',
    destinationLabel: 'Chacha Chai Tapri',
    reward: 1450,
    reputationReward: 130,
    unlocksChapter: 'Chapter 4: The Reckoning',
    steps: [
      {
        id: 'm10_meet_bhau',
        label: 'Meet Mahendra "Bhau" Singh at Bhau Haveli [E]',
        targetType: 'npc',
        targetId: 'bhau_singh',
        targetPos: { x: -64, z: -42 },
        radius: 5.5,
      },
      {
        id: 'm10_escape_zone',
        label: 'Break through & regroup with Chacha Ram at the Tapri',
        targetType: 'location',
        targetPos: { x: -6.8, z: 14 },
        radius: 6.5,
      },
    ],
  },
  {
    id: 'm11_last_stand',
    order: 11,
    title: 'The Last Stand',
    hindiTitle: 'अंतिम मोर्चा',
    chapter: 'Chapter 4: The Reckoning',
    description:
      'With the forged ledger verified, rally Chacha Ram and Mechanic Raju, then defeat Bhau’s strongest enforcer Sher Singh at Bazaar Chowk!',
    introSummary: 'Unite your town allies and defeat Bhau’s top lieutenant Sher Singh.',
    startLabel: 'Old Town Chowk',
    destinationLabel: 'Mandir Chowk',
    reward: 1700,
    reputationReward: 150,
    achievementId: 'ach_town_protector',
    steps: [
      {
        id: 'm11_rally_chacha',
        label: 'Rally Chacha Ram & the townsfolk [E]',
        targetType: 'npc',
        targetId: 'chacha_ram',
        targetPos: { x: -6.8, z: 14 },
        radius: 4.5,
      },
      {
        id: 'm11_defeat_sher',
        label: 'Defeat Bhau’s lieutenant Sher Singh at Chowk [F]',
        targetType: 'combat',
        targetId: 'sher_singh',
        targetPos: { x: -12, z: -24 },
        radius: 7,
      },
    ],
  },
  {
    id: 'm12_fall_of_bhau',
    order: 12,
    title: 'The Fall of Bhau',
    hindiTitle: 'भाऊ का पतन',
    chapter: 'Finale: Legend of Braj',
    description:
      'The entire town stands behind you. Confront Mahendra "Bhau" Singh in a multi-stage showdown, expose his role in your father’s disappearance, and restore peace to Purana Shahar!',
    introSummary: 'Defeat Mahendra "Bhau" Singh at Bhau Haveli and reclaim Brajpur.',
    startLabel: 'Bhau Haveli Arena',
    destinationLabel: 'Purana Shahar Celebration',
    reward: 3000,
    reputationReward: 250,
    unlocksProperty: 'Braj Heritage Haveli',
    unlocksChapter: 'Legend of Braj',
    achievementId: 'ach_fall_of_bhau',
    steps: [
      {
        id: 'm12_boss_fight',
        label: 'Defeat Mahendra "Bhau" Singh in 3-stage Boss Showdown [F]',
        targetType: 'combat',
        targetId: 'bhau_singh',
        targetPos: { x: -64, z: -42 },
        radius: 9,
      },
      {
        id: 'm12_town_peace',
        label: 'Return to Chacha Ram & celebrate peace in Purana Shahar [E]',
        targetType: 'npc',
        targetId: 'chacha_ram',
        targetPos: { x: -6.8, z: 14 },
        radius: 5,
      },
    ],
  },
];

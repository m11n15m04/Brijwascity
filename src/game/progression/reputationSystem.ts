export interface ReputationTier {
  level: 1 | 2 | 3 | 4 | 5;
  title: string;
  hindiTitle: string;
  minXp: number;
  maxXp: number | null;
  rewardNote: string;
  unlocksOutfit?: string;
  unlocksAccessory?: string;
  unlocksProperty?: string;
}

export const REPUTATION_TIERS: ReputationTier[] = [
  {
    level: 1,
    title: 'Newcomer',
    hindiTitle: 'नवागंतुक',
    minXp: 0,
    maxXp: 99,
    rewardNote: 'Welcome kit: Classic Cream Kurta & Courier Satchel',
    unlocksOutfit: 'kurta_classic',
  },
  {
    level: 2,
    title: 'Local Friend',
    hindiTitle: 'मोहल्ले का दोस्त',
    minXp: 100,
    maxXp: 299,
    rewardNote: 'Unlocks Festive Saffron Jacket & Gold Kada Accessory',
    unlocksOutfit: 'festive_saffron',
    unlocksAccessory: 'gold_kada',
  },
  {
    level: 3,
    title: 'Town Favourite',
    hindiTitle: 'शहर की शान',
    minXp: 300,
    maxXp: 599,
    rewardNote: 'Unlocks Braj Aviator Shades & Tapri VIP Corner',
    unlocksAccessory: 'aviator_shades',
    unlocksProperty: 'Chacha Tapri Corner',
  },
  {
    level: 4,
    title: "People's Hero",
    hindiTitle: 'जनता का नायक',
    minXp: 600,
    maxXp: 999,
    rewardNote: 'Unlocks Royal Indigo Sherwani Coat & Yamuna Ghat Retreat',
    unlocksOutfit: 'royal_indigo',
    unlocksProperty: 'Yamuna Ghat Retreat',
  },
  {
    level: 5,
    title: 'Legend of Braj',
    hindiTitle: 'ब्रज का गौरव',
    minXp: 1000,
    maxXp: null,
    rewardNote: 'Unlocks Ceremonial Braj Pagdi Turban & Braj Heritage Haveli',
    unlocksAccessory: 'braj_turban',
    unlocksProperty: 'Braj Heritage Haveli',
  },
];

export interface WardrobeItem {
  id: string;
  name: string;
  slot: 'outfit' | 'accessory';
  requiredLevel: number;
  price: number;
  primaryColor: string;
  accentColor: string;
}

export const WARDROBE_ITEMS: WardrobeItem[] = [
  {
    id: 'kurta_classic',
    name: 'Classic Cream Kurta & Rust Jacket',
    slot: 'outfit',
    requiredLevel: 1,
    price: 0,
    primaryColor: '#f4ead5',
    accentColor: '#c2542b',
  },
  {
    id: 'festive_saffron',
    name: 'Festive Saffron Bandhgala',
    slot: 'outfit',
    requiredLevel: 2,
    price: 0,
    primaryColor: '#f5b041',
    accentColor: '#8c2f1b',
  },
  {
    id: 'royal_indigo',
    name: 'Royal Indigo & Brass Coat',
    slot: 'outfit',
    requiredLevel: 4,
    price: 0,
    primaryColor: '#273c63',
    accentColor: '#e5b449',
  },
  {
    id: 'none',
    name: 'No Accessory',
    slot: 'accessory',
    requiredLevel: 1,
    price: 0,
    primaryColor: '#d9c5a0',
    accentColor: '#e3a849',
  },
  {
    id: 'gold_kada',
    name: 'Braj Gold Kada Bracelet',
    slot: 'accessory',
    requiredLevel: 2,
    price: 0,
    primaryColor: '#f2c14e',
    accentColor: '#b8860b',
  },
  {
    id: 'aviator_shades',
    name: 'Heritage Aviator Shades',
    slot: 'accessory',
    requiredLevel: 3,
    price: 0,
    primaryColor: '#1a1a1c',
    accentColor: '#e3a849',
  },
  {
    id: 'braj_turban',
    name: 'Ceremonial Braj Pagdi',
    slot: 'accessory',
    requiredLevel: 5,
    price: 0,
    primaryColor: '#d9532f',
    accentColor: '#ffd269',
  },
];

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  { id: 'ach_homecoming', title: 'Homecoming', description: 'Return to Purana Shahar and greet Chacha Ram.' },
  { id: 'ach_town_protector', title: 'Town Protector', description: 'Rally the town and defeat Bhau’s lieutenant Sher Singh.' },
  { id: 'ach_fall_of_bhau', title: 'The Fall of Bhau', description: 'Defeat Mahendra "Bhau" Singh and restore peace.' },
  { id: 'ach_first_chai', title: 'Chai Express', description: 'Deliver five hot kulhad chais across Brajpur.' },
  { id: 'ach_gully_cricketer', title: 'Gully Cricketer', description: 'Win a Gully Cricket match at Braj Maidan.' },
  { id: 'ach_sky_king', title: 'Kite Master', description: 'Win the rooftop Makar Sankranti kite duel.' },
  { id: 'ach_shutterbug', title: 'Braj Photographer', description: 'Photograph three iconic Brajpur landmarks.' },
  { id: 'ach_tractor_driver', title: 'Kisan Driver', description: 'Drive the village tractor to Braj Kisan Farm.' },
  { id: 'ach_legend_braj', title: 'Legend of Braj', description: 'Reach Reputation Level 5 in Brajpur.' },
];

export function getReputationStatus(xp: number): {
  xp: number;
  tier: ReputationTier;
  nextTier: ReputationTier | null;
  progressPct: number;
  unlockedOutfits: string[];
  unlockedAccessories: string[];
  unlockedProperties: string[];
} {
  const safeXp = Math.max(0, Math.floor(xp));
  let tier = REPUTATION_TIERS[0];
  for (const t of REPUTATION_TIERS) {
    if (safeXp >= t.minXp) tier = t;
  }
  const nextTier = REPUTATION_TIERS.find((t) => t.level === tier.level + 1) ?? null;
  const progressPct = nextTier
    ? Math.min(100, Math.round(((safeXp - tier.minXp) / (nextTier.minXp - tier.minXp)) * 100))
    : 100;

  const unlockedOutfits: string[] = [];
  const unlockedAccessories: string[] = ['none'];
  const unlockedProperties: string[] = [];
  for (const t of REPUTATION_TIERS) {
    if (safeXp >= t.minXp) {
      if (t.unlocksOutfit) unlockedOutfits.push(t.unlocksOutfit);
      if (t.unlocksAccessory) unlockedAccessories.push(t.unlocksAccessory);
      if (t.unlocksProperty) unlockedProperties.push(t.unlocksProperty);
    }
  }

  return {
    xp: safeXp,
    tier,
    nextTier,
    progressPct,
    unlockedOutfits,
    unlockedAccessories,
    unlockedProperties,
  };
}

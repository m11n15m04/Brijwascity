export type GamePhase = 'title' | 'playing' | 'paused';
export type WeatherType = 'clear' | 'haze' | 'rain';
export type SeasonalWaterLevel = 'normal' | 'monsoon_high' | 'low_season';
export type GraphicsQuality = 'high' | 'medium' | 'low';
export type CrowdDensity = 'low' | 'medium' | 'high';
export type VoiceLanguage = 'hi' | 'en' | 'hinglish';

export type RegionId = 'mathura' | 'vrindavan' | 'gokul' | 'govardhan';

export type DistrictId =
  | 'old_town'
  | 'residential'
  | 'market'
  | 'highway'
  | 'countryside'
  | 'mathura_newtown'
  | 'vrindavan_temples'
  | 'vrindavan_ghat'
  | 'gokul_village'
  | 'govardhan_hill'
  | 'govardhan_parikrama';

export interface GameSettings {
  cameraDistance: number;
  mouseSensitivity: number;
  masterVolume: number;
  musicVolume: number;
  voiceVolume: number;
  sfxVolume: number;
  muted: boolean;
  voiceLanguage: VoiceLanguage;
  voiceEnabled: boolean;
  subtitlesEnabled: boolean;
  weather: WeatherType;
  waterSeason: SeasonalWaterLevel;
  mobileControls: 'auto' | 'on' | 'off';
  timeSpeed: number; // 1 = normal (24 in-game mins per real min)
  graphicsQuality: GraphicsQuality;
  crowdDensity: CrowdDensity;
}

export const DEFAULT_SETTINGS: GameSettings = {
  cameraDistance: 5.8,
  mouseSensitivity: 1.0,
  masterVolume: 0.75,
  musicVolume: 0.45,
  voiceVolume: 0.9,
  sfxVolume: 0.75,
  muted: false,
  voiceLanguage: 'hi',
  voiceEnabled: true,
  subtitlesEnabled: true,
  weather: 'clear',
  waterSeason: 'normal',
  mobileControls: 'auto',
  timeSpeed: 1,
  graphicsQuality: 'high',
  crowdDensity: 'high',
};

export const INITIAL_PLAYER_STATE = {
  position: { x: -12, y: 0, z: 6 },
  yaw: -0.34, // Facing North-East down Old Town road toward Shri Krishna Mandir
  health: 100,
  maxHealth: 100,
  stamina: 100,
  maxStamina: 100,
  wallet: 1500,
  worldTimeHours: 9.25, // 09:15 AM golden morning
  dayNumber: 1,
};

export const SHOP_ITEMS = [
  {
    id: 'masala_chai',
    name: 'Kulhad Masala Chai',
    category: 'consumable' as const,
    price: 25,
    description: 'Hot spiced tea from Chacha Tapri. Restores +30 Health & +40 Stamina.',
    effect: { health: 30, stamina: 40 },
  },
  {
    id: 'peda_box',
    name: 'Mathura Peda Box',
    category: 'consumable' as const,
    price: 120,
    description: 'Famous Braj milk sweet. Restores +60 Health & +60 Stamina.',
    effect: { health: 60, stamina: 60 },
  },
  {
    id: 'samosa_plate',
    name: 'Aloo Samosa Plate',
    category: 'consumable' as const,
    price: 40,
    description: 'Crispy street snack with tamarind chutney. Restores +25 Health & +50 Stamina.',
    effect: { health: 25, stamina: 50 },
  },
  {
    id: 'vrindavan_lassi',
    name: 'Kesariya Kulhad Lassi',
    category: 'consumable' as const,
    price: 55,
    description: 'Chilled saffron-cardamom lassi from Vrindavan bazaar. Restores +45 Health & +55 Stamina.',
    effect: { health: 45, stamina: 55 },
  },
  {
    id: 'gokul_makhan',
    name: 'Fresh Gokul Makhan Misri',
    category: 'consumable' as const,
    price: 75,
    description: 'Farm-fresh churned butter with rock sugar. Restores +50 Health & +65 Stamina.',
    effect: { health: 50, stamina: 65 },
  },
  {
    id: 'bike_paint_saffron',
    name: 'Saffron Heritage Livery',
    category: 'upgrade' as const,
    price: 450,
    description: 'Custom hand-painted tank stripe & chrome polish for your Rajdoot 350.',
  },
  {
    id: 'engine_tune',
    name: 'Bajaj-Spec Carburetor Tune',
    category: 'upgrade' as const,
    price: 650,
    description: 'Boosts motorcycle top speed by +25% and sharper throttle response.',
  },
  {
    id: 'chambal_cruiser',
    name: 'Desi Bullet 500 Cruiser',
    category: 'vehicle' as const,
    price: 2200,
    description: 'Heavy-torque royal cruiser with brass trim and higher top speed.',
  },
] as const;

export type ShopItem = (typeof SHOP_ITEMS)[number];

export const REGION_LABELS: Record<RegionId, { name: string; hindi: string; tagline: string }> = {
  mathura: {
    name: 'Mathura',
    hindi: 'मथुरा',
    tagline: 'Heritage city of Vishram Ghat, Purana Shahar & NH-19 Crossroads',
  },
  vrindavan: {
    name: 'Vrindavan',
    hindi: 'वृंदावन',
    tagline: 'Sacred marble temple streets, flower bazaars & Keshi Ghat',
  },
  gokul: {
    name: 'Gokul',
    hindi: 'गोकुल',
    tagline: 'Pastoral dairy farms, Raman Reti dunes & Yamuna east banks',
  },
  govardhan: {
    name: 'Govardhan',
    hindi: 'गोवर्धन',
    tagline: 'Rocky Parikrama trail, Kusum Sarovar & Giriraj hillside',
  },
};

export const DISTRICT_LABELS: Record<DistrictId, { name: string; hindi: string }> = {
  old_town: { name: 'Old Town · Purana Shahar', hindi: 'पुराना शहर' },
  residential: { name: 'Shastri Nagar Residential', hindi: 'शास्त्री नगर' },
  market: { name: 'Bada Bazaar Market', hindi: 'बड़ा बाज़ार' },
  highway: { name: 'NH-19 Mathura Highway', hindi: 'राजमार्ग 19' },
  countryside: { name: 'Braj Countryside Fields', hindi: 'ब्रज खेत' },
  mathura_newtown: { name: 'Mathura New Town & Junction', hindi: 'नया मथुरा · जंक्शन' },
  vrindavan_temples: { name: 'Vrindavan Temple Town', hindi: 'वृंदावन मंदिर मार्ग' },
  vrindavan_ghat: { name: 'Keshi Ghat Riverfront', hindi: 'केशी घाट' },
  gokul_village: { name: 'Gokul Dairy & Village', hindi: 'गोकुल ग्राम' },
  govardhan_hill: { name: 'Govardhan Giriraj Ridge', hindi: 'गोवर्धन पर्वत' },
  govardhan_parikrama: { name: 'Govardhan Parikrama Marg', hindi: 'गोवर्धन परिक्रमा' },
};

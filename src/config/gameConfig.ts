export type GamePhase = 'title' | 'playing' | 'paused';
export type WeatherType = 'clear' | 'haze' | 'rain';
export type DistrictId = 'old_town' | 'residential' | 'market' | 'highway' | 'countryside';

export interface GameSettings {
  cameraDistance: number;
  mouseSensitivity: number;
  masterVolume: number;
  muted: boolean;
  weather: WeatherType;
  mobileControls: 'auto' | 'on' | 'off';
  timeSpeed: number; // 1 = normal (24 in-game mins per real min)
  graphicsQuality: 'high' | 'balanced';
}

export const DEFAULT_SETTINGS: GameSettings = {
  cameraDistance: 5.8,
  mouseSensitivity: 1.0,
  masterVolume: 0.7,
  muted: false,
  weather: 'clear',
  mobileControls: 'auto',
  timeSpeed: 1,
  graphicsQuality: 'high',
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

export const DISTRICT_LABELS: Record<DistrictId, { name: string; hindi: string }> = {
  old_town: { name: 'Old Town · Purana Shahar', hindi: 'पुराना शहर' },
  residential: { name: 'Shastri Nagar Residential', hindi: 'शास्त्री नगर' },
  market: { name: 'Bada Bazaar Market', hindi: 'बड़ा बाज़ार' },
  highway: { name: 'NH-19 Mathura Highway', hindi: 'राजमार्ग 19' },
  countryside: { name: 'Braj Countryside Fields', hindi: 'ब्रज खेत' },
};

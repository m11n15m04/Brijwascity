import type { DistrictId } from './gameConfig';
import {
  BUS_STOPS,
  FUEL_AND_REST_POINTS,
  GHAT_FERRY_STOPS,
  REGIONAL_BUILDINGS,
  REGIONAL_LANDMARKS,
  REGIONAL_NPCS,
  REGIONAL_ROADS,
} from './brajRegionsData';

export { BUS_STOPS, FUEL_AND_REST_POINTS, GHAT_FERRY_STOPS };

export interface BuildingCollider {
  id: string;
  name: string;
  district: DistrictId;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  color: string;
  accentColor: string;
  kind:
    | 'temple'
    | 'marble_temple'
    | 'kirana'
    | 'chai_stall'
    | 'haveli'
    | 'house'
    | 'repair_shop'
    | 'market_stall'
    | 'petrol_station'
    | 'dhaba'
    | 'farm_shed'
    | 'station'
    | 'hospital'
    | 'school'
    | 'bus_station'
    | 'showroom'
    | 'ashram'
    | 'hangar';
  signText?: string;
  facing?: number; // radians Y rotation
}

export interface RoadSegment {
  id: string;
  x: number;
  z: number;
  width: number;
  length: number;
  rotationY?: number;
  isHighway?: boolean;
}

export interface NpcDefinition {
  id: string;
  name: string;
  hindiRole: string;
  district: DistrictId;
  x: number;
  z: number;
  yaw: number;
  behavior: 'idle' | 'walking' | 'standing' | 'working' | 'talking';
  outfitColor: string;
  secondaryColor: string;
  hasTurban?: boolean;
  isFemale?: boolean;
  isShopkeeper?: boolean;
  isMechanic?: boolean;
  isVillain?: boolean;
  hasGoldAccessories?: boolean;
  patrolRadius?: number;
  waypoints?: Array<{ x: number; z: number }>;
  dialogue: {
    greeting: string;
    lines: string[];
    farewell: string;
  };
}

export interface LandmarkMarker {
  id: string;
  label: string;
  district: DistrictId;
  x: number;
  z: number;
}

export const WORLD_BOUNDS = {
  playableHalfSize: 620,
  terrainHalfSize: 720,
};

export const CORE_ROADS: RoadSegment[] = [
  // Highway NH-19 running East-West at z = -58
  { id: 'nh19_main', x: 0, z: -58, width: 12, length: 250, rotationY: Math.PI / 2, isHighway: true },
  // Central Spine Road North-South (Highway -> Old Town -> Residential)
  { id: 'central_spine', x: -12, z: 5, width: 8.5, length: 130, rotationY: 0 },
  // Old Town Bazaar Cross Street East-West
  { id: 'bazaar_cross', x: 10, z: 0, width: 8, length: 112, rotationY: Math.PI / 2 },
  // Market Avenue North-South
  { id: 'market_ave', x: 36, z: -12, width: 8.5, length: 92, rotationY: 0 },
  // Residential Loop South
  { id: 'residential_ave', x: -18, z: 42, width: 7.5, length: 78, rotationY: Math.PI / 2 },
  // Residential East Connector
  { id: 'residential_east', x: 18, z: 36, width: 7, length: 74, rotationY: 0 },
  // Countryside Dirt Track
  { id: 'country_track', x: 66, z: 18, width: 6, length: 115, rotationY: 0.14 },
];

export const ROADS: RoadSegment[] = [...CORE_ROADS, ...REGIONAL_ROADS];

export const CORE_BUILDINGS: BuildingCollider[] = [
  // OLD TOWN
  {
    id: 'krishna_mandir',
    name: 'Shri Krishna Mandir',
    district: 'old_town',
    x: 0,
    z: -28,
    width: 14,
    depth: 14,
    height: 21,
    color: '#c76846',
    accentColor: '#e8b349',
    kind: 'temple',
    signText: 'श्री कृष्ण मंदिर',
    facing: 0,
  },
  {
    id: 'gupta_kirana',
    name: 'Gupta Kirana Store',
    district: 'old_town',
    x: -24,
    z: -12,
    width: 10,
    depth: 9,
    height: 6.5,
    color: '#e5b869',
    accentColor: '#b53929',
    kind: 'kirana',
    signText: 'गुप्ता किराना · GUPTA KIRANA',
    facing: Math.PI / 2,
  },
  {
    id: 'chacha_chai',
    name: 'Chacha Chai Tapri',
    district: 'old_town',
    x: -4,
    z: 14,
    width: 5.5,
    depth: 4.5,
    height: 3.4,
    color: '#b87643',
    accentColor: '#2c6b6f',
    kind: 'chai_stall',
    signText: 'चाचा की चाय · CHAI TAPRI',
    facing: -Math.PI / 2,
  },
  {
    id: 'old_haveli_west',
    name: 'Braj Heritage Haveli',
    district: 'old_town',
    x: -28,
    z: 12,
    width: 12,
    depth: 11,
    height: 9.5,
    color: '#d99a6c',
    accentColor: '#7a2d26',
    kind: 'haveli',
    facing: Math.PI / 2,
  },
  {
    id: 'old_house_north',
    name: 'Bansal Nivas',
    district: 'old_town',
    x: -25,
    z: -32,
    width: 10,
    depth: 9,
    height: 7.5,
    color: '#d8c39e',
    accentColor: '#3a6f75',
    kind: 'haveli',
    facing: Math.PI / 2,
  },
  {
    id: 'old_house_east',
    name: 'Tiwari Sadan',
    district: 'old_town',
    x: 16,
    z: -24,
    width: 10,
    depth: 9,
    height: 8,
    color: '#c98860',
    accentColor: '#e0a943',
    kind: 'haveli',
    facing: -Math.PI / 2,
  },

  // MARKET (BADA BAZAAR)
  {
    id: 'vishwakarma_auto',
    name: 'Vishwakarma Auto Works',
    district: 'market',
    x: 46,
    z: -16,
    width: 11,
    depth: 10,
    height: 5.5,
    color: '#8f9ba6',
    accentColor: '#d94f2b',
    kind: 'repair_shop',
    signText: 'विश्वकर्मा ऑटो · BIKE REPAIR',
    facing: -Math.PI / 2,
  },
  {
    id: 'bazaar_cloth',
    name: 'Sharma Vastralaya',
    district: 'market',
    x: 24,
    z: 12,
    width: 9,
    depth: 8,
    height: 6.8,
    color: '#db7c56',
    accentColor: '#f2c14e',
    kind: 'market_stall',
    signText: 'शर्मा वस्त्रालय · BAZAAR',
    facing: 0,
  },
  {
    id: 'sabzi_mandi',
    name: 'Taaza Sabzi Mandi',
    district: 'market',
    x: 48,
    z: 14,
    width: 10,
    depth: 8,
    height: 4.5,
    color: '#6b9454',
    accentColor: '#e57c23',
    kind: 'market_stall',
    signText: 'ताज़ा सब्ज़ी मंडी',
    facing: -Math.PI / 2,
  },
  {
    id: 'sweet_shop',
    name: 'Brajwasi Peda Bhandar',
    district: 'market',
    x: 24,
    z: -14,
    width: 8,
    depth: 8,
    height: 6.2,
    color: '#f0cc7a',
    accentColor: '#a63429',
    kind: 'kirana',
    signText: 'ब्रजवासी पेड़ा भंडार',
    facing: Math.PI / 2,
  },

  // RESIDENTIAL AREA (SHASTRI NAGAR)
  {
    id: 'sharma_house',
    name: 'Sharma Ji Residence',
    district: 'residential',
    x: -36,
    z: 52,
    width: 11,
    depth: 10,
    height: 6.8,
    color: '#e6d7bd',
    accentColor: '#2d6a73',
    kind: 'house',
    signText: 'शर्मा निवास · SHARMA NIWAS',
    facing: 0,
  },
  {
    id: 'verma_villa',
    name: 'Verma Kutir',
    district: 'residential',
    x: 2,
    z: 56,
    width: 10,
    depth: 9,
    height: 6.5,
    color: '#d9e3cf',
    accentColor: '#8c442b',
    kind: 'house',
    facing: Math.PI,
  },
  {
    id: 'mishra_house',
    name: 'Mishra Bhawan',
    district: 'residential',
    x: -44,
    z: 30,
    width: 10,
    depth: 9,
    height: 6.4,
    color: '#ecd1b5',
    accentColor: '#3f7d58',
    kind: 'house',
    facing: Math.PI / 2,
  },
  {
    id: 'patel_house',
    name: 'Patel Sadan',
    district: 'residential',
    x: 28,
    z: 52,
    width: 10,
    depth: 9,
    height: 6.6,
    color: '#d9b58f',
    accentColor: '#4c5c78',
    kind: 'house',
    facing: -Math.PI / 2,
  },

  // HIGHWAY (NH-19)
  {
    id: 'bharat_petrol',
    name: 'Braj Fuel Station',
    district: 'highway',
    x: 48,
    z: -74,
    width: 14,
    depth: 10,
    height: 6,
    color: '#f2f0ea',
    accentColor: '#1f5ea8',
    kind: 'petrol_station',
    signText: 'भारत पेट्रोल पंप · FUEL',
    facing: 0,
  },
  {
    id: 'shere_punjab_dhaba',
    name: 'Sher-e-Punjab Dhaba',
    district: 'highway',
    x: -36,
    z: -74,
    width: 13,
    depth: 10,
    height: 5.2,
    color: '#c97a40',
    accentColor: '#d93829',
    kind: 'dhaba',
    signText: 'शेर-ए-पंजाब ढाबा · DHABA',
    facing: 0,
  },

  // COUNTRYSIDE
  {
    id: 'kisan_shed',
    name: 'Braj Kisan Farm Shed',
    district: 'countryside',
    x: 84,
    z: 44,
    width: 9,
    depth: 8,
    height: 4.5,
    color: '#b89467',
    accentColor: '#56783c',
    kind: 'farm_shed',
    signText: 'किसान भंडार · FARM',
    facing: -Math.PI / 2,
  },
  // BHAU COMPOUND & TOWN GROUNDS
  {
    id: 'bhau_haveli',
    name: 'Mahendra Bhau Haveli',
    district: 'old_town',
    x: -72,
    z: -48,
    width: 14,
    depth: 12,
    height: 10.5,
    color: '#3f3532',
    accentColor: '#e0a943',
    kind: 'haveli',
    signText: 'भाऊ कोठी · BHAU HAVELI',
    facing: Math.PI / 4,
  },
  {
    id: 'bhau_warehouse',
    name: 'Bhau Old Town Godown',
    district: 'old_town',
    x: -64,
    z: -20,
    width: 10,
    depth: 8,
    height: 5.5,
    color: '#5b5652',
    accentColor: '#a83328',
    kind: 'repair_shop',
    signText: 'गोदाम · PRIVATE GODOWN',
    facing: Math.PI / 2,
  },
  {
    id: 'yamuna_ghat_pavilion',
    name: 'Yamuna Ghat Mandap',
    district: 'countryside',
    x: 103,
    z: -18,
    width: 8,
    depth: 8,
    height: 5.5,
    color: '#d99e6b',
    accentColor: '#f2c14e',
    kind: 'temple',
    signText: 'यमुना घाट · YAMUNA GHAT',
    facing: -Math.PI / 2,
  },
  {
    id: 'braj_maidan_pavilion',
    name: 'Braj Maidan Sports Club',
    district: 'residential',
    x: 26,
    z: 32,
    width: 8,
    depth: 6,
    height: 4.4,
    color: '#dce2cf',
    accentColor: '#d9623b',
    kind: 'house',
    signText: 'ब्रज मैदान · SPORTS GROUND',
    facing: -Math.PI / 2,
  },
];

export const BUILDINGS: BuildingCollider[] = [
  ...CORE_BUILDINGS,
  ...REGIONAL_BUILDINGS,
];

export const NPCS: NpcDefinition[] = [
  {
    id: 'chacha_ram',
    name: 'Chacha Ram',
    hindiRole: 'Chaiwala · चायवाला',
    district: 'old_town',
    x: -6.8,
    z: 14,
    yaw: -Math.PI / 2,
    behavior: 'working',
    outfitColor: '#f2e8cf',
    secondaryColor: '#a65329',
    hasTurban: true,
    dialogue: {
      greeting: 'Arre beta! Subah-subah Brajpur mein swagat hai. Ek garma-garam kulhad chai ho jaaye?',
      lines: [
        'Purana Shahar abhi jag raha hai. Mandir ki ghanti suni? Subah ka mahaul hi alag hota hai.',
        'Gupta Ji kirana dukaan pe kisi bharosemand ladke ko dhoond rahe the delivery ke liye.',
      ],
      farewell: 'Chalo, apna khayal rakhna beta. Koi kaam ho toh tapri pe aa jaana!',
    },
  },
  {
    id: 'lala_gupta',
    name: 'Lala Gupta',
    hindiRole: 'Kirana Shopkeeper · किराना व्यापारी',
    district: 'old_town',
    x: -18.5,
    z: -12,
    yaw: Math.PI / 2,
    behavior: 'working',
    outfitColor: '#ede0c8',
    secondaryColor: '#c76828',
    isShopkeeper: true,
    dialogue: {
      greeting: 'Namaste ji! Gupta Kirana Store mein aapka swagat hai. Rashan, peda ya chai — sab milega!',
      lines: [
        'Aaj Shastri Nagar se Sharma Ji ka bada order aaya hai. Time pe pahuncha doge toh achha inaam milega.',
        'Dukaan se kuch khareedna ho toh neeche Shop button dabao!',
      ],
      farewell: 'Dhanyavaad bhai! Samay par aate rehna.',
    },
  },
  {
    id: 'pandit_ramesh',
    name: 'Pandit Ramesh',
    hindiRole: 'Mandir Pujari · पुजारी जी',
    district: 'old_town',
    x: 0,
    z: -19.2,
    yaw: 0,
    behavior: 'idle',
    outfitColor: '#f48c25',
    secondaryColor: '#fff5e1',
    dialogue: {
      greeting: 'Radhe Radhe! Shri Krishna Mandir ke darshan karne aaye ho?',
      lines: [
        'Yeh mandir Mathura ke sabse purane laal patthar se bana hai. Shaam ki aarti zaroor dekhna.',
        'Mehnat aur imaandari se kaam karo, poora shahar tumhara saath dega.',
      ],
      farewell: 'Radhe Radhe! Shubh yatra.',
    },
  },
  {
    id: 'sharma_ji',
    name: 'Sharma Ji',
    hindiRole: 'Retired Masterji · शास्त्री नगर',
    district: 'residential',
    x: -36,
    z: 45.5,
    yaw: 0,
    behavior: 'standing',
    outfitColor: '#d9d4c7',
    secondaryColor: '#355c7d',
    dialogue: {
      greeting: 'Aao beta, aao! Shastri Nagar ka yeh mohalla bada shaant aur pyaara hai.',
      lines: [
        'Gupta Ji ke yahan se saman laaye ho? Bahut badiya, aaj ghar pe mehmaan aa rahe hain.',
        'Agar chalte-chalte thak jao toh Vishwakarma Auto Works se apni bike le lena.',
      ],
      farewell: 'Jeete raho beta! Agli baar chai pe rukna.',
    },
  },
  {
    id: 'mechanic_raju',
    name: 'Mechanic Raju',
    hindiRole: 'Bike Ustad · मैकेनिक',
    district: 'market',
    x: 39.5,
    z: -16,
    yaw: -Math.PI / 2,
    behavior: 'working',
    outfitColor: '#2c5f8a',
    secondaryColor: '#d97b29',
    isMechanic: true,
    isShopkeeper: true,
    dialogue: {
      greeting: 'Oye hero! Kya haal hai? Yeh Rajdoot 350 dekhi? Ekdum kadak engine banaya hai!',
      lines: [
        'Chaabi le lo aur chala ke dekho. Brajpur ki sadkon pe iski dug-dug alag hi chalti hai.',
        'Tuning ya naya Cruiser chahiye toh mere workshop se upgrade karwa lena!',
      ],
      farewell: 'Chalo, race de ke nikal jao! Helmet aur balance ka dhyan rakhna.',
    },
  },
  {
    id: 'meera_didi',
    name: 'Meera Didi',
    hindiRole: 'Sabzi Vendor · सब्ज़ी विक्रेता',
    district: 'market',
    x: 42,
    z: 14,
    yaw: -Math.PI / 2,
    behavior: 'working',
    outfitColor: '#c93b5b',
    secondaryColor: '#f2b830',
    isFemale: true,
    dialogue: {
      greeting: 'Taaza sabzi le lo bhaiya! Khet se subah hi aayi hai gobhi aur tamatar!',
      lines: [
        'Bada Bazaar mein dopahar ko bheed badh jaati hai, aur shaam ko lights jalne ke baad toh mela lagta hai.',
        'Highway ke paar kisanon se masala laane ka kaam mile toh achhe paise milte hain.',
      ],
      farewell: 'Achha bhaiya, phir aana taaza sabzi lene!',
    },
  },
  {
    id: 'sardar_harpreet',
    name: 'Harpreet Paaji',
    hindiRole: 'Dhaba Owner · ढाबा मालिक',
    district: 'highway',
    x: -36,
    z: -67.5,
    yaw: 0,
    behavior: 'working',
    outfitColor: '#2b6b4f',
    secondaryColor: '#e69f24',
    hasTurban: true,
    dialogue: {
      greeting: 'Sat Sri Akal yaara! Sher-e-Punjab Dhaba pe highway ka sabse badhiya tadka milta hai!',
      lines: [
        'NH-19 pe Agra aur Delhi ke musafir rukte hain. Par aaj ek grahak petrol pump ke paas bhatak gaya lagta hai.',
        'Agar tum Kisan Farm se taaza sarson aur masale Bada Bazaar pahuncha do, toh naya chapter khul jayega!',
      ],
      farewell: 'Chak de phatte! Makhan maarke dal fry taiyar hai jab bhi aao!',
    },
  },
  {
    id: 'traveler_kabir',
    name: 'Kabir',
    hindiRole: 'Lost Traveler · मुसाफिर',
    district: 'countryside',
    x: 74,
    z: -42,
    yaw: -Math.PI * 0.75,
    behavior: 'walking',
    outfitColor: '#487094',
    secondaryColor: '#e0c9a6',
    patrolRadius: 3.5,
    dialogue: {
      greeting: 'Thank God koi mila! Bhai sahab, main Agra se Mathura aa raha tha aur rasta bhatak gaya.',
      lines: [
        'Petrol pump ke paas kisi ne bataya ki Sher-e-Punjab Dhaba paas mein hai, par yeh sarson ke khet aa gaye!',
        'Agar aap mujhe Dhaba ka rasta dikha dein toh bahut meharbani hogi!',
      ],
      farewell: 'Shukriya bhai! Aapne aaj badi madad kar di.',
    },
  },
  // Ambient townsfolk & street life
  {
    id: 'walker_1',
    name: 'Rohan',
    hindiRole: 'Local Student',
    district: 'old_town',
    x: -6.8,
    z: -6,
    yaw: 0,
    behavior: 'walking',
    outfitColor: '#4a7c9b',
    secondaryColor: '#f0e6d2',
    waypoints: [
      { x: -6.8, z: -6 },
      { x: -6.8, z: -17 },
      { x: 6.8, z: -17 },
      { x: 6.8, z: -5.2 },
    ],
    dialogue: {
      greeting: 'Namaste bhai! Aaj mausam mast hai na?',
      lines: ['Main mandir ke paas books aur chai lene ja raha hoon.'],
      farewell: 'Milte hain baad mein!',
    },
  },
  {
    id: 'walker_2',
    name: 'Sunita Ji',
    hindiRole: 'Shastri Nagar Resident',
    district: 'residential',
    x: -24,
    z: 46.8,
    yaw: Math.PI / 2,
    behavior: 'walking',
    outfitColor: '#d46a4c',
    secondaryColor: '#f7d060',
    isFemale: true,
    waypoints: [
      { x: -24, z: 46.8 },
      { x: -6, z: 46.8 },
      { x: -6, z: 37.3 },
      { x: -24, z: 37.3 },
    ],
    dialogue: {
      greeting: 'Namaste beta! Park ke paas walk kar rahi thi.',
      lines: ['Mohalle mein sab theek chal raha hai.'],
      farewell: 'Khush raho!',
    },
  },
  {
    id: 'ramu_kaka',
    name: 'Ramu Kaka',
    hindiRole: 'Old Town Elder · बुज़ुर्ग',
    district: 'old_town',
    x: -6.8,
    z: -14.8,
    yaw: -Math.PI / 2,
    behavior: 'talking',
    outfitColor: '#ece4d2',
    secondaryColor: '#b36b32',
    hasTurban: true,
    dialogue: {
      greeting: 'Arre beta! Kamlesh aur main mandir ki aarti aur bazaar ki baatein kar rahe the.',
      lines: ['Brajpur ki galiyon mein subah ki dhoop aur sham ki ghantiyan dil khush kar deti hain.'],
      farewell: 'Sada khush raho beta!',
    },
  },
  {
    id: 'kamlesh_ji',
    name: 'Kamlesh Ji',
    hindiRole: 'Town Shopper · मोहल्ला निवासी',
    district: 'old_town',
    x: -5.3,
    z: -14.8,
    yaw: Math.PI / 2,
    behavior: 'talking',
    outfitColor: '#486d57',
    secondaryColor: '#d9c8ae',
    dialogue: {
      greeting: 'Namaste bhai! Brajwasi Peda Bhandar ke pede ekdum taaza bane hain aaj.',
      lines: ['Bada Bazaar mein kaafi ronaq hai aajkal.'],
      farewell: 'Chalte hain bhai, phir milenge!',
    },
  },
  {
    id: 'ananya_bazaar',
    name: 'Ananya',
    hindiRole: 'Bazaar Shopper · खरीदार',
    district: 'market',
    x: 14,
    z: -5.0,
    yaw: -Math.PI / 2,
    behavior: 'walking',
    outfitColor: '#2d7a78',
    secondaryColor: '#f3b749',
    isFemale: true,
    waypoints: [
      { x: 14, z: -5.0 },
      { x: 30.8, z: -5.0 },
      { x: 30.8, z: 5.0 },
      { x: 14, z: 5.0 },
    ],
    dialogue: {
      greeting: 'Hi! Bada Bazaar mein aaj Sharma Vastralaya aur Mandi dono mein badi bheed hai.',
      lines: ['Evening lights on hone ke baad poori market golden lagti hai!'],
      farewell: 'See you around!',
    },
  },
  {
    id: 'mohit_oldtown',
    name: 'Mohit',
    hindiRole: 'Delivery Runner · डिलीवरी',
    district: 'old_town',
    x: -17.2,
    z: -20,
    yaw: 0,
    behavior: 'walking',
    outfitColor: '#c95c38',
    secondaryColor: '#374857',
    waypoints: [
      { x: -17.2, z: -20 },
      { x: -17.2, z: 18 },
      { x: -17.2, z: -5 },
    ],
    dialogue: {
      greeting: 'Arre bhai, full speed mein kaam chal raha hai aaj!',
      lines: ['Purane shahar ki galiyon mein paidal ghoomna sabse aasaan hai.'],
      farewell: 'Milte hain naye order pe!',
    },
  },
  {
    id: 'bhau_singh',
    name: 'Mahendra "Bhau" Singh',
    hindiRole: 'Purana Shahar Don · महेंद्र "भाऊ" सिंह',
    district: 'old_town',
    x: -64,
    z: -42,
    yaw: Math.PI / 4,
    behavior: 'standing',
    outfitColor: '#1b1821',
    secondaryColor: '#e5b449',
    isVillain: true,
    hasGoldAccessories: true,
    dialogue: {
      greeting: 'Purana Shahar mein har patta meri marzi se hilta hai, chhote.',
      lines: ['Apne baap ki tarah zid chhod de, warna Brajpur mein jagah nahi milegi.'],
      farewell: 'Yeh aakhri warning thi.',
    },
  },
  {
    id: 'kaalia_henchman',
    name: 'Kaalia',
    hindiRole: 'Bhau Enforcer · भाऊ का आदमी',
    district: 'old_town',
    x: -9.5,
    z: 16.5,
    yaw: Math.PI / 3,
    behavior: 'idle',
    outfitColor: '#2c272e',
    secondaryColor: '#9c2d23',
    isVillain: true,
    dialogue: {
      greeting: 'Chacha, aaj ka hafta double lagega. Bhau ka hukum hai!',
      lines: ['Raaste se hat ja ladke, warna hisaab yahin chukta hoga.'],
      farewell: 'Bhau ko sab batana padega!',
    },
  },
  {
    id: 'sher_singh',
    name: 'Sher Singh',
    hindiRole: 'Bhau Chief Lieutenant · शेर सिंह',
    district: 'old_town',
    x: -12,
    z: -24,
    yaw: 0,
    behavior: 'standing',
    outfitColor: '#202229',
    secondaryColor: '#c9883b',
    isVillain: true,
    hasGoldAccessories: true,
    dialogue: {
      greeting: 'Chowk khali kar do! Sher Singh ke saamne koi khada nahi reh sakta.',
      lines: ['Tera bhaai aur chacha sab dekh rahe hain—aaj khel khatam!'],
      farewell: 'Bhau... yeh log ek ho gaye...',
    },
  },
  {
    id: 'kisan_raghav',
    name: 'Raghav Kaka',
    hindiRole: 'Village Elder & Father’s Friend · राघव काका',
    district: 'countryside',
    x: 78,
    z: 42,
    yaw: -Math.PI / 2,
    behavior: 'standing',
    outfitColor: '#b88c5a',
    secondaryColor: '#d97828',
    hasTurban: true,
    dialogue: {
      greeting: 'Arre beta! Tumhe dekh kar tumhare pitaaji ki yaad taaza ho gayi.',
      lines: ['Bhau ne unki zameen aur kagazat hadapne ke liye unhe shahar chhodne par majboor kiya tha.'],
      farewell: 'Sachai ki jeet hogi beta, hum sab tumhare saath hain.',
    },
  },
  {
    id: 'highway_courier',
    name: 'Bhau Courier',
    hindiRole: 'Smuggler Runner · तस्कर',
    district: 'highway',
    x: 64,
    z: -56,
    yaw: -Math.PI / 2,
    behavior: 'idle',
    outfitColor: '#2a2e36',
    secondaryColor: '#c75a29',
    isVillain: true,
    dialogue: {
      greeting: 'Maal Bhau ke godam ja raha hai—peeche mat aana!',
      lines: ['Yeh crates wapas nahi milenge!'],
      farewell: 'Bhaago yahan se!',
    },
  },
  {
    id: 'raju_thugs',
    name: 'Garage Vandals',
    hindiRole: 'Bhau’s Gang · गुंडे',
    district: 'market',
    x: 41,
    z: -12,
    yaw: -Math.PI / 2,
    behavior: 'idle',
    outfitColor: '#302b33',
    secondaryColor: '#a63829',
    isVillain: true,
    dialogue: {
      greeting: 'Raju mechanic, aaj teri workshop ki chaabi Bhau ke paas jayegi!',
      lines: ['Bike tuning band kar aur hafta nikal!'],
      farewell: 'Arey bhaago, yeh ladka toh bhaari pad gaya!',
    },
  },
  {
    id: 'tapri_customer_brijesh',
    name: 'Brijesh',
    hindiRole: 'Chai Regular · टपरी ग्राहक',
    district: 'old_town',
    x: -7.24,
    z: 14.2,
    yaw: Math.PI / 2,
    behavior: 'standing',
    outfitColor: '#3f6e78',
    secondaryColor: '#e5d4b3',
    dialogue: {
      greeting: 'Arre bhai! Chacha ki adrak wali chai bina subah shuru hi nahi hoti.',
      lines: ['Shaam hote hi yahan poora mohalla ikattha ho jaata hai.'],
      farewell: 'Chalo bhai, tum bhi ek kulhad zaroor peena!',
    },
  },
  {
    id: 'bench_rekha',
    name: 'Rekha Ji',
    hindiRole: 'Shastri Resident · विश्राम',
    district: 'old_town',
    x: -6.8,
    z: -5.0,
    yaw: Math.PI / 2,
    behavior: 'idle',
    outfitColor: '#b34b62',
    secondaryColor: '#f2c14e',
    isFemale: true,
    dialogue: {
      greeting: 'Namaste beta! Bazaar se lautkar thodi der bench par susta rahi hoon.',
      lines: ['Gupta Ji ki dukaan pe taaza dal aur chawal mil jaata hai.'],
      farewell: 'Dhyan se chalna beta!',
    },
  },
  {
    id: 'bazaar_shopper_kavita',
    name: 'Kavita',
    hindiRole: 'Market Shopper · खरीदार',
    district: 'market',
    x: 20.5,
    z: -5.0,
    yaw: Math.PI / 2,
    behavior: 'walking',
    outfitColor: '#7a4988',
    secondaryColor: '#f3d078',
    isFemale: true,
    waypoints: [
      { x: 20.5, z: -5.0 },
      { x: 32.0, z: -5.0 },
      { x: 32.0, z: 4.8 },
      { x: 20.5, z: 4.8 },
    ],
    dialogue: {
      greeting: 'Namaste! Bada Bazaar se ghar ka saman aur masale lekar aa rahi hoon.',
      lines: ['Meera Didi ke yahan aaj sabziyan ekdum taaza aayi hain.'],
      farewell: 'Achha chalti hoon, phir milenge!',
    },
  },
  {
    id: 'bus_waiter_dinesh',
    name: 'Dinesh',
    hindiRole: 'Commuter · यात्री',
    district: 'market',
    x: 16.3,
    z: -5.0,
    yaw: 0,
    behavior: 'standing',
    outfitColor: '#36587a',
    secondaryColor: '#c9b89c',
    dialogue: {
      greeting: 'Arre bhai! Vrindavan jaane wali bus ya auto ka intezaar kar raha hoon.',
      lines: ['Raju mechanic ke yahan hamesha bheed rehti hai—har bike theek kar dete hain.'],
      farewell: 'Bus aati hi hogi, chalo phir milte hain!',
    },
  },
  ...REGIONAL_NPCS,
];

export const LANDMARKS: LandmarkMarker[] = [
  { id: 'lm_temple', label: 'Mandir', district: 'old_town', x: 0, z: -28 },
  { id: 'lm_kirana', label: 'Kirana', district: 'old_town', x: -24, z: -12 },
  { id: 'lm_chai', label: 'Chai', district: 'old_town', x: -4, z: 14 },
  { id: 'lm_bhau_haveli', label: 'Bhau Haveli', district: 'old_town', x: -72, z: -48 },
  { id: 'lm_warehouse', label: 'Godown', district: 'old_town', x: -64, z: -20 },
  { id: 'lm_repair', label: 'Auto Works', district: 'market', x: 46, z: -16 },
  { id: 'lm_mandi', label: 'Mandi', district: 'market', x: 48, z: 14 },
  { id: 'lm_maidan', label: 'Braj Maidan', district: 'residential', x: 18, z: 32 },
  { id: 'lm_sharma', label: 'Sharma Ji', district: 'residential', x: -36, z: 52 },
  { id: 'lm_petrol', label: 'Petrol', district: 'highway', x: 48, z: -74 },
  { id: 'lm_dhaba', label: 'Dhaba', district: 'highway', x: -36, z: -74 },
  { id: 'lm_ghat', label: 'Vishram Ghat', district: 'countryside', x: 103, z: -18 },
  { id: 'lm_farm', label: 'Farm', district: 'countryside', x: 84, z: 44 },
  ...REGIONAL_LANDMARKS,
];

export const PHOTO_LANDMARKS = [
  { id: 'photo_mandir', name: 'Shri Krishna Mandir', x: 0, z: -28, radius: 18 },
  { id: 'photo_ghat', name: 'Vishram Ghat Mandap', x: 103, z: -18, radius: 18 },
  { id: 'photo_haveli', name: 'Braj Heritage Haveli', x: -28, z: 12, radius: 18 },
  { id: 'photo_prem_mandir', name: 'Prem Mandir Vrindavan', x: -96, z: -260, radius: 26 },
  { id: 'photo_kusum_sarovar', name: 'Kusum Sarovar Govardhan', x: -360, z: -195, radius: 28 },
  { id: 'photo_raman_reti', name: 'Raman Reti Gokul', x: 340, z: -120, radius: 24 },
] as const;

export const MOTORCYCLE_SPAWN = {
  x: 33,
  y: 0,
  z: -14,
  yaw: -Math.PI / 2,
};

export const TRACTOR_SPAWN = {
  x: 64,
  y: 0,
  z: 24,
  yaw: 0.14,
};

export const CRATE_PICKUP_POS = {
  x: 78,
  z: 44,
};

export const PETROL_CLUE_POS = {
  x: 48,
  z: -64,
};

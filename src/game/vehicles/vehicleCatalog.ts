import type { RegionId } from '../../config/gameConfig';
import type { TransactionRecord } from '../missions/missionLogic';

export type VehicleCategory =
  | 'two_wheeler'
  | 'three_wheeler'
  | 'four_wheeler'
  | 'water'
  | 'air';

export type EnergyType = 'fuel' | 'battery' | 'manual' | 'avgas';

export interface VehicleSpec {
  id: string;
  name: string;
  hindiName: string;
  category: VehicleCategory;
  price: number;
  freeStarter?: boolean;
  managedByLegacyController?: boolean; // rajdoot_350, chambal_cruiser, swaraj_tractor
  maxSpeedKmh: number;
  accel: number;
  turnRate: number;
  offroadGrip: number; // 0..1 hill & dirt capability
  energyType: EnergyType;
  passengerCapacity: number;
  region: RegionId;
  defaultSpawn: { x: number; z: number; yaw: number };
  defaultColor: string;
  accentColor: string;
  description: string;
  unlockHint?: string;
}

export const VEHICLE_PAINT_SWATCHES = [
  { id: 'saffron', name: 'Braj Saffron', hex: '#d9622b' },
  { id: 'peacock', name: 'Yamuna Peacock', hex: '#1e6b7b' },
  { id: 'marigold', name: 'Marigold Gold', hex: '#e3a832' },
  { id: 'ivory', name: 'Marble Ivory', hex: '#efe8d8' },
  { id: 'forest', name: 'Vrindavan Green', hex: '#2e6f40' },
  { id: 'crimson', name: 'Royal Crimson', hex: '#a82b2b' },
  { id: 'midnight', name: 'Midnight Indigo', hex: '#222b3d' },
] as const;

export const VEHICLE_CATALOG: VehicleSpec[] = [
  // Existing / Legacy Two-Wheelers & Tractor (preserved)
  {
    id: 'rajdoot_350',
    name: 'Rajdoot 350 Motorcycle',
    hindiName: 'राजदूत 350',
    category: 'two_wheeler',
    price: 0,
    freeStarter: true,
    managedByLegacyController: true,
    maxSpeedKmh: 72,
    accel: 18,
    turnRate: 2.5,
    offroadGrip: 0.72,
    energyType: 'fuel',
    passengerCapacity: 2,
    region: 'mathura',
    defaultSpawn: { x: 33, z: -14, yaw: -Math.PI / 2 },
    defaultColor: '#a82d24',
    accentColor: '#e3a849',
    description: 'Iconic classic Brajpur thumper bike parked outside Vishwakarma Auto Works.',
  },
  {
    id: 'chambal_cruiser',
    name: 'Desi Bullet 500 Cruiser',
    hindiName: 'देसी बुलेट 500',
    category: 'two_wheeler',
    price: 2200,
    managedByLegacyController: true,
    maxSpeedKmh: 92,
    accel: 22,
    turnRate: 2.4,
    offroadGrip: 0.78,
    energyType: 'fuel',
    passengerCapacity: 2,
    region: 'mathura',
    defaultSpawn: { x: 33, z: -14, yaw: -Math.PI / 2 },
    defaultColor: '#25262b',
    accentColor: '#e3b24b',
    description: 'Heavy-torque royal cruiser with brass trim and higher top speed.',
  },
  {
    id: 'swaraj_tractor',
    name: 'Braj Kisan Tractor',
    hindiName: 'किसान ट्रैक्टर',
    category: 'four_wheeler',
    price: 0,
    freeStarter: true,
    managedByLegacyController: true,
    maxSpeedKmh: 38,
    accel: 11,
    turnRate: 1.9,
    offroadGrip: 0.96,
    energyType: 'fuel',
    passengerCapacity: 2,
    region: 'mathura',
    defaultSpawn: { x: 64, z: 24, yaw: 0.14 },
    defaultColor: '#2d7a47',
    accentColor: '#e3a849',
    description: 'Sturdy farm tractor built for muddy countryside tracks and field hauling.',
  },

  // New Two-Wheelers
  {
    id: 'desi_bicycle',
    name: 'Atlas Heritage Bicycle',
    hindiName: 'देसी साइकिल',
    category: 'two_wheeler',
    price: 0,
    freeStarter: true,
    maxSpeedKmh: 26,
    accel: 11,
    turnRate: 3.1,
    offroadGrip: 0.76,
    energyType: 'manual',
    passengerCapacity: 1,
    region: 'mathura',
    defaultSpawn: { x: -16, z: 12, yaw: 0 },
    defaultColor: '#1f5e43',
    accentColor: '#d9b56a',
    description: 'Nimble zero-emission cycle ideal for Old Town lanes and Govardhan Parikrama.',
  },
  {
    id: 'braj_scooty',
    name: 'Braj Pep Scooty',
    hindiName: 'ब्रज स्कूटी',
    category: 'two_wheeler',
    price: 950,
    maxSpeedKmh: 58,
    accel: 16,
    turnRate: 3.0,
    offroadGrip: 0.65,
    energyType: 'fuel',
    passengerCapacity: 2,
    region: 'vrindavan',
    defaultSpawn: { x: -18, z: -242, yaw: 0 },
    defaultColor: '#d94e6f',
    accentColor: '#f5e8d4',
    description: 'Light step-through scooty for quick bazaar errands and Vrindavan lanes.',
  },
  {
    id: 'chetan_scooter',
    name: 'Chetak Vintage Scooter',
    hindiName: 'चेतक स्कूटर',
    category: 'two_wheeler',
    price: 1250,
    maxSpeedKmh: 64,
    accel: 16.5,
    turnRate: 2.75,
    offroadGrip: 0.7,
    energyType: 'fuel',
    passengerCapacity: 2,
    region: 'mathura',
    defaultSpawn: { x: -96, z: 96, yaw: Math.PI / 2 },
    defaultColor: '#3a757c',
    accentColor: '#ede4d3',
    description: 'Timeless steel-body family scooter with spare rear wheel and spare-fuel reserve.',
  },

  // Three-Wheelers
  {
    id: 'e_rickshaw',
    name: 'Braj Toto E-Rickshaw',
    hindiName: 'ई-रिक्शा',
    category: 'three_wheeler',
    price: 1600,
    maxSpeedKmh: 42,
    accel: 14,
    turnRate: 2.6,
    offroadGrip: 0.62,
    energyType: 'battery',
    passengerCapacity: 5,
    region: 'mathura',
    defaultSpawn: { x: -92, z: 108, yaw: Math.PI / 2 },
    defaultColor: '#1f70a8',
    accentColor: '#f2c14e',
    description: 'Quiet battery-powered passenger e-rickshaw popular around Mathura Junction & Vrindavan.',
  },
  {
    id: 'cycle_rickshaw',
    name: 'Purana Bazaar Cycle Rickshaw',
    hindiName: 'साइकिल रिक्शा',
    category: 'three_wheeler',
    price: 550,
    maxSpeedKmh: 24,
    accel: 9.5,
    turnRate: 2.8,
    offroadGrip: 0.58,
    energyType: 'manual',
    passengerCapacity: 3,
    region: 'vrindavan',
    defaultSpawn: { x: -8, z: -272, yaw: 0 },
    defaultColor: '#276b3b',
    accentColor: '#e85d35',
    description: 'Classic three-wheel pedal rickshaw with folded canopy for temple pilgrims.',
  },
  {
    id: 'auto_rickshaw',
    name: 'Braj CNG Auto-Rickshaw',
    hindiName: 'ऑटो रिक्शा',
    category: 'three_wheeler',
    price: 2100,
    maxSpeedKmh: 62,
    accel: 16,
    turnRate: 2.65,
    offroadGrip: 0.68,
    energyType: 'fuel',
    passengerCapacity: 4,
    region: 'mathura',
    defaultSpawn: { x: 64, z: -84, yaw: 0 },
    defaultColor: '#1d6b3c',
    accentColor: '#f5bd27',
    description: 'Three-wheeled yellow-green taxi workhorse linking Mathura ISBT to all Braj ghats.',
  },
  {
    id: 'heritage_hand_rickshaw',
    name: 'Heritage Haveli Hand-Cart',
    hindiName: 'विरासत ठेला रिक्शा',
    category: 'three_wheeler',
    price: 400,
    maxSpeedKmh: 18,
    accel: 8,
    turnRate: 2.9,
    offroadGrip: 0.6,
    energyType: 'manual',
    passengerCapacity: 2,
    region: 'mathura',
    defaultSpawn: { x: -21, z: 14, yaw: Math.PI / 2 },
    defaultColor: '#7a3e26',
    accentColor: '#e3a849',
    description: 'Optional heritage walking-pace carriage showcased outside Braj Heritage Haveli.',
  },

  // Four-Wheelers
  {
    id: 'maruti_hatchback',
    name: 'Braj 800 Hatchback',
    hindiName: 'हैचबैक कार',
    category: 'four_wheeler',
    price: 3400,
    maxSpeedKmh: 86,
    accel: 19,
    turnRate: 2.15,
    offroadGrip: 0.7,
    energyType: 'fuel',
    passengerCapacity: 4,
    region: 'mathura',
    defaultSpawn: { x: 64, z: -48, yaw: Math.PI },
    defaultColor: '#d9483b',
    accentColor: '#2c313a',
    description: 'Compact city hatchback easy to park in crowded bazaars and highway junctions.',
  },
  {
    id: 'ambassador_sedan',
    name: 'Kashi Heritage Sedan',
    hindiName: 'हेरिटेज सेडान',
    category: 'four_wheeler',
    price: 4600,
    maxSpeedKmh: 94,
    accel: 18,
    turnRate: 1.95,
    offroadGrip: 0.74,
    energyType: 'fuel',
    passengerCapacity: 5,
    region: 'vrindavan',
    defaultSpawn: { x: 32, z: -222, yaw: -Math.PI / 2 },
    defaultColor: '#f0ece1',
    accentColor: '#2d3748',
    description: 'Dignified steel sedan favoured for long highway journeys across Braj.',
  },
  {
    id: 'giriraj_suv',
    name: 'Giriraj 4x4 SUV',
    hindiName: 'गिरिराज 4x4 एसयूवी',
    category: 'four_wheeler',
    price: 5800,
    maxSpeedKmh: 98,
    accel: 21,
    turnRate: 2.05,
    offroadGrip: 0.98,
    energyType: 'fuel',
    passengerCapacity: 6,
    region: 'govardhan',
    defaultSpawn: { x: -222, z: -50, yaw: -Math.PI / 2 },
    defaultColor: '#2d4739',
    accentColor: '#d99a3b',
    description: 'High-clearance 4x4 built to climb Govardhan rocky ridges and monsoon crossings.',
  },
  {
    id: 'chota_haathi_van',
    name: 'Nand Dairy Mini Delivery Van',
    hindiName: 'डिलीवरी वैन',
    category: 'four_wheeler',
    price: 2900,
    maxSpeedKmh: 76,
    accel: 15,
    turnRate: 1.9,
    offroadGrip: 0.8,
    energyType: 'fuel',
    passengerCapacity: 3,
    region: 'gokul',
    defaultSpawn: { x: 248, z: 54, yaw: Math.PI / 2 },
    defaultColor: '#ece4cf',
    accentColor: '#2c6b9e',
    description: 'Sturdy mini carrier truck ideal for Gokul milk cans, flowers, and mandi crates.',
  },

  // Water
  {
    id: 'yamuna_ferry_boat',
    name: 'Yamuna Wooden Ferry Boat',
    hindiName: 'यमुना नौका',
    category: 'water',
    price: 0,
    freeStarter: true,
    maxSpeedKmh: 38,
    accel: 11,
    turnRate: 1.65,
    offroadGrip: 1.0,
    energyType: 'manual',
    passengerCapacity: 8,
    region: 'mathura',
    defaultSpawn: { x: 120, z: -18, yaw: 0 },
    defaultColor: '#7a4b2a',
    accentColor: '#e3a849',
    description: 'Buoyant wooden river boat moored along Vishram Ghat, Gokul & Keshi Ghat.',
  },

  // Air
  {
    id: 'pushpak_airplane',
    name: 'Pushpak Light Airplane',
    hindiName: 'पुष्पक विमान',
    category: 'air',
    price: 7500,
    maxSpeedKmh: 165,
    accel: 24,
    turnRate: 1.4,
    offroadGrip: 0.75,
    energyType: 'avgas',
    passengerCapacity: 4,
    region: 'gokul',
    defaultSpawn: { x: 372, z: 165, yaw: Math.PI / 2 },
    defaultColor: '#f5efe4',
    accentColor: '#d9532b',
    description: 'Two-seat propeller aircraft stationed at Braj Gokul Airstrip. Gain speed on the runway to lift off!',
  },
  {
    id: 'braj_helicopter',
    name: 'Braj Darshan Helicopter',
    hindiName: 'ब्रज हेलीकॉप्टर',
    category: 'air',
    price: 9200,
    maxSpeedKmh: 148,
    accel: 22,
    turnRate: 2.1,
    offroadGrip: 1.0,
    energyType: 'avgas',
    passengerCapacity: 5,
    region: 'govardhan',
    defaultSpawn: { x: -240, z: 165, yaw: 0 },
    defaultColor: '#1f4e78',
    accentColor: '#f2c14e',
    description: 'Vertical takeoff rotorcraft stationed at Govardhan Helipad for aerial parikrama & sky patrol.',
  },
];

export const FLEET_VEHICLE_SPECS = VEHICLE_CATALOG.filter(
  (v) => !v.managedByLegacyController,
);

export function getVehicleSpec(vehicleId: string): VehicleSpec | undefined {
  return VEHICLE_CATALOG.find((v) => v.id === vehicleId);
}

export function isVehicleUnlocked(vehicleId: string, ownedVehicles: string[]): boolean {
  const spec = getVehicleSpec(vehicleId);
  if (!spec) return false;
  if (spec.freeStarter) return true;
  return ownedVehicles.includes(vehicleId);
}

export function purchaseVehicleFromCatalog(params: {
  vehicleId: string;
  wallet: number;
  ownedVehicles: string[];
  worldTimeLabel: string;
}): {
  ok: boolean;
  reason?: string;
  newWallet: number;
  newOwnedVehicles: string[];
  transaction: TransactionRecord | null;
} {
  const spec = getVehicleSpec(params.vehicleId);
  if (!spec) {
    return {
      ok: false,
      reason: 'Vehicle not found in Braj Motors catalog.',
      newWallet: params.wallet,
      newOwnedVehicles: params.ownedVehicles,
      transaction: null,
    };
  }
  if (isVehicleUnlocked(spec.id, params.ownedVehicles)) {
    return {
      ok: false,
      reason: `${spec.name} is already unlocked in your garage.`,
      newWallet: params.wallet,
      newOwnedVehicles: params.ownedVehicles,
      transaction: null,
    };
  }
  if (params.wallet < spec.price) {
    return {
      ok: false,
      reason: `Need ₹${spec.price.toLocaleString('en-IN')} (you have ₹${params.wallet.toLocaleString('en-IN')}).`,
      newWallet: params.wallet,
      newOwnedVehicles: params.ownedVehicles,
      transaction: null,
    };
  }

  const newWallet = params.wallet - spec.price;
  return {
    ok: true,
    newWallet,
    newOwnedVehicles: [...params.ownedVehicles, spec.id],
    transaction: {
      id: `tx_veh_${spec.id}_${Date.now()}`,
      timestamp: params.worldTimeLabel,
      title: `Showroom: ${spec.name}`,
      amount: -spec.price,
      balanceAfter: newWallet,
    },
  };
}

export function paintVehicleColor(
  vehicleColors: Record<string, string>,
  vehicleId: string,
  colorHex: string,
): Record<string, string> {
  return {
    ...vehicleColors,
    [vehicleId]: colorHex,
  };
}

export function repairOrRefuelVehicle(params: {
  vehicleId: string;
  wallet: number;
  vehicleHealth: Record<string, number>;
  vehicleEnergy: Record<string, number>;
  freeStation?: boolean;
}): {
  ok: boolean;
  reason?: string;
  cost: number;
  newWallet: number;
  newHealth: Record<string, number>;
  newEnergy: Record<string, number>;
} {
  const cost = params.freeStation ? 35 : 60;
  if (params.wallet < cost) {
    return {
      ok: false,
      reason: `Need ₹${cost} for service & fuel.`,
      cost: 0,
      newWallet: params.wallet,
      newHealth: params.vehicleHealth,
      newEnergy: params.vehicleEnergy,
    };
  }
  return {
    ok: true,
    cost,
    newWallet: params.wallet - cost,
    newHealth: { ...params.vehicleHealth, [params.vehicleId]: 100 },
    newEnergy: { ...params.vehicleEnergy, [params.vehicleId]: 100 },
  };
}

export function calculateTravelRoute(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
): { distanceMeters: number; estimatedMinutes: number; bearingLabel: string } {
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  const distanceMeters = Math.round(Math.hypot(dx, dz));
  const estimatedMinutes = Math.max(1, Math.round(distanceMeters / 160));
  const angle = (Math.atan2(dx, -dz) * 180) / Math.PI;
  const norm = ((angle % 360) + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const bearingLabel = dirs[Math.round(norm / 45) % 8];
  return { distanceMeters, estimatedMinutes, bearingLabel };
}

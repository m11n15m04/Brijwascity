import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VEHICLE_CATALOG,
  calculateTravelRoute,
  isVehicleUnlocked,
  paintVehicleColor,
  purchaseVehicleFromCatalog,
  repairOrRefuelVehicle,
} from './vehicleCatalog';

test('vehicle catalog exposes all 17 vehicles and starter unlock flags', () => {
  assert.equal(VEHICLE_CATALOG.length, 17);
  assert.equal(isVehicleUnlocked('rajdoot_350', []), true);
  assert.equal(isVehicleUnlocked('desi_bicycle', []), true);
  assert.equal(isVehicleUnlocked('yamuna_ferry_boat', []), true);
  assert.equal(isVehicleUnlocked('braj_scooty', []), false);
  assert.equal(isVehicleUnlocked('braj_scooty', ['braj_scooty']), true);
});

test('showroom purchase validates balance, ownership, and transactions', () => {
  const poor = purchaseVehicleFromCatalog({
    vehicleId: 'giriraj_suv',
    wallet: 1500,
    ownedVehicles: [],
    worldTimeLabel: '10:00 AM',
  });
  assert.equal(poor.ok, false);
  assert.equal(poor.newWallet, 1500);

  const ok = purchaseVehicleFromCatalog({
    vehicleId: 'braj_scooty',
    wallet: 1500,
    ownedVehicles: [],
    worldTimeLabel: '10:05 AM',
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.newWallet, 550);
  assert.deepEqual(ok.newOwnedVehicles, ['braj_scooty']);
  assert.equal(ok.transaction?.amount, -950);

  const dup = purchaseVehicleFromCatalog({
    vehicleId: 'braj_scooty',
    wallet: 5000,
    ownedVehicles: ok.newOwnedVehicles,
    worldTimeLabel: '10:10 AM',
  });
  assert.equal(dup.ok, false);
});

test('custom paint, service/refuel, and route distance calculations behave accurately', () => {
  const painted = paintVehicleColor({ rajdoot_350: '#a82d24' }, 'braj_scooty', '#1e6b7b');
  assert.equal(painted.braj_scooty, '#1e6b7b');
  assert.equal(painted.rajdoot_350, '#a82d24');

  const serviced = repairOrRefuelVehicle({
    vehicleId: 'braj_scooty',
    wallet: 200,
    vehicleHealth: { braj_scooty: 50 },
    vehicleEnergy: { braj_scooty: 25 },
  });
  assert.equal(serviced.ok, true);
  assert.equal(serviced.cost, 60);
  assert.equal(serviced.newWallet, 140);
  assert.equal(serviced.newHealth.braj_scooty, 100);
  assert.equal(serviced.newEnergy.braj_scooty, 100);

  const stationRefuel = repairOrRefuelVehicle({
    vehicleId: 'braj_scooty',
    wallet: 40,
    vehicleHealth: {},
    vehicleEnergy: { braj_scooty: 10 },
    freeStation: true,
  });
  assert.equal(stationRefuel.ok, true);
  assert.equal(stationRefuel.cost, 35);

  const route = calculateTravelRoute(0, 0, 0, -320);
  assert.equal(route.distanceMeters, 320);
  assert.equal(route.bearingLabel, 'N');
  assert.equal(route.estimatedMinutes, 2);
});

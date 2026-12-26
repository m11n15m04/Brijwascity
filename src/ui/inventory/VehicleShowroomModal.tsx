import React, { useState } from 'react';
import { Car, Fuel, PaintBucket, Plane, Ship, Sparkles, Wrench, X } from 'lucide-react';
import { REGION_LABELS } from '../../config/gameConfig';
import {
  isVehicleUnlocked,
  VEHICLE_CATALOG,
  VEHICLE_PAINT_SWATCHES,
  type VehicleCategory,
} from '../../game/vehicles/vehicleCatalog';
import { useGameStore } from '../../store/gameStore';

type FilterTab = 'all' | VehicleCategory;

export const VehicleShowroomModal: React.FC = () => {
  const showroomOpen = useGameStore((s) => s.showroomOpen);
  const setShowroomOpen = useGameStore((s) => s.setShowroomOpen);
  const wallet = useGameStore((s) => s.wallet);
  const ownedVehicles = useGameStore((s) => s.ownedVehicles);
  const vehicleColors = useGameStore((s) => s.vehicleColors);
  const vehicleEnergy = useGameStore((s) => s.vehicleEnergy);
  const buyShowroomVehicle = useGameStore((s) => s.buyShowroomVehicle);
  const paintVehicle = useGameStore((s) => s.paintVehicle);
  const refuelRepairVehicle = useGameStore((s) => s.refuelRepairVehicle);
  const summonFleetVehicle = useGameStore((s) => s.summonFleetVehicle);

  const [tab, setTab] = useState<FilterTab>('all');

  if (!showroomOpen) return null;

  const filtered =
    tab === 'all' ? VEHICLE_CATALOG : VEHICLE_CATALOG.filter((v) => v.category === tab);

  const tabs: Array<{ id: FilterTab; label: string }> = [
    { id: 'all', label: `All (${VEHICLE_CATALOG.length})` },
    { id: 'two_wheeler', label: '2-Wheelers' },
    { id: 'three_wheeler', label: '3-Wheelers' },
    { id: 'four_wheeler', label: 'Cars & Vans' },
    { id: 'water', label: 'Yamuna Boats' },
    { id: 'air', label: 'Airfield & Heli' },
  ];

  return (
    <div
      data-testid="vehicle-showroom-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-3 sm:p-5 pointer-events-auto"
    >
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-[#e3a849]/50 bg-[#17110c] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e3a849]/25 bg-[#1f160e] px-4 py-3 sm:px-6">
          <div>
            <div className="flex items-center gap-2">
              <Car className="h-5 w-5 text-[#e3a849]" />
              <h2 className="font-display text-lg sm:text-xl font-bold tracking-wide text-[#f7d894]">
                BRAJ MOTORS SHOWROOM & GARAGE
              </h2>
            </div>
            <p className="text-xs text-[#cbb89d]">
              Buy, customize paint, service & summon vehicles across Mathura, Vrindavan, Gokul & Govardhan
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-[#8ee38c]/40 bg-[#182418] px-3 py-1.5 text-right">
              <div className="text-[9px] font-bold uppercase tracking-wider text-[#9ec99e]">Balance</div>
              <div className="font-mono-num text-sm font-extrabold text-[#8ee38c]">
                ₹{wallet.toLocaleString('en-IN')}
              </div>
            </div>
            <button
              type="button"
              aria-label="Close vehicle showroom"
              onClick={() => setShowroomOpen(false)}
              className="rounded-lg border border-[#e3a849]/35 bg-[#2a2016] p-2 text-[#f5dfb6] hover:bg-[#3a2c1e]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          className="flex flex-wrap gap-1.5 border-b border-[#e3a849]/20 bg-[#1b140d] px-4 py-2.5 sm:px-6"
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-extrabold uppercase tracking-wide transition ${
                tab === t.id
                  ? 'bg-[#e3a849] text-[#1a120b]'
                  : 'border border-[#e3a849]/30 bg-[#261c12] text-[#e6d5bc] hover:bg-[#332517]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Fleet Grid */}
        <div className="grid flex-1 gap-3 overflow-y-auto p-4 sm:grid-cols-2 lg:grid-cols-3 sm:p-6">
          {filtered.map((spec) => {
            const unlocked = isVehicleUnlocked(spec.id, ownedVehicles);
            const currentPaint = vehicleColors[spec.id] ?? spec.defaultColor;
            const energy = vehicleEnergy[spec.id] ?? 100;
            const CategoryIcon =
              spec.category === 'water' ? Ship : spec.category === 'air' ? Plane : Car;

            return (
              <div
                key={spec.id}
                data-testid={`showroom-card-${spec.id}`}
                className={`flex flex-col justify-between rounded-xl border p-3.5 transition ${
                  unlocked
                    ? 'border-[#e3a849]/45 bg-[#221911]'
                    : 'border-[#e3a849]/20 bg-[#1a130d]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#6ad1e3]">
                        <CategoryIcon className="h-3.5 w-3.5" />
                        <span>{REGION_LABELS[spec.region].name}</span>
                        <span>· {spec.energyType.toUpperCase()}</span>
                      </div>
                      <h3 className="mt-0.5 font-display text-sm font-bold text-[#fff4db]">
                        {spec.name}
                      </h3>
                      <div className="text-[11px] text-[#cbb89d]">{spec.hindiName}</div>
                    </div>
                    <span
                      style={{ backgroundColor: currentPaint }}
                      className="h-7 w-7 shrink-0 rounded-full border-2 border-white/40 shadow"
                      title="Current Paint Color"
                    />
                  </div>

                  <p className="mt-2 text-xs leading-snug text-[#dfd0b8]">{spec.description}</p>

                  {/* Stats */}
                  <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded-lg bg-[#150f0a] p-2 text-center">
                    <div>
                      <div className="text-[9px] uppercase text-[#9d8c75]">Top Speed</div>
                      <div className="font-mono-num text-xs font-bold text-[#ffd06b]">
                        {spec.maxSpeedKmh} km/h
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] uppercase text-[#9d8c75]">Hill Grip</div>
                      <div className="font-mono-num text-xs font-bold text-[#8ee38c]">
                        {Math.round(spec.offroadGrip * 100)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] uppercase text-[#9d8c75]">Seats</div>
                      <div className="font-mono-num text-xs font-bold text-[#f5dfb6]">
                        {spec.passengerCapacity}
                      </div>
                    </div>
                  </div>

                  {/* Paint Swatches (for unlocked customizable fleet vehicles) */}
                  {unlocked && !spec.managedByLegacyController && (
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-[#bfa88a]">
                        <PaintBucket className="h-3 w-3" /> Paint
                      </span>
                      <div className="flex items-center gap-1.5">
                        {VEHICLE_PAINT_SWATCHES.map((sw) => (
                          <button
                            key={sw.id}
                            type="button"
                            aria-label={`Paint ${spec.name} ${sw.name}`}
                            onClick={() => paintVehicle(spec.id, sw.hex)}
                            style={{ backgroundColor: sw.hex }}
                            className={`h-4 w-4 rounded-full border transition ${
                              currentPaint === sw.hex
                                ? 'scale-125 border-white ring-1 ring-[#e3a849]'
                                : 'border-white/30 opacity-80 hover:opacity-100'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#e3a849]/15 pt-2.5">
                  {unlocked ? (
                    <>
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#8ee38c]">
                        <Sparkles className="h-3.5 w-3.5" />
                        {spec.freeStarter ? 'Unlocked' : 'Owned'}
                        {spec.energyType !== 'manual' && ` · ${Math.round(energy)}%`}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {spec.energyType !== 'manual' && (
                          <button
                            type="button"
                            aria-label={`Service and refuel ${spec.name}`}
                            onClick={() => refuelRepairVehicle(spec.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#e3a849]/35 bg-[#2a2016] px-2 py-1 text-[11px] font-bold text-[#f5dfb6] hover:bg-[#3a2c1e]"
                            title="Repair & Refuel for ₹60"
                          >
                            <Wrench className="h-3 w-3" />
                            <Fuel className="h-3 w-3" /> ₹60
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => summonFleetVehicle(spec.id)}
                          className="rounded-md bg-[#e3a849] px-3 py-1 text-[11px] font-extrabold uppercase text-[#1a120b] hover:bg-[#f2bb61]"
                        >
                          Summon
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="font-mono-num text-sm font-extrabold text-[#ffd06b]">
                        ₹{spec.price.toLocaleString('en-IN')}
                      </span>
                      <button
                        type="button"
                        disabled={wallet < spec.price}
                        onClick={() => buyShowroomVehicle(spec.id)}
                        className={`rounded-md px-3.5 py-1 text-xs font-extrabold uppercase ${
                          wallet >= spec.price
                            ? 'bg-[#8ee38c] text-[#112111] hover:bg-[#a6f0a4]'
                            : 'bg-[#2a2118] text-[#8f7e69]'
                        }`}
                      >
                        {wallet >= spec.price ? 'Buy Vehicle' : 'Need More ₹'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

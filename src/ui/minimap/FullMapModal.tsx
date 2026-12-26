import React, { useMemo, useState } from 'react';
import { Bus, CheckCircle2, Compass, Lock, Navigation, Ship, X } from 'lucide-react';
import { REGION_LABELS, type RegionId } from '../../config/gameConfig';
import {
  BUILDINGS,
  BUS_STOPS,
  FUEL_AND_REST_POINTS,
  GHAT_FERRY_STOPS,
  LANDMARKS,
  NPCS,
  ROADS,
} from '../../config/worldData';
import { getActiveMission, getActiveSideMission } from '../../game/missions/missionManager';
import { calculateTravelRoute } from '../../game/vehicles/vehicleCatalog';
import {
  GOKUL_AIRSTRIP,
  GOVARDHAN_HILL,
  KUSUM_SAROVAR_BASIN,
  YAMUNA_BRIDGES,
  yamunaCenterX,
  yamunaHalfWidth,
} from '../../game/world/brajTerrain';
import { useGameStore } from '../../store/gameStore';

type MapFocus = 'all' | RegionId;

const MAP_VIEWS: Record<MapFocus, { label: string; viewBox: string; span: number }> = {
  all: { label: 'All Braj', viewBox: '-560 -395 1120 640', span: 1120 },
  mathura: { label: 'Mathura', viewBox: '-175 -140 340 300', span: 340 },
  vrindavan: { label: 'Vrindavan', viewBox: '-165 -380 320 265', span: 320 },
  gokul: { label: 'Gokul', viewBox: '115 -185 430 400', span: 430 },
  govardhan: { label: 'Govardhan', viewBox: '-555 -245 390 445', span: 390 },
};

const ALL_REGIONS: RegionId[] = ['mathura', 'vrindavan', 'gokul', 'govardhan'];

const ALL_VIEW_LANDMARK_IDS = new Set([
  'lm_temple',
  'lm_ghat',
  'lm_station',
  'lm_bus_stand',
  'lm_banke_bihari',
  'lm_prem_mandir',
  'lm_keshi_ghat',
  'lm_gokul_mandir',
  'lm_gokul_dairy',
  'lm_raman_reti',
  'lm_airstrip',
  'lm_daan_ghati',
  'lm_kusum_sarovar',
  'lm_gov_helipad',
]);

export const FullMapModal: React.FC = () => {
  const fullMapOpen = useGameStore((s) => s.fullMapOpen);
  const setFullMapOpen = useGameStore((s) => s.setFullMapOpen);
  const playerPos = useGameStore((s) => s.playerPos);
  const motorcyclePos = useGameStore((s) => s.motorcyclePos);
  const tractorPos = useGameStore((s) => s.tractorPos);
  const region = useGameStore((s) => s.region);
  const discoveredRegions = useGameStore((s) => s.discoveredRegions);
  const locationName = useGameStore((s) => s.locationName);
  const wallet = useGameStore((s) => s.wallet);
  const missions = useGameStore((s) => s.missions);
  const sideMissions = useGameStore((s) => s.sideMissions);
  const activeSideMissionId = useGameStore((s) => s.activeSideMissionId);
  const travelViaTransport = useGameStore((s) => s.travelViaTransport);

  const [focus, setFocus] = useState<MapFocus>('all');

  const yamunaPoints = useMemo(() => {
    const left: string[] = [];
    const right: string[] = [];
    for (let z = -420; z <= 260; z += 20) {
      const cx = yamunaCenterX(z);
      const hw = yamunaHalfWidth(z);
      left.push(`${(cx - hw).toFixed(1)},${z}`);
      right.unshift(`${(cx + hw).toFixed(1)},${z}`);
    }
    return [...left, ...right].join(' ');
  }, []);

  if (!fullMapOpen) return null;

  const active = getActiveMission(missions);
  const activeSide = getActiveSideMission(sideMissions, activeSideMissionId);
  const currentView = MAP_VIEWS[focus];
  const scaleFactor = currentView.span / 320;
  const activeRoute = active?.step.targetPos
    ? calculateTravelRoute(playerPos.x, playerPos.z, active.step.targetPos.x, active.step.targetPos.z)
    : null;

  return (
    <div
      data-testid="full-map-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-3 sm:p-5 pointer-events-auto"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-[#e3a849]/45 bg-[#19130d] p-4 sm:p-5 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e3a849]/20 pb-3">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold tracking-wide text-[#f7d894]">
              BRAJ REGION WORLD MAP · {REGION_LABELS[region].name.toUpperCase()}
            </h2>
            <p className="text-xs text-[#cbb89d]">
              Current Location: {locationName}
              {activeRoute && (
                <span className="ml-2 font-semibold text-[#ffd06b]">
                  · Objective: {activeRoute.distanceMeters}m {activeRoute.bearingLabel} (~{activeRoute.estimatedMinutes}m)
                </span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* Region Discovery Badges */}
            <div className="hidden md:flex items-center gap-1.5">
              {ALL_REGIONS.map((rid) => {
                const found = discoveredRegions.includes(rid);
                return (
                  <span
                    key={rid}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${
                      found
                        ? 'border-[#8ee38c]/40 bg-[#152417] text-[#9ff0a2]'
                        : 'border-[#e3a849]/20 bg-[#211810] text-[#8e7c66]'
                    }`}
                  >
                    {found ? <CheckCircle2 className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                    {REGION_LABELS[rid].name}
                  </span>
                );
              })}
            </div>
            <button
              type="button"
              aria-label="Close map"
              onClick={() => setFullMapOpen(false)}
              className="rounded-lg border border-[#e3a849]/30 bg-[#2a2016] p-2 text-[#f5dfb6] hover:bg-[#3a2c1e]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Region Zoom Tabs */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div role="tablist" className="flex flex-wrap gap-1.5">
            {(Object.keys(MAP_VIEWS) as MapFocus[]).map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={focus === key}
                onClick={() => setFocus(key)}
                className={`rounded-lg px-3 py-1 text-xs font-extrabold uppercase tracking-wide transition ${
                  focus === key
                    ? 'bg-[#e3a849] text-[#1a120b]'
                    : 'border border-[#e3a849]/30 bg-[#251b12] text-[#e6d5bc] hover:bg-[#332518]'
                }`}
              >
                {MAP_VIEWS[key].label}
              </button>
            ))}
          </div>
          <div className="text-[11px] font-bold text-[#8ee38c]">
            Discovered {discoveredRegions.length}/4 Braj Regions · Wallet ₹{wallet.toLocaleString('en-IN')}
          </div>
        </div>

        {/* Main Content: Map SVG + Bus/Ferry Panel */}
        <div className="mt-3 grid flex-1 gap-3 overflow-y-auto lg:grid-cols-[1.65fr_1fr]">
          {/* Vector World Map */}
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg border border-[#e3a849]/30 bg-[#241d15]">
            <svg viewBox={currentView.viewBox} className="h-full w-full select-none">
              <rect x="-700" y="-500" width="1400" height="900" fill="#241d15" />

              {/* Regional Terrain Shading */}
              <rect x="-155" y="-385" width="275" height="245" rx="14" fill="#292318" opacity="0.7" />
              <rect x="155" y="-185" width="380" height="390" rx="14" fill="#232a1b" opacity="0.65" />
              <rect x="-545" y="-235" width="365" height="430" rx="14" fill="#2c2219" opacity="0.65" />

              {/* Govardhan Hill Contours */}
              <ellipse
                cx={GOVARDHAN_HILL.centerX}
                cy={GOVARDHAN_HILL.centerZ}
                rx={GOVARDHAN_HILL.parikramaOuterR}
                ry={GOVARDHAN_HILL.parikramaOuterR}
                fill="none"
                stroke="#5b4f3d"
                strokeWidth={5}
                strokeDasharray="8 6"
              />
              <ellipse
                cx={GOVARDHAN_HILL.centerX}
                cy={GOVARDHAN_HILL.centerZ}
                rx={GOVARDHAN_HILL.radiusX}
                ry={GOVARDHAN_HILL.radiusZ}
                fill="#5e4b35"
                opacity="0.75"
              />
              <ellipse
                cx={GOVARDHAN_HILL.centerX}
                cy={GOVARDHAN_HILL.centerZ}
                rx={GOVARDHAN_HILL.radiusX * 0.6}
                ry={GOVARDHAN_HILL.radiusZ * 0.6}
                fill="#755d42"
                opacity="0.8"
              />
              <ellipse
                cx={GOVARDHAN_HILL.centerX}
                cy={GOVARDHAN_HILL.centerZ}
                rx={GOVARDHAN_HILL.radiusX * 0.28}
                ry={GOVARDHAN_HILL.radiusZ * 0.28}
                fill="#967a58"
              />

              {/* Kusum Sarovar Sacred Tank */}
              <rect
                x={KUSUM_SAROVAR_BASIN.centerX - KUSUM_SAROVAR_BASIN.halfSize}
                y={KUSUM_SAROVAR_BASIN.centerZ - KUSUM_SAROVAR_BASIN.halfSize}
                width={KUSUM_SAROVAR_BASIN.halfSize * 2}
                height={KUSUM_SAROVAR_BASIN.halfSize * 2}
                fill="#226e7d"
                stroke="#e0a96d"
                strokeWidth={2.5}
              />

              {/* Gokul Airstrip Runway */}
              <rect
                x={GOKUL_AIRSTRIP.centerX - GOKUL_AIRSTRIP.halfLenX}
                y={GOKUL_AIRSTRIP.centerZ - GOKUL_AIRSTRIP.halfWidthZ}
                width={GOKUL_AIRSTRIP.halfLenX * 2}
                height={GOKUL_AIRSTRIP.halfWidthZ * 2}
                fill="#353b45"
                stroke="#e3a849"
                strokeWidth={1.6}
              />
              <line
                x1={GOKUL_AIRSTRIP.centerX - GOKUL_AIRSTRIP.halfLenX + 10}
                y1={GOKUL_AIRSTRIP.centerZ}
                x2={GOKUL_AIRSTRIP.centerX + GOKUL_AIRSTRIP.halfLenX - 10}
                y2={GOKUL_AIRSTRIP.centerZ}
                stroke="#f5dfb6"
                strokeWidth={1.5}
                strokeDasharray="10 8"
              />

              {/* Continuous Meandering Yamuna River */}
              <polygon points={yamunaPoints} fill="#1d5f6e" opacity="0.9" />

              {/* Roads */}
              {ROADS.map((r) => (
                <g
                  key={r.id}
                  transform={`translate(${r.x}, ${r.z}) rotate(${-((r.rotationY ?? 0) * 180) / Math.PI})`}
                >
                  <rect
                    x={-r.width / 2}
                    y={-r.length / 2}
                    width={r.width}
                    height={r.length}
                    fill={r.isHighway ? '#575f6d' : '#3d414a'}
                  />
                </g>
              ))}

              {/* Yamuna Bridges */}
              {YAMUNA_BRIDGES.map((br) => (
                <rect
                  key={br.id}
                  x={br.xStart}
                  y={br.zCenter - br.halfWidthZ}
                  width={br.xEnd - br.xStart}
                  height={br.halfWidthZ * 2}
                  fill="#b38859"
                  stroke="#f5ca7b"
                  strokeWidth={1}
                />
              ))}

              {/* Buildings */}
              {BUILDINGS.map((b) => (
                <rect
                  key={b.id}
                  x={b.x - b.width / 2}
                  y={b.z - b.depth / 2}
                  width={b.width}
                  height={b.depth}
                  fill="#8c6844"
                  stroke="#d6a563"
                  strokeWidth={0.7}
                />
              ))}

              {/* Fuel & Rest Markers */}
              {FUEL_AND_REST_POINTS.map((fp) => (
                <circle
                  key={fp.id}
                  cx={fp.x}
                  cy={fp.z}
                  r={3.2 * scaleFactor}
                  fill={fp.kind === 'fuel' ? '#4fb8e8' : '#a7b85e'}
                  stroke="#140e09"
                  strokeWidth={0.9 * scaleFactor}
                />
              ))}

              {/* Bus & Ferry Stop Markers */}
              {BUS_STOPS.map((bs) => (
                <rect
                  key={bs.id}
                  x={bs.x - 3 * scaleFactor}
                  y={bs.z - 3 * scaleFactor}
                  width={6 * scaleFactor}
                  height={6 * scaleFactor}
                  rx={1.2 * scaleFactor}
                  fill="#e3a849"
                  stroke="#140e09"
                  strokeWidth={0.9 * scaleFactor}
                />
              ))}
              {GHAT_FERRY_STOPS.map((fs) => (
                <circle
                  key={fs.id}
                  cx={fs.x}
                  cy={fs.z}
                  r={3.6 * scaleFactor}
                  fill="#52e3f7"
                  stroke="#140e09"
                  strokeWidth={0.9 * scaleFactor}
                />
              ))}

              {/* NPCs (shown on zoomed regional views) */}
              {focus !== 'all' &&
                NPCS.map((n) => (
                  <circle
                    key={n.id}
                    cx={n.x}
                    cy={n.z}
                    r={(n.isVillain ? 2.5 : 1.9) * scaleFactor}
                    fill={n.isVillain ? '#e85d5d' : '#63cfe3'}
                  />
                ))}

              {/* Region Header Watermarks */}
              <text x="-10" y="-128" textAnchor="middle" fontSize={14 * scaleFactor} fontWeight="bold" fill="rgba(245,202,123,0.45)">
                MATHURA
              </text>
              <text x="-35" y="-354" textAnchor="middle" fontSize={14 * scaleFactor} fontWeight="bold" fill="rgba(245,202,123,0.45)">
                VRINDAVAN
              </text>
              <text x="310" y="-148" textAnchor="middle" fontSize={14 * scaleFactor} fontWeight="bold" fill="rgba(166,227,138,0.48)">
                GOKUL
              </text>
              <text x="-365" y="-16" textAnchor="middle" fontSize={14 * scaleFactor} fontWeight="bold" fill="rgba(245,202,123,0.5)">
                GOVARDHAN
              </text>

              {/* Landmark Labels */}
              {LANDMARKS.filter((lm) => focus !== 'all' || ALL_VIEW_LANDMARK_IDS.has(lm.id)).map((lm) => (
                <g key={lm.id} transform={`translate(${lm.x}, ${lm.z})`}>
                  <circle r={2.2 * scaleFactor} fill="#f7d894" />
                  <text
                    y={-4 * scaleFactor}
                    textAnchor="middle"
                    fontSize={6.0 * scaleFactor}
                    fontWeight="bold"
                    fill="#f7efe2"
                    stroke="#140e09"
                    strokeWidth={1.5 * scaleFactor}
                    paintOrder="stroke"
                  >
                    {lm.label}
                  </text>
                </g>
              ))}

              {/* Motorcycle & Tractor Pins */}
              <circle
                cx={motorcyclePos.x}
                cy={motorcyclePos.z}
                r={4.2 * scaleFactor}
                fill="#e85d35"
                stroke="#ffffff"
                strokeWidth={1.2 * scaleFactor}
              />
              <circle
                cx={tractorPos.x}
                cy={tractorPos.z}
                r={4.2 * scaleFactor}
                fill="#4db85c"
                stroke="#ffffff"
                strokeWidth={1.2 * scaleFactor}
              />

              {/* Active Main Story Pin */}
              {active?.step.targetPos && (
                <g transform={`translate(${active.step.targetPos.x}, ${active.step.targetPos.z})`}>
                  <circle
                    r={6.2 * scaleFactor}
                    fill="#ffbf38"
                    stroke="#ffffff"
                    strokeWidth={1.6 * scaleFactor}
                  />
                  <text
                    y={2 * scaleFactor}
                    textAnchor="middle"
                    fontSize={6.5 * scaleFactor}
                    fontWeight="900"
                    fill="#1a120b"
                  >
                    ★
                  </text>
                </g>
              )}

              {/* Active Side Mission Pin */}
              {activeSide?.step.targetPos && (
                <g transform={`translate(${activeSide.step.targetPos.x}, ${activeSide.step.targetPos.z})`}>
                  <circle
                    r={5.8 * scaleFactor}
                    fill="#52e3f7"
                    stroke="#ffffff"
                    strokeWidth={1.5 * scaleFactor}
                  />
                  <text
                    y={2 * scaleFactor}
                    textAnchor="middle"
                    fontSize={6 * scaleFactor}
                    fontWeight="900"
                    fill="#0b181c"
                  >
                    ◆
                  </text>
                </g>
              )}

              {/* Player Pin */}
              <g transform={`translate(${playerPos.x}, ${playerPos.z})`}>
                <circle
                  r={5.6 * scaleFactor}
                  fill="#ffffff"
                  stroke="#e3a849"
                  strokeWidth={1.8 * scaleFactor}
                />
                <circle r={2.2 * scaleFactor} fill="#1a120b" />
              </g>
            </svg>
          </div>

          {/* Bus, Ghat Ferry & Route Guidance Panel */}
          <div className="flex flex-col gap-2.5 rounded-lg border border-[#e3a849]/30 bg-[#150f0a] p-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#ffd06b]">
                <Navigation className="h-3.5 w-3.5" />
                <span>Braj Bus & Ghat Ferry Transit</span>
              </div>
              <p className="mt-0.5 text-[11px] text-[#cbb89d]">
                Visit a region once by road, bridge, or Yamuna ferry to unlock ticket travel.
              </p>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto pr-1 max-h-[300px]">
              {BUS_STOPS.map((stop) => {
                const unlocked = discoveredRegions.includes(stop.region);
                const route = calculateTravelRoute(playerPos.x, playerPos.z, stop.x, stop.z);
                return (
                  <div
                    key={stop.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#e3a849]/20 bg-[#1f1710] p-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#fff4db]">
                        <Bus className="h-3.5 w-3.5 shrink-0 text-[#e3a849]" />
                        <span className="truncate">{stop.name}</span>
                      </div>
                      <div className="text-[10px] text-[#bfa88a]">
                        {REGION_LABELS[stop.region].name} · {route.distanceMeters}m {route.bearingLabel}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!unlocked || wallet < stop.fare}
                      onClick={() => travelViaTransport(stop, false)}
                      className={`shrink-0 rounded px-2.5 py-1 text-[11px] font-extrabold uppercase ${
                        unlocked && wallet >= stop.fare
                          ? 'bg-[#e3a849] text-[#1a120b] hover:bg-[#f2bb61]'
                          : 'bg-[#2a2118] text-[#8d7c66]'
                      }`}
                    >
                      {unlocked ? `Bus ₹${stop.fare}` : 'Locked'}
                    </button>
                  </div>
                );
              })}

              {GHAT_FERRY_STOPS.map((stop) => {
                const unlocked = discoveredRegions.includes(stop.region);
                const route = calculateTravelRoute(playerPos.x, playerPos.z, stop.x, stop.z);
                return (
                  <div
                    key={stop.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#52e3f7]/25 bg-[#111d21] p-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#e6fbff]">
                        <Ship className="h-3.5 w-3.5 shrink-0 text-[#52e3f7]" />
                        <span className="truncate">{stop.name}</span>
                      </div>
                      <div className="text-[10px] text-[#98c2ca]">
                        {REGION_LABELS[stop.region].name} · {route.distanceMeters}m {route.bearingLabel}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!unlocked || wallet < stop.fare}
                      onClick={() => travelViaTransport(stop, true)}
                      className={`shrink-0 rounded px-2.5 py-1 text-[11px] font-extrabold uppercase ${
                        unlocked && wallet >= stop.fare
                          ? 'bg-[#52e3f7] text-[#09181c] hover:bg-[#82ecfa]'
                          : 'bg-[#1a292e] text-[#6d8d94]'
                      }`}
                    >
                      {unlocked ? `Ferry ₹${stop.fare}` : 'Locked'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Legend & Active Mission Footer */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#e3a849]/15 pt-2.5 text-xs text-[#cbb89d]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5">
              <Compass className="h-3.5 w-3.5 text-white" /> You
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[#e85d35] inline-block" /> Bike
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[#4db85c] inline-block" /> Tractor
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[#ffbf38] inline-block" /> Story
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[#52e3f7] inline-block" /> Side / Ghat Ferry
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-[#e3a849] inline-block" /> Bus Stop
            </span>
          </div>
          {active && (
            <span className="font-medium text-[#f5ca7b]">
              Story: {active.def.title} — {active.step.label}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

import React from 'react';
import { X, Compass, Bike, MapPin } from 'lucide-react';
import { BUILDINGS, LANDMARKS, NPCS, ROADS } from '../../config/worldData';
import { getActiveMission } from '../../game/missions/missionLogic';
import { useGameStore } from '../../store/gameStore';

export const FullMapModal: React.FC = () => {
  const fullMapOpen = useGameStore((s) => s.fullMapOpen);
  const setFullMapOpen = useGameStore((s) => s.setFullMapOpen);
  const playerPos = useGameStore((s) => s.playerPos);
  const motorcyclePos = useGameStore((s) => s.motorcyclePos);
  const missions = useGameStore((s) => s.missions);
  const locationName = useGameStore((s) => s.locationName);

  if (!fullMapOpen) return null;

  const active = getActiveMission(missions);
  const toPct = (val: number) => ((val + 130) / 260) * 100;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 pointer-events-auto">
      <div className="w-full max-w-3xl rounded-xl border border-[#e3a849]/45 bg-[#19130d] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#e3a849]/20 pb-3">
          <div>
            <h2 className="font-display text-xl font-bold tracking-wide text-[#f7d894]">
              BRAJPUR TOWN MAP · MATHURA REGION
            </h2>
            <p className="text-xs text-[#cbb89d]">Current Location: {locationName}</p>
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

        <div className="relative mt-4 aspect-[16/10] w-full overflow-hidden rounded-lg border border-[#e3a849]/30 bg-[#241d15]">
          {/* District Labels */}
          <span className="absolute left-[18%] top-[10%] text-[10px] font-bold uppercase tracking-widest text-[#e3a849]/70">
            NH-19 Highway & Dhaba
          </span>
          <span className="absolute left-[34%] top-[44%] text-[10px] font-bold uppercase tracking-widest text-[#e3a849]/70">
            Old Town
          </span>
          <span className="absolute left-[60%] top-[44%] text-[10px] font-bold uppercase tracking-widest text-[#e3a849]/70">
            Bada Bazaar
          </span>
          <span className="absolute left-[32%] top-[74%] text-[10px] font-bold uppercase tracking-widest text-[#e3a849]/70">
            Shastri Nagar
          </span>
          <span className="absolute right-[6%] top-[56%] text-[10px] font-bold uppercase tracking-widest text-[#8ab867]/80">
            Countryside
          </span>

          {/* Roads SVG */}
          <svg viewBox="-130 -130 260 260" className="h-full w-full">
            <rect x="-130" y="-130" width="260" height="260" fill="#241d15" />
            <rect x="108" y="-130" width="22" height="260" fill="#1e4d57" opacity="0.7" />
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
                  fill={r.isHighway ? '#4a505c' : '#383b42'}
                />
              </g>
            ))}
            {BUILDINGS.map((b) => (
              <rect
                key={b.id}
                x={b.x - b.width / 2}
                y={b.z - b.depth / 2}
                width={b.width}
                height={b.depth}
                fill="#8c6844"
                stroke="#d6a563"
                strokeWidth="0.6"
              />
            ))}
            {NPCS.map((n) => (
              <circle key={n.id} cx={n.x} cy={n.z} r="2.2" fill="#63cfe3" />
            ))}
          </svg>

          {/* Landmarks */}
          {LANDMARKS.map((lm) => (
            <div
              key={lm.id}
              style={{ left: `${toPct(lm.x)}%`, top: `${toPct(lm.z)}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded bg-[#140e09]/85 px-1.5 py-0.5 text-[9px] font-semibold text-[#f5dfb6] border border-[#e3a849]/30"
            >
              {lm.label}
            </div>
          ))}

          {/* Motorcycle Pin */}
          <div
            style={{ left: `${toPct(motorcyclePos.x)}%`, top: `${toPct(motorcyclePos.z)}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-full bg-[#e85d35] text-white shadow"
            title="Motorcycle"
          >
            <Bike className="h-3.5 w-3.5" />
          </div>

          {/* Active Objective Pin */}
          {active?.step.targetPos && (
            <div
              style={{
                left: `${toPct(active.step.targetPos.x)}%`,
                top: `${toPct(active.step.targetPos.z)}%`,
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full bg-[#ffbf38] text-[#1a120b] shadow-lg ring-2 ring-white"
              title="Mission Target"
            >
              <MapPin className="h-4 w-4" />
            </div>
          )}

          {/* Player Pin */}
          <div
            style={{ left: `${toPct(playerPos.x)}%`, top: `${toPct(playerPos.z)}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#1a120b] shadow-lg ring-2 ring-[#e3a849]"
            title="You"
          >
            <Compass className="h-3.5 w-3.5" />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#cbb89d]">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-white inline-block" /> You
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[#e85d35] inline-block" /> Motorcycle
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[#ffbf38] inline-block" /> Mission Waypoint
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[#63cfe3] inline-block" /> Locals
            </span>
          </div>
          {active && (
            <span className="font-medium text-[#f5ca7b]">
              Active: {active.def.title} — {active.step.label}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

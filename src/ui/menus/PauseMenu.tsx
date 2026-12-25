import React from 'react';
import { Play, Save, Settings, Home } from 'lucide-react';
import { formatClockTime, useGameStore } from '../../store/gameStore';

export const PauseMenu: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const setPhase = useGameStore((s) => s.setPhase);
  const saveCurrentGame = useGameStore((s) => s.saveCurrentGame);
  const setSettingsOpen = useGameStore((s) => s.setSettingsOpen);
  const wallet = useGameStore((s) => s.wallet);
  const locationName = useGameStore((s) => s.locationName);
  const worldTimeHours = useGameStore((s) => s.worldTimeHours);
  const missions = useGameStore((s) => s.missions);

  if (phase !== 'paused') return null;

  const completed = missions.filter((m) => m.status === 'completed').length;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 pointer-events-auto">
      <div className="w-full max-w-md rounded-xl border border-[#e3a849]/50 bg-[#18120c] p-6 shadow-2xl">
        <h2 className="font-display text-2xl font-bold tracking-wide text-[#ffdf9e]">
          GAME PAUSED
        </h2>
        <p className="mt-1 text-xs text-[#cbb89d]">
          {locationName} · {formatClockTime(worldTimeHours)}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div className="rounded-lg border border-[#e3a849]/25 bg-[#221911] p-2.5">
            <div className="text-[10px] font-bold uppercase text-[#bfa88a]">Wallet</div>
            <div className="font-mono-num text-base font-extrabold text-[#8ee38c]">
              ₹{wallet.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="rounded-lg border border-[#e3a849]/25 bg-[#221911] p-2.5">
            <div className="text-[10px] font-bold uppercase text-[#bfa88a]">Missions</div>
            <div className="font-mono-num text-base font-extrabold text-[#f5ca7b]">
              {completed} / {missions.length}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => setPhase('playing')}
            className="flex items-center justify-center gap-2 rounded-lg bg-[#e3a849] px-4 py-2.5 text-sm font-extrabold uppercase tracking-wider text-[#1a120b] hover:bg-[#f2be66]"
          >
            <Play className="h-4 w-4 fill-current" />
            Resume
          </button>
          <button
            type="button"
            onClick={() => void saveCurrentGame()}
            className="flex items-center justify-center gap-2 rounded-lg border border-[#84d987]/45 bg-[#1d3b22] px-4 py-2.5 text-sm font-bold text-[#a3f5a6] hover:bg-[#264d2c]"
          >
            <Save className="h-4 w-4" />
            Save Game
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="flex items-center justify-center gap-2 rounded-lg border border-[#e3a849]/35 bg-[#251b12] px-4 py-2.5 text-sm font-bold text-[#f2e2c9] hover:bg-[#332519]"
          >
            <Settings className="h-4 w-4" />
            Settings
          </button>
          <button
            type="button"
            onClick={() => setPhase('title')}
            className="flex items-center justify-center gap-2 rounded-lg border border-[#e3a849]/25 bg-[#1c150e] px-4 py-2.5 text-sm font-semibold text-[#cbb89d] hover:bg-[#2b2016]"
          >
            <Home className="h-4 w-4" />
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};

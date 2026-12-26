import React from 'react';
import { Play, RotateCcw, Settings, Award } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';

export const MainMenu: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const hasSave = useGameStore((s) => s.hasSave);
  const startNewGame = useGameStore((s) => s.startNewGame);
  const continueSavedGame = useGameStore((s) => s.continueSavedGame);
  const setSettingsOpen = useGameStore((s) => s.setSettingsOpen);
  const setCreditsOpen = useGameStore((s) => s.setCreditsOpen);

  if (phase !== 'title') return null;

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between p-6 sm:p-12 pointer-events-none safe-top safe-bottom">
      {/* Left-third negative-space editorial composition over live 3D Mathura town */}
      <div className="pointer-events-auto mt-4 max-w-md rounded-xl border border-[#e3a849]/45 ring-1 ring-inset ring-[#e3a849]/15 bg-[#150f0a]/88 p-6 sm:p-8 shadow-[0_18px_48px_rgba(0,0,0,0.65)]">
        {/* Custom Inline SVG Title Lockup */}
        <div className="flex items-center gap-3">
          <svg
            viewBox="0 0 48 48"
            className="h-12 w-12 shrink-0"
            aria-hidden="true"
          >
            <polygon
              points="24,4 32,16 36,36 12,36 16,16"
              fill="#c76846"
              stroke="#e3a849"
              strokeWidth="2"
            />
            <circle cx="24" cy="8" r="2.6" fill="#ffd269" />
            <rect x="19" y="24" width="10" height="12" rx="5" fill="#1a120b" />
            <path d="M8 40 H40" stroke="#e3a849" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-wider text-[#ffdf9e] hud-text-shadow">
              Brijwascity
            </h1>
            <p className="mt-0.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#e3a849]">
              Brajpur · Mathura
            </p>
          </div>
        </div>

        <p className="mt-3 text-sm font-medium text-[#e6d6bf]">
          Your World. Your Choices. Your Story.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={startNewGame}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#e3a849] px-5 py-3 text-sm font-extrabold uppercase tracking-wider text-[#1a120b] shadow-lg transition hover:bg-[#f2be66]"
          >
            <Play className="h-4 w-4 fill-current" />
            New Game
          </button>

          <button
            type="button"
            disabled={!hasSave}
            onClick={() => void continueSavedGame()}
            className={`flex w-full items-center justify-center gap-2 rounded-lg border px-5 py-2.5 text-sm font-bold uppercase tracking-wider transition ${
              hasSave
                ? 'border-[#e3a849]/55 bg-[#291e14] text-[#ffdf9e] hover:bg-[#38291b]'
                : 'cursor-not-allowed border-[#e3a849]/15 bg-[#1b140e]/60 text-[#7d6c58]'
            }`}
          >
            <RotateCcw className="h-4 w-4" />
            Continue
          </button>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-[#e3a849]/35 bg-[#20170f] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#e8d5b9] hover:bg-[#2d2116]"
            >
              <Settings className="h-3.5 w-3.5" />
              Settings
            </button>
            <button
              type="button"
              onClick={() => setCreditsOpen(true)}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-[#e3a849]/35 bg-[#20170f] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#e8d5b9] hover:bg-[#2d2116]"
            >
              <Award className="h-3.5 w-3.5" />
              Credits
            </button>
          </div>
        </div>
      </div>

      {/* Single Flat Control-Hint Line */}
      <div className="text-center text-xs font-medium tracking-wide text-[#f7efe2]/90 hud-text-shadow">
        WASD Move · Mouse Look · Shift Sprint · Space Jump · E Interact · Esc Pause
      </div>
    </div>
  );
};

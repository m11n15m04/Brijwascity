import React from 'react';
import { X } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';

export const CreditsModal: React.FC = () => {
  const creditsOpen = useGameStore((s) => s.creditsOpen);
  const setCreditsOpen = useGameStore((s) => s.setCreditsOpen);

  if (!creditsOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 pointer-events-auto">
      <div className="w-full max-w-md rounded-xl border border-[#e3a849]/50 bg-[#18120c] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#e3a849]/20 pb-3">
          <h2 className="font-display text-xl font-bold text-[#ffdf9e]">CREDITS</h2>
          <button
            type="button"
            aria-label="Close credits"
            onClick={() => setCreditsOpen(false)}
            className="rounded-lg border border-[#e3a849]/30 bg-[#261c12] p-1.5 text-[#f5dfb6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-sm text-[#e6d5bc]">
          <p className="font-semibold text-[#ffdf9e]">
            Brijwascity — Brajpur, Mathura Edition
          </p>
          <p className="text-xs leading-relaxed text-[#cbb89d]">
            An open-world Indian life-simulation &amp; adventure crafted with procedural 3D
            architecture, dynamic Braj day-night skies, physics-driven motorcycle riding,
            Hindi &amp; Hinglish voice storytelling, and offline IndexedDB persistence.
          </p>
          <div className="rounded-lg border border-[#e3a849]/25 bg-[#221911] p-3 text-xs space-y-1">
            <div><span className="text-[#e3a849] font-bold">Created By:</span> Manav Chaturvedi</div>
            <div><span className="text-[#e3a849] font-bold">TM:</span> M11N15M04@CODE</div>
            <div><span className="text-[#e3a849] font-bold">3D Engine:</span> Three.js PBR + Procedural Geometry</div>
            <div><span className="text-[#e3a849] font-bold">State &amp; Save:</span> Zustand + IndexedDB</div>
            <div><span className="text-[#e3a849] font-bold">Audio:</span> Procedural Web Audio, Voice &amp; Howler.js</div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCreditsOpen(false)}
          className="mt-5 w-full rounded-lg bg-[#e3a849] py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#1a120b]"
        >
          Close
        </button>
      </div>
    </div>
  );
};

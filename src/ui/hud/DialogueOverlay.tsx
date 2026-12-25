import React from 'react';
import { ShoppingBag, MessageSquare, ArrowRight } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';

export const DialogueOverlay: React.FC = () => {
  const activeDialogue = useGameStore((s) => s.activeDialogue);
  const advanceDialogue = useGameStore((s) => s.advanceDialogue);
  const closeDialogue = useGameStore((s) => s.closeDialogue);
  const setShopOpen = useGameStore((s) => s.setShopOpen);

  if (!activeDialogue) return null;

  const { npc, lineIndex, missionNote } = activeDialogue;
  const allLines = [npc.dialogue.greeting, ...npc.dialogue.lines, npc.dialogue.farewell];
  const currentText = allLines[Math.min(lineIndex, allLines.length - 1)];
  const isLast = lineIndex >= allLines.length - 1;

  return (
    <div className="fixed inset-x-0 bottom-5 z-30 flex justify-center px-4 pointer-events-none">
      <div className="pointer-events-auto w-full max-w-2xl rounded-xl border-2 border-[#e3a849]/60 bg-[#17110c]/95 p-5 shadow-[0_14px_40px_rgba(0,0,0,0.75)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#e3a849]/50 bg-[#2d2014] text-[#f5ca7b]">
              <MessageSquare className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-[#ffdf9e]">{npc.name}</h3>
              <p className="text-xs font-medium text-[#cbb89d]">{npc.hindiRole}</p>
            </div>
          </div>

          {missionNote && (
            <span className="rounded border border-[#84d987]/40 bg-[#1f4226] px-2.5 py-1 text-[11px] font-bold text-[#a3f5a6]">
              {missionNote}
            </span>
          )}
        </div>

        <p className="mt-3.5 text-base leading-relaxed text-[#f7efe2]">{currentText}</p>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#e3a849]/20 pt-3">
          <div className="flex items-center gap-2">
            {npc.isShopkeeper && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  closeDialogue();
                  setShopOpen(true);
                }}
                className="flex items-center gap-1.5 rounded-lg border border-[#e3a849]/60 bg-[#b85a1c] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#cc6824]"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                Open Bazaar Shop
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                closeDialogue();
              }}
              className="rounded-lg border border-[#e3a849]/30 bg-[#291e14] px-3.5 py-2 text-xs font-semibold text-[#d6c3a8] hover:bg-[#36281b]"
            >
              Close
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                advanceDialogue();
              }}
              className="flex items-center gap-1.5 rounded-lg bg-[#e3a849] px-4 py-2 text-xs font-extrabold text-[#1a120b] hover:bg-[#f2ba5c]"
            >
              {isLast ? 'Finish [E]' : 'Continue [E]'}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

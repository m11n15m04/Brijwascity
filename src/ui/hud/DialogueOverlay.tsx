import React, { useEffect, useState } from 'react';
import {
  ShoppingBag,
  MessageSquare,
  ArrowRight,
  Volume2,
  Square,
  RotateCcw,
  Captions,
} from 'lucide-react';
import { NPC_VOICE_PROFILES, resolveDialogueText } from '../../config/dialogueData';
import type { VoiceLanguage } from '../../config/gameConfig';
import { npcVoiceManager, type VoicePlaybackSnapshot } from '../../game/audio/npcVoiceManager';
import { useGameStore } from '../../store/gameStore';

const LANG_OPTIONS: Array<{ id: VoiceLanguage; short: string; label: string }> = [
  { id: 'hi', short: 'हिन्दी', label: 'Hindi' },
  { id: 'en', short: 'EN', label: 'English' },
  { id: 'hinglish', short: 'Hinglish', label: 'Hinglish' },
];

export const DialogueOverlay: React.FC = () => {
  const activeDialogue = useGameStore((s) => s.activeDialogue);
  const advanceDialogue = useGameStore((s) => s.advanceDialogue);
  const closeDialogue = useGameStore((s) => s.closeDialogue);
  const playCurrentDialogueVoice = useGameStore((s) => s.playCurrentDialogueVoice);
  const stopDialogueVoice = useGameStore((s) => s.stopDialogueVoice);
  const setShopOpen = useGameStore((s) => s.setShopOpen);
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);

  const [voiceSnap, setVoiceSnap] = useState<VoicePlaybackSnapshot>(() =>
    npcVoiceManager.getSnapshot(),
  );

  useEffect(() => {
    return npcVoiceManager.subscribe(setVoiceSnap);
  }, []);

  if (!activeDialogue) return null;

  const { npc, lines, lineIndex, missionNote } = activeDialogue;
  const currentLine = lines[Math.min(lineIndex, Math.max(0, lines.length - 1))];
  const currentText = currentLine
    ? resolveDialogueText(currentLine, settings.voiceLanguage)
    : npc.dialogue.greeting;
  const isLast = lineIndex >= lines.length - 1;
  const words = currentText.trim().split(/\s+/).filter(Boolean);
  const isSpeakingThis = voiceSnap.isSpeaking && voiceSnap.npcId === npc.id;
  const activeWord = isSpeakingThis ? voiceSnap.activeWordIndex : -1;
  const profile = NPC_VOICE_PROFILES[npc.id];

  return (
    <div className="fixed inset-x-0 bottom-3 sm:bottom-5 z-30 flex justify-center px-3 sm:px-4 pointer-events-none">
      <div
        data-testid="dialogue-overlay"
        className="pointer-events-auto w-full max-w-2xl rounded-xl border-2 border-[#e3a849]/60 ring-1 ring-inset ring-[#e3a849]/20 bg-[#17110c]/96 p-4 sm:p-5 shadow-[0_14px_40px_rgba(0,0,0,0.75)]"
      >
        {/* Header: Speaker Identity & Voice Controls */}
        <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#e3a849]/50 bg-[#2d2014] text-[#f5ca7b]">
              <MessageSquare className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-base font-bold text-[#ffdf9e]">{npc.name}</h3>
                {currentLine && (
                  <span className="text-[11px] font-medium text-[#bfa88a]">
                    · {currentLine.emotion}
                  </span>
                )}
              </div>
              <p className="truncate text-xs font-medium text-[#cbb89d]">
                {npc.hindiRole}
                {profile ? ` · ${profile.personality}` : ''}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            {missionNote && (
              <span className="rounded border border-[#84d987]/40 bg-[#1f4226] px-2.5 py-1 text-[11px] font-bold text-[#a3f5a6]">
                {missionNote}
              </span>
            )}
            <div className="flex items-center gap-1 rounded-lg border border-[#e3a849]/25 bg-[#120d09] p-0.5">
              {LANG_OPTIONS.map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  tabIndex={-1}
                  aria-label={`Voice language ${lang.label}`}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    updateSettings({ voiceLanguage: lang.id });
                  }}
                  className={`whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-bold transition-colors ${
                    settings.voiceLanguage === lang.id
                      ? 'bg-[#e3a849] text-[#1a120b]'
                      : 'text-[#cbb89d] hover:text-[#ffdf9e]'
                  }`}
                >
                  {lang.short}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Synchronized Word-Highlighted Spoken Text / Subtitles */}
        {settings.subtitlesEnabled ? (
          <div
            data-testid="dialogue-subtitles"
            className="mt-3.5 rounded-lg border border-[#e3a849]/20 bg-[#110c08]/90 px-3.5 py-3"
          >
            <p className="text-sm sm:text-base leading-relaxed text-[#f7efe2]">
              {words.map((word, idx) => {
                const isCurrent = isSpeakingThis && idx === activeWord;
                const isSpoken = isSpeakingThis && idx < activeWord;
                return (
                  <React.Fragment key={`${idx}-${word}`}>
                    <span
                      className={
                        isCurrent
                          ? 'rounded bg-[#e3a849]/25 px-0.5 font-bold text-[#ffd67a]'
                          : isSpoken
                            ? 'text-[#f7efe2]'
                            : 'text-[#dfd0b8]'
                      }
                    >
                      {word}
                    </span>
                    {idx < words.length - 1 ? ' ' : ''}
                  </React.Fragment>
                );
              })}
            </p>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#9e8b74]">
              <span>
                {isSpeakingThis
                  ? voiceSnap.mode === 'asset'
                    ? 'Playing voice recording'
                    : voiceSnap.mode === 'speech_synthesis'
                      ? 'Speaking dialogue'
                      : 'Synchronized subtitles'
                  : 'Voice ready'}
              </span>
              <span className="font-mono-num">
                {lineIndex + 1} / {Math.max(1, lines.length)}
              </span>
            </div>
          </div>
        ) : (
          <div className="mt-3 text-xs font-medium text-[#9e8b74]">
            Subtitles hidden · Line {lineIndex + 1} / {Math.max(1, lines.length)}
          </div>
        )}

        {/* Mobile Autoplay Unlock Prompt (shown only if blocked by iOS Safari / Chrome) */}
        {voiceSnap.audioBlocked && (
          <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-[#e3a849]/40 bg-[#2b1f14] px-3 py-2 text-xs text-[#ffdf9e]">
            <span>Tap Enable Voice to unlock mobile speech audio.</span>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                playCurrentDialogueVoice();
              }}
              className="shrink-0 rounded-md bg-[#e3a849] px-2.5 py-1 text-[11px] font-extrabold text-[#1a120b]"
            >
              Enable Voice
            </button>
          </div>
        )}

        {/* Footer Controls */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#e3a849]/20 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              aria-label={isSpeakingThis ? 'Stop voice' : 'Play voice'}
              onClick={(e) => {
                e.currentTarget.blur();
                if (isSpeakingThis) {
                  stopDialogueVoice();
                } else {
                  playCurrentDialogueVoice();
                }
              }}
              className="flex items-center gap-1.5 rounded-lg border border-[#e3a849]/35 bg-[#291e14] px-2.5 py-1.5 text-xs font-bold text-[#ffdf9e] hover:bg-[#38291b]"
            >
              {isSpeakingThis ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5" />
                  Play
                </>
              )}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Replay voice"
              onClick={(e) => {
                e.currentTarget.blur();
                playCurrentDialogueVoice();
              }}
              className="flex items-center gap-1 rounded-lg border border-[#e3a849]/30 bg-[#221911] px-2.5 py-1.5 text-xs font-semibold text-[#e6d5bc] hover:bg-[#322417]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Replay
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={settings.subtitlesEnabled ? 'Hide subtitles' : 'Show subtitles'}
              onClick={(e) => {
                e.currentTarget.blur();
                updateSettings({ subtitlesEnabled: !settings.subtitlesEnabled });
              }}
              className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                settings.subtitlesEnabled
                  ? 'border-[#e3a849]/45 bg-[#2c2116] text-[#ffdf9e]'
                  : 'border-[#e3a849]/20 bg-[#1c140e] text-[#8f7e68]'
              }`}
            >
              <Captions className="h-3.5 w-3.5" />
              CC
            </button>

            {npc.isShopkeeper && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  closeDialogue();
                  setShopOpen(true);
                }}
                className="flex items-center gap-1.5 rounded-lg border border-[#e3a849]/60 bg-[#b85a1c] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#cc6824]"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                Open Shop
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

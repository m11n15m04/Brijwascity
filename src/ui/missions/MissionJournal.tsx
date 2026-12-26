import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Compass,
  Crown,
  Lock,
  MapPin,
  Play,
  Shield,
  Shirt,
  Sparkles,
  X,
} from 'lucide-react';
import { MAIN_STORY_MISSIONS } from '../../game/missions/mainStoryMissions';
import { SIDE_MISSIONS } from '../../game/missions/sideMissions';
import {
  ACHIEVEMENTS,
  getReputationStatus,
  REPUTATION_TIERS,
  WARDROBE_ITEMS,
} from '../../game/progression/reputationSystem';
import { useGameStore } from '../../store/gameStore';

type JournalTab = 'story' | 'side' | 'reputation';

export const MissionJournal: React.FC = () => {
  const journalOpen = useGameStore((s) => s.journalOpen);
  const setJournalOpen = useGameStore((s) => s.setJournalOpen);
  const missions = useGameStore((s) => s.missions);
  const sideMissions = useGameStore((s) => s.sideMissions);
  const activeSideMissionId = useGameStore((s) => s.activeSideMissionId);
  const acceptSideMission = useGameStore((s) => s.acceptSideMission);
  const playerPos = useGameStore((s) => s.playerPos);
  const reputationXp = useGameStore((s) => s.reputationXp);
  const equippedOutfit = useGameStore((s) => s.equippedOutfit);
  const equippedAccessory = useGameStore((s) => s.equippedAccessory);
  const equipWardrobe = useGameStore((s) => s.equipWardrobe);
  const unlockedLocations = useGameStore((s) => s.unlockedLocations);
  const unlockedProperties = useGameStore((s) => s.unlockedProperties);
  const achievements = useGameStore((s) => s.achievements);
  const startRace = useGameStore((s) => s.startRace);
  const openActivity = useGameStore((s) => s.openActivity);

  const [tab, setTab] = useState<JournalTab>('story');

  if (!journalOpen) return null;

  const rep = getReputationStatus(reputationXp);
  const completedMain = missions.filter((m) => m.status === 'completed').length;
  const completedSide = sideMissions.filter((m) => m.status === 'completed').length;

  const distanceTo = (pos?: { x: number; z: number }) => {
    if (!pos) return null;
    return Math.round(Math.hypot(pos.x - playerPos.x, pos.z - playerPos.z));
  };

  return (
    <div
      data-testid="mission-journal-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-3 sm:p-5 pointer-events-auto"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#e3a849]/50 bg-[#17110c] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#e3a849]/25 bg-[#1f160e] px-4 py-3 sm:px-6">
          <div>
            <div className="flex items-center gap-2">
              <Crown className="h-4 w-4 text-[#e3a849]" />
              <h2 className="font-display text-lg sm:text-xl font-bold tracking-wide text-[#f7d894]">
                MISSION JOURNAL & REPUTATION
              </h2>
            </div>
            <p className="text-xs text-[#cbb89d]">
              Campaign: The Rise and Fall of Bhau · {completedMain}/{MAIN_STORY_MISSIONS.length} Story · {completedSide}/{SIDE_MISSIONS.length} Side
            </p>
          </div>
          <button
            type="button"
            aria-label="Close mission journal"
            onClick={() => setJournalOpen(false)}
            className="rounded-lg border border-[#e3a849]/35 bg-[#2a2016] p-2 text-[#f5dfb6] hover:bg-[#3a2c1e]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div role="tablist" className="flex flex-wrap gap-1.5 border-b border-[#e3a849]/20 bg-[#1b140d] px-4 py-2.5 sm:px-6">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'story'}
            onClick={() => setTab('story')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wide transition ${
              tab === 'story'
                ? 'bg-[#e3a849] text-[#1a120b]'
                : 'border border-[#e3a849]/30 bg-[#261c12] text-[#e6d5bc] hover:bg-[#332517]'
            }`}
          >
            Main Story ({completedMain}/{MAIN_STORY_MISSIONS.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'side'}
            onClick={() => setTab('side')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wide transition ${
              tab === 'side'
                ? 'bg-[#e3a849] text-[#1a120b]'
                : 'border border-[#e3a849]/30 bg-[#261c12] text-[#e6d5bc] hover:bg-[#332517]'
            }`}
          >
            Side Missions ({completedSide}/{SIDE_MISSIONS.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'reputation'}
            onClick={() => setTab('reputation')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wide transition ${
              tab === 'reputation'
                ? 'bg-[#e3a849] text-[#1a120b]'
                : 'border border-[#e3a849]/30 bg-[#261c12] text-[#e6d5bc] hover:bg-[#332517]'
            }`}
          >
            Reputation Lv.{rep.tier.level} & Wardrobe
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {tab === 'story' && (
            <div className="space-y-3">
              {MAIN_STORY_MISSIONS.map((def) => {
                const st = missions.find((m) => m.id === def.id);
                const status = st?.status ?? 'locked';
                const currentStep = st ? def.steps[Math.min(st.stepIndex, def.steps.length - 1)] : def.steps[0];
                const dist = status === 'active' ? distanceTo(currentStep?.targetPos) : null;

                return (
                  <div
                    key={def.id}
                    className={`rounded-xl border p-3.5 sm:p-4 transition ${
                      status === 'active'
                        ? 'border-[#e3a849] bg-[#261b10]'
                        : status === 'completed'
                          ? 'border-[#82d987]/35 bg-[#192117]/70'
                          : 'border-[#e3a849]/15 bg-[#1c150f]/70 opacity-75'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono-num text-[11px] font-bold text-[#e3a849]">
                            M{def.order}
                          </span>
                          <h3 className="font-display text-sm sm:text-base font-bold text-[#fff4db]">
                            {def.title} <span className="text-xs font-normal text-[#cbb89d]">· {def.hindiTitle}</span>
                          </h3>
                        </div>
                        <div className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#bfa88a]">
                          {def.chapter} · {def.startLabel} → {def.destinationLabel}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="font-mono-num text-xs font-bold text-[#8ee38c]">
                          +₹{def.reward} · +{def.reputationReward} Rep
                        </span>
                        {status === 'completed' && (
                          <span className="inline-flex items-center gap-1 rounded bg-[#234d29] px-2 py-0.5 text-[10px] font-bold uppercase text-[#9ff0a2]">
                            <CheckCircle2 className="h-3 w-3" /> Completed
                          </span>
                        )}
                        {status === 'active' && (
                          <span className="inline-flex items-center gap-1 rounded bg-[#e3a849] px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#1a120b]">
                            <Compass className="h-3 w-3" /> Active
                          </span>
                        )}
                        {status === 'locked' && (
                          <span className="inline-flex items-center gap-1 rounded bg-[#2a2118] px-2 py-0.5 text-[10px] font-bold uppercase text-[#9d8c75]">
                            <Lock className="h-3 w-3" /> Locked
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-[#dfd0b8]">
                      {def.description}
                    </p>

                    {status === 'active' && (
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e3a849]/30 bg-[#17110b] px-3 py-2">
                        <div className="text-xs font-semibold text-[#ffd67a]">
                          Objective ({(st?.stepIndex ?? 0) + 1}/{def.steps.length}): {currentStep?.label}
                        </div>
                        {dist !== null && (
                          <div className="inline-flex items-center gap-1 font-mono-num text-xs font-bold text-[#6ad1e3]">
                            <MapPin className="h-3.5 w-3.5" /> {dist}m away
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'side' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {SIDE_MISSIONS.map((sm) => {
                const st = sideMissions.find((s) => s.id === sm.id);
                const status = st?.status ?? 'available';
                const isActive = activeSideMissionId === sm.id && status === 'active';
                const currentStep = st
                  ? sm.steps[Math.min(st.stepIndex, sm.steps.length - 1)]
                  : sm.steps[0];
                const dist = distanceTo(currentStep?.targetPos);
                const canReplay = status === 'completed' && sm.replayable;

                return (
                  <div
                    key={sm.id}
                    className={`flex flex-col justify-between rounded-xl border p-3.5 ${
                      isActive
                        ? 'border-[#6ad1e3] bg-[#142026]'
                        : status === 'completed'
                          ? 'border-[#82d987]/35 bg-[#192117]/70'
                          : 'border-[#e3a849]/25 bg-[#201810]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-wider text-[#6ad1e3]">
                            #{sm.order} · {sm.districtLabel} · {sm.giverName}
                          </div>
                          <h3 className="font-display text-sm font-bold text-[#fff4db]">
                            {sm.title} <span className="text-[11px] font-normal text-[#cbb89d]">· {sm.hindiTitle}</span>
                          </h3>
                        </div>
                        <span className="font-mono-num text-[11px] font-bold text-[#8ee38c]">
                          {st?.rewardClaimed ? 'Claimed' : `+₹${sm.reward}`}
                        </span>
                      </div>

                      <p className="mt-1.5 text-xs leading-snug text-[#dfd0b8]">
                        {sm.description}
                      </p>

                      {isActive && currentStep && (
                        <div className="mt-2 rounded bg-[#10181c] px-2.5 py-1.5 text-[11px] font-semibold text-[#8ee6f5]">
                          Step {(st?.stepIndex ?? 0) + 1}/{sm.steps.length}: {currentStep.label}
                        </div>
                      )}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#e3a849]/15 pt-2.5">
                      <div className="text-[11px] text-[#bfa88a]">
                        +{sm.reputationReward} Rep{dist !== null ? ` · ${dist}m` : ''}
                        {st && st.completions > 0 ? ` · Done ${st.completions}x` : ''}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {isActive && currentStep?.targetType === 'activity' && currentStep.targetId && (
                          <button
                            type="button"
                            onClick={() => {
                              const act = currentStep.targetId!;
                              if (act === 'time_trial' || act === 'street_race') {
                                startRace(act);
                              } else if (
                                act === 'cricket' ||
                                act === 'kite' ||
                                act === 'tea_brew' ||
                                act === 'photo_hunt'
                              ) {
                                openActivity(act);
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-md bg-[#6ad1e3] px-2.5 py-1 text-[11px] font-extrabold uppercase text-[#0f171a] hover:bg-[#8be0ee]"
                          >
                            <Play className="h-3 w-3" /> Launch
                          </button>
                        )}

                        {status === 'completed' && !sm.replayable ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9ff0a2]">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Done
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={isActive}
                            onClick={() => acceptSideMission(sm.id)}
                            className={`rounded-md px-3 py-1 text-[11px] font-extrabold uppercase ${
                              isActive
                                ? 'bg-[#2a3b42] text-[#8ee6f5]'
                                : 'bg-[#e3a849] text-[#1a120b] hover:bg-[#f2bb61]'
                            }`}
                          >
                            {isActive ? 'Tracked' : canReplay ? 'Replay' : 'Track Mission'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'reputation' && (
            <div className="space-y-6">
              {/* Reputation Banner */}
              <div className="rounded-xl border border-[#e3a849]/40 bg-[#231a11] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-widest text-[#e3a849]">
                      LEVEL {rep.tier.level} REPUTATION · {rep.tier.hindiTitle}
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#fff4db]">
                      {rep.tier.title}
                    </h3>
                    <p className="text-xs text-[#cbb89d]">{rep.tier.rewardNote}</p>
                  </div>
                  <div className="text-right">
                    <div className="font-mono-num text-xl font-extrabold text-[#ffd06b]">
                      {rep.xp} XP
                    </div>
                    <div className="text-[11px] text-[#cbb89d]">
                      {rep.nextTier
                        ? `${rep.nextTier.minXp - rep.xp} XP to ${rep.nextTier.title}`
                        : 'Maximum Legend Rank Reached'}
                    </div>
                  </div>
                </div>
                <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#140e09]">
                  <div
                    style={{ width: `${rep.progressPct}%` }}
                    className="h-full bg-[#e3a849] transition-all duration-300"
                  />
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-5">
                  {REPUTATION_TIERS.map((t) => {
                    const reached = rep.xp >= t.minXp;
                    return (
                      <div
                        key={t.level}
                        className={`rounded-lg border p-2 text-center ${
                          reached
                            ? 'border-[#e3a849]/60 bg-[#2c2013] text-[#fff4db]'
                            : 'border-[#e3a849]/15 bg-[#18120c] text-[#8f7e69]'
                        }`}
                      >
                        <div className="text-[10px] font-bold uppercase">Lv.{t.level}</div>
                        <div className="text-xs font-bold">{t.title}</div>
                        <div className="font-mono-num text-[10px]">{t.minXp}+ XP</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Wardrobe & Accessories */}
              <div>
                <div className="mb-2.5 flex items-center gap-2">
                  <Shirt className="h-4 w-4 text-[#e3a849]" />
                  <h3 className="font-display text-base font-bold text-[#fff4db]">
                    Wardrobe & Accessories (Updates 3D Character Live)
                  </h3>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {WARDROBE_ITEMS.map((item) => {
                    const unlocked = rep.tier.level >= item.requiredLevel;
                    const equipped =
                      item.slot === 'outfit'
                        ? equippedOutfit === item.id
                        : equippedAccessory === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between rounded-lg border p-3 ${
                          equipped
                            ? 'border-[#8ee38c] bg-[#1a2419]'
                            : unlocked
                              ? 'border-[#e3a849]/30 bg-[#201810]'
                              : 'border-[#e3a849]/15 bg-[#17120d] opacity-65'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            style={{ backgroundColor: item.primaryColor }}
                            className="h-7 w-7 shrink-0 rounded-full border border-white/30"
                          />
                          <div>
                            <div className="text-xs font-bold text-[#fff4db]">{item.name}</div>
                            <div className="text-[10px] uppercase text-[#bfa88a]">
                              {item.slot} · Unlocks Lv.{item.requiredLevel}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!unlocked || equipped}
                          onClick={() => equipWardrobe(item.slot, item.id)}
                          className={`rounded px-2.5 py-1 text-[11px] font-bold uppercase ${
                            equipped
                              ? 'bg-[#2a5c32] text-[#b4f5b7]'
                              : unlocked
                                ? 'bg-[#e3a849] text-[#1a120b] hover:bg-[#f2bb61]'
                                : 'bg-[#282019] text-[#8f7e69]'
                          }`}
                        >
                          {equipped ? 'Equipped' : unlocked ? 'Equip' : `Lv.${item.requiredLevel}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Properties & Unlocked Locations + Achievements */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-[#e3a849]/25 bg-[#1e1710] p-4">
                  <div className="mb-2 flex items-center gap-2">
                    <Shield className="h-4 w-4 text-[#e3a849]" />
                    <h4 className="font-display text-sm font-bold text-[#fff4db]">
                      Unlocked Locations & Properties
                    </h4>
                  </div>
                  <div className="text-[11px] font-semibold uppercase text-[#bfa88a]">Locations</div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {unlockedLocations.map((loc) => (
                      <span
                        key={loc}
                        className="rounded border border-[#e3a849]/30 bg-[#2a1f14] px-2 py-0.5 text-[11px] text-[#f5dfb6]"
                      >
                        {loc}
                      </span>
                    ))}
                  </div>
                  <div className="mt-3 text-[11px] font-semibold uppercase text-[#bfa88a]">Properties</div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {unlockedProperties.length === 0 ? (
                      <span className="text-xs text-[#9d8c75]">
                        Reach Reputation Level 3+ or defeat Bhau to unlock town properties.
                      </span>
                    ) : (
                      unlockedProperties.map((prop) => (
                        <span
                          key={prop}
                          className="inline-flex items-center gap-1 rounded border border-[#8ee38c]/40 bg-[#1e2d1d] px-2 py-0.5 text-[11px] font-semibold text-[#a9f2a7]"
                        >
                          <Sparkles className="h-3 w-3" /> {prop}
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-[#e3a849]/25 bg-[#1e1710] p-4">
                  <div className="mb-2 flex items-center gap-2">
                    <Award className="h-4 w-4 text-[#e3a849]" />
                    <h4 className="font-display text-sm font-bold text-[#fff4db]">
                      Achievements ({achievements.length}/{ACHIEVEMENTS.length})
                    </h4>
                  </div>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                    {ACHIEVEMENTS.map((ach) => {
                      const earned = achievements.includes(ach.id);
                      return (
                        <div
                          key={ach.id}
                          className={`flex items-center justify-between rounded border px-2.5 py-1.5 text-xs ${
                            earned
                              ? 'border-[#e3a849]/50 bg-[#2a1f13] text-[#fff4db]'
                              : 'border-[#e3a849]/10 bg-[#16110c] text-[#7c6e5c]'
                          }`}
                        >
                          <div>
                            <div className="font-bold">{ach.title}</div>
                            <div className="text-[10px]">{ach.description}</div>
                          </div>
                          {earned && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#8ee38c]" />}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

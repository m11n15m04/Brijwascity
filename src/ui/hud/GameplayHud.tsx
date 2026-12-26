import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Camera,
  Car,
  CheckCircle2,
  CloudFog,
  CloudRain,
  Map,
  Pause,
  ShoppingBag,
  Sparkles,
  Sun,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { REGION_LABELS } from '../../config/gameConfig';
import type { DesiFrontierEngine } from '../../game/engine/DesiFrontierEngine';
import { MAIN_STORY_MISSIONS } from '../../game/missions/mainStoryMissions';
import { getActiveMission, getActiveSideMission } from '../../game/missions/missionManager';
import { getReputationStatus } from '../../game/progression/reputationSystem';
import { getVehicleSpec } from '../../game/vehicles/vehicleCatalog';
import { formatClockTime, useGameStore } from '../../store/gameStore';
import { Minimap } from '../minimap/Minimap';
import { MobileControls } from './MobileControls';

interface GameplayHudProps {
  engineRef: React.RefObject<DesiFrontierEngine | null>;
}

export const GameplayHud: React.FC<GameplayHudProps> = ({ engineRef }) => {
  const phase = useGameStore((s) => s.phase);
  const health = useGameStore((s) => s.health);
  const maxHealth = useGameStore((s) => s.maxHealth);
  const stamina = useGameStore((s) => s.stamina);
  const maxStamina = useGameStore((s) => s.maxStamina);
  const wallet = useGameStore((s) => s.wallet);
  const reputationXp = useGameStore((s) => s.reputationXp);
  const worldTimeHours = useGameStore((s) => s.worldTimeHours);
  const dayNumber = useGameStore((s) => s.dayNumber);
  const region = useGameStore((s) => s.region);
  const locationName = useGameStore((s) => s.locationName);
  const sacredZoneName = useGameStore((s) => s.sacredZoneName);
  const isRiding = useGameStore((s) => s.isRiding);
  const isDrivingTractor = useGameStore((s) => s.isDrivingTractor);
  const activeFleetVehicleId = useGameStore((s) => s.activeFleetVehicleId);
  const fleetAltitude = useGameStore((s) => s.fleetAltitude);
  const fleetEnergyPct = useGameStore((s) => s.fleetEnergyPct);
  const speedKmh = useGameStore((s) => s.speedKmh);
  const vehicleGear = useGameStore((s) => s.vehicleGear);
  const vehicleRpmPct = useGameStore((s) => s.vehicleRpmPct);
  const hornActive = useGameStore((s) => s.hornActive);
  const activeVehicleId = useGameStore((s) => s.activeVehicleId);
  const ownedVehicles = useGameStore((s) => s.ownedVehicles);
  const missions = useGameStore((s) => s.missions);
  const sideMissions = useGameStore((s) => s.sideMissions);
  const activeSideMissionId = useGameStore((s) => s.activeSideMissionId);
  const interactionTarget = useGameStore((s) => s.interactionTarget);
  const activeDialogue = useGameStore((s) => s.activeDialogue);
  const combat = useGameStore((s) => s.combat);
  const race = useGameStore((s) => s.race);
  const toast = useGameStore((s) => s.toast);
  const clearToast = useGameStore((s) => s.clearToast);
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const setPhase = useGameStore((s) => s.setPhase);
  const setShopOpen = useGameStore((s) => s.setShopOpen);
  const setShowroomOpen = useGameStore((s) => s.setShowroomOpen);
  const setFullMapOpen = useGameStore((s) => s.setFullMapOpen);
  const setJournalOpen = useGameStore((s) => s.setJournalOpen);
  const openActivity = useGameStore((s) => s.openActivity);

  const [ghostHealth, setGhostHealth] = useState(health);

  useEffect(() => {
    const t = window.setTimeout(() => setGhostHealth(health), 260);
    return () => clearTimeout(t);
  }, [health]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => clearToast(), 4200);
    return () => clearTimeout(t);
  }, [toast, clearToast]);

  if (phase !== 'playing') return null;

  const activeMission = getActiveMission(missions);
  const activeSide = getActiveSideMission(sideMissions, activeSideMissionId);
  const completedCount = missions.filter((m) => m.status === 'completed').length;
  const rep = getReputationStatus(reputationXp);
  const hpPct = Math.max(0, Math.min(100, (health / maxHealth) * 100));
  const ghostHpPct = Math.max(hpPct, Math.min(100, (ghostHealth / maxHealth) * 100));
  const stamPct = Math.max(0, Math.min(100, (stamina / maxStamina) * 100));
  const activeFleetSpec = activeFleetVehicleId ? getVehicleSpec(activeFleetVehicleId) : undefined;
  const inAnyVehicle = isRiding || isDrivingTractor || Boolean(activeFleetSpec);

  const WeatherIcon =
    settings.weather === 'rain' ? CloudRain : settings.weather === 'haze' ? CloudFog : Sun;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none safe-top safe-bottom safe-left safe-right">
      {/* Top-Left Status Cluster */}
      <div className="absolute left-2.5 sm:left-3.5 top-2.5 sm:top-3.5 flex flex-col gap-1.5 sm:gap-2">
        <div className="w-[162px] sm:w-[238px] rounded-lg border border-[#e3a849]/45 ring-1 ring-inset ring-[#e3a849]/15 bg-[#150f0a]/90 p-2 sm:p-2.5 shadow-lg">
          {/* Health Bar */}
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#f2dcc0]">
            <span>HP</span>
            <span className="font-mono-num">{Math.round(health)}</span>
          </div>
          <div className="relative mt-1 h-2 sm:h-2.5 w-full overflow-hidden rounded-sm bg-[#2b1f15]">
            <div
              style={{ width: `${ghostHpPct}%` }}
              className="absolute inset-y-0 left-0 bg-[#f09b59]/70 transition-all duration-300"
            />
            <div style={{ width: `${hpPct}%` }} className="relative h-full bg-[#d94a38]" />
          </div>

          {/* Stamina Bar */}
          <div className="mt-1.5 sm:mt-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#f2dcc0]">
            <span>STAMINA</span>
            <span className="font-mono-num">{Math.round(stamina)}</span>
          </div>
          <div className="mt-1 h-1.5 sm:h-2 w-full overflow-hidden rounded-sm bg-[#2b1f15]">
            <div style={{ width: `${stamPct}%` }} className="h-full bg-[#e3a849]" />
          </div>

          {/* Wallet, Reputation & Clock */}
          <div className="mt-2 sm:mt-2.5 flex items-center justify-between border-t border-[#e3a849]/20 pt-1.5 sm:pt-2">
            <div>
              <div className="text-[9px] font-bold uppercase tracking-wider text-[#bfa88a]">
                WALLET · LV.{rep.tier.level}
              </div>
              <div
                data-testid="hud-wallet"
                className="font-mono-num text-sm sm:text-lg font-extrabold leading-tight text-[#8ee38c] hud-text-shadow"
              >
                ₹{wallet.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="text-right">
              <div className="flex items-center justify-end gap-1 text-[9px] sm:text-[10px] font-bold text-[#e3a849]">
                <WeatherIcon className="h-3 w-3" />
                <span>DAY {dayNumber}</span>
              </div>
              <div className="font-mono-num text-[10px] sm:text-xs font-bold text-[#f7efe2]">
                {formatClockTime(worldTimeHours)}
              </div>
            </div>
          </div>
        </div>

        {/* Region & District Plaque */}
        <div className="inline-flex max-w-[172px] sm:max-w-[304px] items-center justify-between rounded border border-[#e3a849]/35 border-l-2 border-l-[#d9623b] bg-[#150f0a]/88 px-2 sm:px-2.5 py-1 text-[10px] sm:text-[11px] font-semibold text-[#f5ca7b]">
          <span className="truncate">
            <span className="font-extrabold text-[#ffd88a]">{REGION_LABELS[region].name}</span> · {locationName}
          </span>
          <span
            data-testid="hud-rep-badge"
            className="ml-2 hidden sm:inline shrink-0 text-[9px] font-bold uppercase text-[#cbb89d]"
          >
            {rep.tier.title}
          </span>
        </div>

        {/* Peaceful Sacred Zone Banner */}
        {sacredZoneName && (
          <div className="inline-flex max-w-[172px] sm:max-w-[304px] items-center gap-1.5 rounded border border-[#8ee38c]/45 bg-[#122014]/90 px-2 py-0.5 text-[10px] font-bold text-[#9ff0a2]">
            <Sparkles className="h-3 w-3 shrink-0" />
            <span className="truncate">Sacred Zone · {sacredZoneName}</span>
          </div>
        )}

        {/* Mobile compact mission banner stacked cleanly below Location (hidden during active boss/race bars) */}
        {!combat.active && !race.active && (activeSide || activeMission) && (
          <div className="sm:hidden max-w-[205px] rounded border border-[#e3a849]/30 bg-[#150f0a]/88 px-2.5 py-1.5">
            <div className="text-[9px] font-extrabold uppercase tracking-wider text-[#e3a849]">
              {activeSide
                ? `SIDE: ${activeSide.def.title}`
                : `${activeMission?.def.title} · +₹${activeMission?.def.reward}`}
            </div>
            <div className="text-[11px] leading-snug text-[#f2e4ce]">
              {activeSide ? activeSide.step.label : activeMission?.step.label}
            </div>
          </div>
        )}
      </div>

      {/* Top-Center Combat / Boss Bar or Race Bar or Toast Banner */}
      {combat.active ? (
        <div
          data-testid="hud-boss-bar"
          className="absolute left-1/2 top-[178px] sm:top-4 w-[290px] sm:w-[420px] -translate-x-1/2 rounded-xl border border-[#e84830]/75 bg-[#1b0e0c]/95 px-4 py-2.5 shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Swords className="h-4 w-4 text-[#ff6c57]" />
              <span className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-wide text-[#fff2e6]">
                {combat.enemyName}
              </span>
            </div>
            <span className="rounded bg-[#8c2318] px-2 py-0.5 text-[10px] font-bold uppercase text-[#ffd8cf]">
              {combat.stageLabel}
            </span>
          </div>
          <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#361712]">
            <div
              style={{ width: `${Math.max(0, (combat.enemyHp / Math.max(1, combat.enemyMaxHp)) * 100)}%` }}
              className="h-full bg-[#e84830] transition-all duration-150"
            />
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-[#e8c6bc]">
            <span>Press F to Strike · Space to Jump Shockwave</span>
            <span className="font-mono-num font-bold">
              {combat.enemyHp}/{combat.enemyMaxHp}
            </span>
          </div>
        </div>
      ) : race.active ? (
        <div
          data-testid="hud-race-bar"
          className="absolute left-1/2 top-[178px] sm:top-4 -translate-x-1/2 rounded-xl border border-[#ffbf38]/70 bg-[#18110b]/95 px-4 py-2 text-center shadow-xl"
        >
          <div className="text-[10px] font-extrabold uppercase tracking-widest text-[#ffd06b]">
            {race.mode === 'street_race' ? 'CLOSED STREET RACE' : 'MOTORCYCLE TIME TRIAL'} · CHECKPOINT{' '}
            {race.checkpointIndex + 1}/{race.checkpoints.length}
          </div>
          <div className="font-mono-num text-base font-extrabold text-[#fff4db]">
            {race.elapsedSec.toFixed(1)}s{' '}
            <span className="text-xs font-normal text-[#cbb89d]">/ Target {race.targetSec}s</span>
          </div>
        </div>
      ) : (
        toast && (
          <div className="hidden sm:block absolute left-1/2 top-4 -translate-x-1/2 rounded-lg border border-[#e3a849]/60 bg-[#18110b]/95 px-4 py-2 text-center shadow-xl">
            <div
              className={`text-xs font-extrabold uppercase tracking-wide ${
                toast.tone === 'gold'
                  ? 'text-[#ffd06b]'
                  : toast.tone === 'green'
                    ? 'text-[#8ee38c]'
                    : toast.tone === 'red'
                      ? 'text-[#f27b6b]'
                      : 'text-[#f7efe2]'
              }`}
            >
              {toast.title}
            </div>
            {toast.detail && <div className="mt-0.5 text-xs text-[#e6d5bc]">{toast.detail}</div>}
          </div>
        )
      )}

      {/* Top-Right Utility Controls & Vehicle Speedometer */}
      <div className="absolute right-2.5 sm:right-3.5 top-2.5 sm:top-3.5 flex flex-col items-end gap-2">
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Open mission journal"
            onClick={(e) => {
              e.currentTarget.blur();
              setJournalOpen(true);
            }}
            className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg border border-[#e3a849]/40 bg-[#18120c]/90 text-[#f5ca7b] hover:bg-[#2a1f14]"
          >
            <BookOpen className="h-4 w-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Open camera"
            onClick={(e) => {
              e.currentTarget.blur();
              openActivity('photo_hunt');
            }}
            className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-[#e3a849]/40 bg-[#18120c]/90 text-[#f5ca7b] hover:bg-[#2a1f14]"
          >
            <Camera className="h-4 w-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Open town map"
            onClick={(e) => {
              e.currentTarget.blur();
              setFullMapOpen(true);
            }}
            className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg border border-[#e3a849]/40 bg-[#18120c]/90 text-[#f5ca7b] hover:bg-[#2a1f14]"
          >
            <Map className="h-4 w-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Open vehicle showroom"
            onClick={(e) => {
              e.currentTarget.blur();
              setShowroomOpen(true);
            }}
            className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-[#e3a849]/40 bg-[#18120c]/90 text-[#f5ca7b] hover:bg-[#2a1f14]"
          >
            <Car className="h-4 w-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Open bazaar shop"
            onClick={(e) => {
              e.currentTarget.blur();
              setShopOpen(true);
            }}
            className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-[#e3a849]/40 bg-[#18120c]/90 text-[#f5ca7b] hover:bg-[#2a1f14]"
          >
            <ShoppingBag className="h-4 w-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={settings.muted ? 'Unmute audio' : 'Mute audio'}
            onClick={(e) => {
              e.currentTarget.blur();
              updateSettings({ muted: !settings.muted });
            }}
            className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-[#e3a849]/40 bg-[#18120c]/90 text-[#f5ca7b] hover:bg-[#2a1f14]"
          >
            {settings.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause game"
            onClick={(e) => {
              e.currentTarget.blur();
              setPhase('paused');
            }}
            className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-[#e3a849]/40 bg-[#18120c]/90 text-[#f5ca7b] hover:bg-[#2a1f14]"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>

        {/* Vehicle Speedometer */}
        {inAnyVehicle && (
          <div
            data-testid="hud-speedometer"
            className="min-w-[144px] rounded-lg border border-[#e3a849]/50 bg-[#17110b]/92 px-3 py-1.5 sm:px-3.5 sm:py-2 text-right shadow-lg"
          >
            <div className="text-[9px] font-bold uppercase tracking-widest text-[#e3a849]">
              {activeFleetSpec
                ? activeFleetSpec.name.toUpperCase()
                : isDrivingTractor
                  ? 'VILLAGE TRACTOR'
                  : activeVehicleId === 'chambal_cruiser'
                    ? 'DESI BULLET 500'
                    : 'RAJDOOT 350'}
              {!isDrivingTractor && !activeFleetSpec && (ownedVehicles.length > 0 ? ' · OWNED' : ' · TEST RIDE')}
            </div>
            <div className="flex items-baseline justify-end gap-1.5">
              {activeFleetSpec?.category === 'air' && (
                <span className="mr-1 rounded bg-[#1f4e78]/80 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#9de3ff]">
                  ALT {fleetAltitude}m
                </span>
              )}
              {isRiding && (
                <span
                  data-testid="hud-bike-gear"
                  className="mr-1 rounded bg-[#2c2116] px-1.5 py-0.5 font-mono-num text-[10px] font-extrabold text-[#ffd88a]"
                >
                  G{vehicleGear}
                </span>
              )}
              <span className="font-mono-num text-2xl sm:text-3xl font-extrabold leading-none text-[#fff4db]">
                {speedKmh}
              </span>
              <span className="text-[10px] font-bold text-[#cbb89d]">KM/H</span>
            </div>
            {isRiding && (
              <div className="mt-1.5">
                <div className="h-1.5 w-full overflow-hidden rounded-sm bg-[#2b1f15]">
                  <div
                    style={{ width: `${Math.max(8, Math.min(100, vehicleRpmPct))}%` }}
                    className={`h-full transition-all duration-75 ${
                      vehicleRpmPct > 84
                        ? 'bg-[#e84830]'
                        : vehicleRpmPct > 55
                          ? 'bg-[#e3a849]'
                          : 'bg-[#8ee38c]'
                    }`}
                  />
                </div>
                <div className="mt-1 flex items-center justify-between text-[9px] font-bold uppercase tracking-wide text-[#cbb89d]">
                  <span className={hornActive ? 'text-[#ffd06b]' : ''}>
                    {hornActive ? 'HORN ON' : '[H] Horn'}
                  </span>
                  <span>[Space] Drift</span>
                </div>
              </div>
            )}
            {activeFleetSpec && activeFleetSpec.energyType !== 'manual' && (
              <div className="mt-1.5">
                <div className="flex items-center justify-between text-[9px] font-bold uppercase text-[#bfa88a]">
                  <span>{activeFleetSpec.energyType === 'battery' ? 'BATTERY' : 'FUEL'}</span>
                  <span className="font-mono-num text-[#f5ca7b]">{Math.round(fleetEnergyPct)}%</span>
                </div>
                <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-sm bg-[#2b1f15]">
                  <div
                    style={{ width: `${Math.max(0, Math.min(100, fleetEnergyPct))}%` }}
                    className={`h-full ${
                      fleetEnergyPct < 20
                        ? 'bg-[#e84830]'
                        : activeFleetSpec.energyType === 'battery'
                          ? 'bg-[#52e3f7]'
                          : 'bg-[#8ee38c]'
                    }`}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom-Left Minimap + Current Mission Card (Desktop / Tablet) */}
      {!activeDialogue && (
        <div className="hidden sm:flex absolute bottom-3.5 left-3.5 items-end gap-3">
          <Minimap />

          <div
            data-testid="hud-mission"
            className="pointer-events-auto max-w-[280px] rounded-lg border border-[#e3a849]/40 border-l-2 border-l-[#e3a849] ring-1 ring-inset ring-[#e3a849]/10 bg-[#150f0a]/90 p-3 shadow-lg"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#e3a849]">
                STORY {completedCount}/{MAIN_STORY_MISSIONS.length}
              </span>
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setJournalOpen(true)}
                className="text-[10px] font-bold uppercase text-[#6ad1e3] hover:underline"
              >
                Journal [J]
              </button>
            </div>

            {activeMission ? (
              <>
                <div className="mt-0.5 font-display text-sm font-bold text-[#fff3d6]">
                  {activeMission.def.title}{' '}
                  <span className="font-mono-num text-[11px] font-bold text-[#8ee38c]">
                    +₹{activeMission.def.reward}
                  </span>
                </div>
                <div className="mt-1 text-xs leading-snug text-[#e2d2ba]">
                  {activeMission.step.label}
                </div>
                {activeMission.step.requiredDistance && (
                  <div className="mt-1 font-mono-num text-[10px] font-semibold text-[#f5ca7b]">
                    Progress:{' '}
                    {Math.min(
                      Math.round(activeMission.state.progressDistance),
                      activeMission.step.requiredDistance,
                    )}
                    m / {activeMission.step.requiredDistance}m
                  </div>
                )}
              </>
            ) : (
              <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-[#9ff0a2]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Purana Shahar Liberated! Bhau Defeated!
              </div>
            )}

            {activeSide && (
              <div className="mt-2 border-t border-[#e3a849]/20 pt-1.5">
                <div className="text-[9px] font-extrabold uppercase tracking-wider text-[#6ad1e3]">
                  SIDE MISSION · {activeSide.def.title}
                </div>
                <div className="text-[11px] leading-snug text-[#d4f0f5]">{activeSide.step.label}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Contextual Interaction Prompt (desktop keyboard prompt; mobile uses MobileControls buttons) */}
      {interactionTarget && !activeDialogue && settings.mobileControls !== 'on' && (
        <div
          className={`${
            settings.mobileControls === 'off' ? 'block' : 'hidden md:block'
          } absolute bottom-7 left-1/2 -translate-x-1/2 pointer-events-auto`}
        >
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              if (interactionTarget.type === 'combat' && combat.active) {
                engineRef.current?.triggerMobileStrike();
              } else {
                engineRef.current?.triggerMobileInteract();
              }
            }}
            className="flex items-center gap-2.5 rounded-lg border border-[#ffcf70]/70 bg-[#1b130b]/95 px-4 py-2 shadow-xl hover:bg-[#291d11]"
          >
            <span className="flex h-6 min-w-[24px] items-center justify-center rounded bg-[#e3a849] px-1.5 font-mono-num text-xs font-extrabold text-[#1a120b]">
              {interactionTarget.type === 'combat' ? 'F' : 'E'}
            </span>
            <div className="text-left">
              <div className="text-xs font-bold text-[#fff4db]">{interactionTarget.label}</div>
              {interactionTarget.sublabel && (
                <div className="text-[10px] text-[#cbb89d]">{interactionTarget.sublabel}</div>
              )}
            </div>
          </button>
        </div>
      )}

      <MobileControls engineRef={engineRef} />
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { Map, ShoppingBag, Volume2, VolumeX, Pause, Sun, CloudRain, CloudFog, CheckCircle2 } from 'lucide-react';
import type { DesiFrontierEngine } from '../../game/engine/DesiFrontierEngine';
import { getActiveMission, MISSIONS } from '../../game/missions/missionLogic';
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
  const worldTimeHours = useGameStore((s) => s.worldTimeHours);
  const dayNumber = useGameStore((s) => s.dayNumber);
  const locationName = useGameStore((s) => s.locationName);
  const isRiding = useGameStore((s) => s.isRiding);
  const speedKmh = useGameStore((s) => s.speedKmh);
  const activeVehicleId = useGameStore((s) => s.activeVehicleId);
  const ownedVehicles = useGameStore((s) => s.ownedVehicles);
  const missions = useGameStore((s) => s.missions);
  const interactionTarget = useGameStore((s) => s.interactionTarget);
  const toast = useGameStore((s) => s.toast);
  const clearToast = useGameStore((s) => s.clearToast);
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const setPhase = useGameStore((s) => s.setPhase);
  const setShopOpen = useGameStore((s) => s.setShopOpen);
  const setFullMapOpen = useGameStore((s) => s.setFullMapOpen);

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
  const completedCount = missions.filter((m) => m.status === 'completed').length;
  const hpPct = Math.max(0, Math.min(100, (health / maxHealth) * 100));
  const ghostHpPct = Math.max(hpPct, Math.min(100, (ghostHealth / maxHealth) * 100));
  const stamPct = Math.max(0, Math.min(100, (stamina / maxStamina) * 100));

  const WeatherIcon =
    settings.weather === 'rain' ? CloudRain : settings.weather === 'haze' ? CloudFog : Sun;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none safe-top safe-bottom safe-left safe-right">
      {/* Top-Left Status Cluster */}
      <div className="absolute left-3 sm:left-3.5 top-3 sm:top-3.5 flex flex-col gap-1.5 sm:gap-2">
        <div className="w-[186px] sm:w-[238px] rounded-lg border border-[#e3a849]/35 bg-[#150f0a]/88 p-2 sm:p-2.5 shadow-lg">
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
            <div
              style={{ width: `${hpPct}%` }}
              className="relative h-full bg-[#d94a38]"
            />
          </div>

          {/* Stamina Bar */}
          <div className="mt-1.5 sm:mt-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#f2dcc0]">
            <span>STAMINA</span>
            <span className="font-mono-num">{Math.round(stamina)}</span>
          </div>
          <div className="mt-1 h-1.5 sm:h-2 w-full overflow-hidden rounded-sm bg-[#2b1f15]">
            <div
              style={{ width: `${stamPct}%` }}
              className="h-full bg-[#e3a849]"
            />
          </div>

          {/* Wallet & Clock */}
          <div className="mt-2 sm:mt-2.5 flex items-center justify-between border-t border-[#e3a849]/20 pt-1.5 sm:pt-2">
            <div>
              <div className="text-[9px] font-bold uppercase tracking-wider text-[#bfa88a]">
                WALLET
              </div>
              <div
                data-testid="hud-wallet"
                className="font-mono-num text-base sm:text-lg font-extrabold leading-tight text-[#8ee38c] hud-text-shadow"
              >
                ₹{wallet.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="text-right">
              <div className="flex items-center justify-end gap-1 text-[9px] sm:text-[10px] font-bold text-[#e3a849]">
                <WeatherIcon className="h-3 w-3" />
                <span>DAY {dayNumber}</span>
              </div>
              <div className="font-mono-num text-[11px] sm:text-xs font-bold text-[#f7efe2]">
                {formatClockTime(worldTimeHours)}
              </div>
            </div>
          </div>
        </div>

        {/* Location Plaque */}
        <div className="inline-flex max-w-[186px] sm:max-w-[238px] items-center rounded border border-[#e3a849]/30 bg-[#150f0a]/85 px-2.5 py-1 text-[10px] sm:text-[11px] font-semibold text-[#f5ca7b]">
          {locationName}
        </div>

        {/* Mobile compact mission banner stacked cleanly below Location */}
        {activeMission && (
          <div className="sm:hidden max-w-[205px] rounded border border-[#e3a849]/30 bg-[#150f0a]/88 px-2.5 py-1.5">
            <div className="text-[9px] font-extrabold uppercase tracking-wider text-[#e3a849]">
              {activeMission.def.title} · +₹{activeMission.def.reward}
            </div>
            <div className="text-[11px] leading-snug text-[#f2e4ce]">{activeMission.step.label}</div>
          </div>
        )}
      </div>

      {/* Top-Center Toast Banner */}
      {toast && (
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
      )}

      {/* Top-Right Utility Controls & Vehicle Speedometer */}
      <div className="absolute right-3 sm:right-3.5 top-3 sm:top-3.5 flex flex-col items-end gap-2">
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Open town map"
            onClick={(e) => {
              e.currentTarget.blur();
              setFullMapOpen(true);
            }}
            className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-[#e3a849]/40 bg-[#18120c]/90 text-[#f5ca7b] hover:bg-[#2a1f14]"
          >
            <Map className="h-4 w-4" />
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

        {/* Motorcycle Speedometer */}
        {isRiding && (
          <div
            data-testid="hud-speedometer"
            className="rounded-lg border border-[#e3a849]/50 bg-[#17110b]/92 px-3 py-1.5 sm:px-3.5 sm:py-2 text-right shadow-lg"
          >
            <div className="text-[9px] font-bold uppercase tracking-widest text-[#e3a849]">
              {activeVehicleId === 'chambal_cruiser' ? 'DESI BULLET 500' : 'RAJDOOT 350'}
              {ownedVehicles.length > 0 ? ' · OWNED' : ' · TEST RIDE'}
            </div>
            <div className="flex items-baseline justify-end gap-1.5">
              <span className="font-mono-num text-2xl sm:text-3xl font-extrabold leading-none text-[#fff4db]">
                {speedKmh}
              </span>
              <span className="text-[10px] font-bold text-[#cbb89d]">KM/H</span>
            </div>
          </div>
        )}
      </div>

      {/* Bottom-Left Minimap + Current Mission Card (Desktop / Tablet) */}
      <div className="hidden sm:flex absolute bottom-3.5 left-3.5 items-end gap-3">
        <Minimap />

        <div
          data-testid="hud-mission"
          className="max-w-[270px] rounded-lg border border-[#e3a849]/35 bg-[#150f0a]/90 p-3 shadow-lg"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#e3a849]">
              MISSION {completedCount}/{MISSIONS.length}
            </span>
            {activeMission && (
              <span className="font-mono-num text-[11px] font-bold text-[#8ee38c]">
                +₹{activeMission.def.reward}
              </span>
            )}
          </div>

          {activeMission ? (
            <>
              <div className="mt-0.5 font-display text-sm font-bold text-[#fff3d6]">
                {activeMission.def.title}
              </div>
              <div className="mt-1 text-xs leading-snug text-[#e2d2ba]">
                {activeMission.step.label}
              </div>
              {activeMission.step.requiredDistance && (
                <div className="mt-1 font-mono-num text-[10px] font-semibold text-[#f5ca7b]">
                  Progress: {Math.min(
                    Math.round(activeMission.state.progressDistance),
                    activeMission.step.requiredDistance,
                  )}m / {activeMission.step.requiredDistance}m
                </div>
              )}
            </>
          ) : (
            <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-[#9ff0a2]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Chapter 1 Complete! Free-roam Brajpur.
            </div>
          )}
        </div>
      </div>

      {/* Contextual Interaction Prompt */}
      {interactionTarget && (
        <div className="absolute bottom-7 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              engineRef.current?.triggerMobileInteract();
            }}
            className="flex items-center gap-2.5 rounded-lg border border-[#ffcf70]/70 bg-[#1b130b]/95 px-4 py-2 shadow-xl hover:bg-[#291d11]"
          >
            <span className="flex h-6 min-w-[24px] items-center justify-center rounded bg-[#e3a849] px-1.5 font-mono-num text-xs font-extrabold text-[#1a120b]">
              E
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

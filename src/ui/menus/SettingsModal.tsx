import React from 'react';
import { X } from 'lucide-react';
import type { WeatherType } from '../../config/gameConfig';
import { useGameStore } from '../../store/gameStore';

export const SettingsModal: React.FC = () => {
  const settingsOpen = useGameStore((s) => s.settingsOpen);
  const setSettingsOpen = useGameStore((s) => s.setSettingsOpen);
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);

  if (!settingsOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 pointer-events-auto">
      <div className="w-full max-w-md rounded-xl border border-[#e3a849]/50 bg-[#18120c] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#e3a849]/20 pb-3">
          <h2 className="font-display text-xl font-bold text-[#ffdf9e]">SETTINGS</h2>
          <button
            type="button"
            aria-label="Close settings"
            onClick={() => setSettingsOpen(false)}
            className="rounded-lg border border-[#e3a849]/30 bg-[#261c12] p-1.5 text-[#f5dfb6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-sm">
          <div>
            <div className="flex justify-between text-xs font-semibold text-[#e6d5bc]">
              <span>Camera Distance</span>
              <span className="font-mono-num text-[#e3a849]">{settings.cameraDistance.toFixed(1)}m</span>
            </div>
            <input
              type="range"
              min={3.5}
              max={9.5}
              step={0.2}
              value={settings.cameraDistance}
              onChange={(e) => updateSettings({ cameraDistance: Number(e.target.value) })}
              className="mt-1.5 w-full accent-[#e3a849]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-[#e6d5bc]">
              <span>Mouse Look Sensitivity</span>
              <span className="font-mono-num text-[#e3a849]">{settings.mouseSensitivity.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.0}
              step={0.1}
              value={settings.mouseSensitivity}
              onChange={(e) => updateSettings({ mouseSensitivity: Number(e.target.value) })}
              className="mt-1.5 w-full accent-[#e3a849]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-[#e6d5bc]">
              <span>Master Volume</span>
              <span className="font-mono-num text-[#e3a849]">{Math.round(settings.masterVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.masterVolume}
              onChange={(e) => updateSettings({ masterVolume: Number(e.target.value) })}
              className="mt-1.5 w-full accent-[#e3a849]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#e6d5bc]">Weather</label>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {(['clear', 'haze', 'rain'] as WeatherType[]).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => updateSettings({ weather: w })}
                  className={`rounded-lg border py-1.5 text-xs font-bold uppercase ${
                    settings.weather === w
                      ? 'border-[#e3a849] bg-[#e3a849] text-[#1a120b]'
                      : 'border-[#e3a849]/30 bg-[#241a11] text-[#e6d5bc]'
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#e6d5bc]">Mobile Touch Controls</label>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {(['auto', 'on', 'off'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => updateSettings({ mobileControls: m })}
                  className={`rounded-lg border py-1.5 text-xs font-bold uppercase ${
                    settings.mobileControls === m
                      ? 'border-[#e3a849] bg-[#e3a849] text-[#1a120b]'
                      : 'border-[#e3a849]/30 bg-[#241a11] text-[#e6d5bc]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSettingsOpen(false)}
          className="mt-6 w-full rounded-lg bg-[#e3a849] py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#1a120b]"
        >
          Done
        </button>
      </div>
    </div>
  );
};

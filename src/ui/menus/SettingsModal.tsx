import React from 'react';
import { X } from 'lucide-react';
import type {
  CrowdDensity,
  GraphicsQuality,
  SeasonalWaterLevel,
  VoiceLanguage,
  WeatherType,
} from '../../config/gameConfig';
import { useGameStore } from '../../store/gameStore';

const VOICE_LANG_CHOICES: Array<{ id: VoiceLanguage; label: string }> = [
  { id: 'hi', label: 'Hindi · हिन्दी' },
  { id: 'en', label: 'English' },
  { id: 'hinglish', label: 'Hinglish' },
];

const WATER_SEASON_CHOICES: Array<{ id: SeasonalWaterLevel; label: string }> = [
  { id: 'normal', label: 'Normal' },
  { id: 'monsoon_high', label: 'Monsoon' },
  { id: 'low_season', label: 'Dry Low' },
];

const QUALITY_CHOICES: GraphicsQuality[] = ['low', 'medium', 'high'];
const CROWD_CHOICES: CrowdDensity[] = ['low', 'medium', 'high'];

export const SettingsModal: React.FC = () => {
  const settingsOpen = useGameStore((s) => s.settingsOpen);
  const setSettingsOpen = useGameStore((s) => s.setSettingsOpen);
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);

  if (!settingsOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 pointer-events-auto">
      <div className="flex max-h-[88vh] w-full max-w-md flex-col rounded-xl border border-[#e3a849]/50 bg-[#18120c] p-5 shadow-2xl">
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

        <div className="mt-4 space-y-4 overflow-y-auto pr-1 text-sm">
          {/* Voice Language & Subtitles */}
          <div>
            <label className="block text-xs font-semibold text-[#e6d5bc]">
              NPC Voice Language
            </label>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {VOICE_LANG_CHOICES.map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => updateSettings({ voiceLanguage: lang.id })}
                  className={`rounded-lg border py-1.5 text-xs font-bold ${
                    settings.voiceLanguage === lang.id
                      ? 'border-[#e3a849] bg-[#e3a849] text-[#1a120b]'
                      : 'border-[#e3a849]/30 bg-[#241a11] text-[#e6d5bc]'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => updateSettings({ voiceEnabled: !settings.voiceEnabled })}
              className={`rounded-lg border py-2 text-xs font-bold ${
                settings.voiceEnabled
                  ? 'border-[#e3a849] bg-[#2f2316] text-[#ffdf9e]'
                  : 'border-[#e3a849]/25 bg-[#1b140d] text-[#9e8b74]'
              }`}
            >
              NPC Voice: {settings.voiceEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ subtitlesEnabled: !settings.subtitlesEnabled })}
              className={`rounded-lg border py-2 text-xs font-bold ${
                settings.subtitlesEnabled
                  ? 'border-[#e3a849] bg-[#2f2316] text-[#ffdf9e]'
                  : 'border-[#e3a849]/25 bg-[#1b140d] text-[#9e8b74]'
              }`}
            >
              Subtitles: {settings.subtitlesEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Independent Audio Volumes */}
          <div>
            <div className="flex justify-between text-xs font-semibold text-[#e6d5bc]">
              <span>Master Volume</span>
              <span className="font-mono-num text-[#e3a849]">
                {Math.round(settings.masterVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              aria-label="Master Volume"
              min={0}
              max={1}
              step={0.05}
              value={settings.masterVolume}
              onChange={(e) => updateSettings({ masterVolume: Number(e.target.value) })}
              className="mt-1.5 w-full accent-[#e3a849]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-[#e6d5bc]">
              <span>NPC Voice Volume</span>
              <span className="font-mono-num text-[#e3a849]">
                {Math.round(settings.voiceVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              aria-label="NPC Voice Volume"
              min={0}
              max={1}
              step={0.05}
              value={settings.voiceVolume}
              onChange={(e) => updateSettings({ voiceVolume: Number(e.target.value) })}
              className="mt-1.5 w-full accent-[#e3a849]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-[#e6d5bc]">
              <span>Music Volume</span>
              <span className="font-mono-num text-[#e3a849]">
                {Math.round(settings.musicVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              aria-label="Music Volume"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) => updateSettings({ musicVolume: Number(e.target.value) })}
              className="mt-1.5 w-full accent-[#e3a849]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-[#e6d5bc]">
              <span>Sound Effects Volume</span>
              <span className="font-mono-num text-[#e3a849]">
                {Math.round(settings.sfxVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              aria-label="Sound Effects Volume"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => updateSettings({ sfxVolume: Number(e.target.value) })}
              className="mt-1.5 w-full accent-[#e3a849]"
            />
          </div>

          {/* Camera & Controls */}
          <div>
            <div className="flex justify-between text-xs font-semibold text-[#e6d5bc]">
              <span>Camera Distance</span>
              <span className="font-mono-num text-[#e3a849]">
                {settings.cameraDistance.toFixed(1)}m
              </span>
            </div>
            <input
              type="range"
              aria-label="Camera Distance"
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
              <span className="font-mono-num text-[#e3a849]">
                {settings.mouseSensitivity.toFixed(1)}x
              </span>
            </div>
            <input
              type="range"
              aria-label="Mouse Look Sensitivity"
              min={0.4}
              max={2.0}
              step={0.1}
              value={settings.mouseSensitivity}
              onChange={(e) => updateSettings({ mouseSensitivity: Number(e.target.value) })}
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
                  aria-label={`Weather: ${w}`}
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
            <label className="block text-xs font-semibold text-[#e6d5bc]">
              Yamuna Seasonal Water Level
            </label>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {WATER_SEASON_CHOICES.map((ws) => (
                <button
                  key={ws.id}
                  type="button"
                  aria-label={`Yamuna Water Level: ${ws.label}`}
                  onClick={() => updateSettings({ waterSeason: ws.id })}
                  className={`rounded-lg border py-1.5 text-xs font-bold ${
                    settings.waterSeason === ws.id
                      ? 'border-[#e3a849] bg-[#e3a849] text-[#1a120b]'
                      : 'border-[#e3a849]/30 bg-[#241a11] text-[#e6d5bc]'
                  }`}
                >
                  {ws.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#e6d5bc]">
              Graphics Quality
            </label>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {QUALITY_CHOICES.map((q) => (
                <button
                  key={q}
                  type="button"
                  aria-label={`Graphics Quality: ${q}`}
                  onClick={() => updateSettings({ graphicsQuality: q })}
                  className={`rounded-lg border py-1.5 text-xs font-bold uppercase ${
                    settings.graphicsQuality === q
                      ? 'border-[#e3a849] bg-[#e3a849] text-[#1a120b]'
                      : 'border-[#e3a849]/30 bg-[#241a11] text-[#e6d5bc]'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#e6d5bc]">
              NPC Crowd Density
            </label>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {CROWD_CHOICES.map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-label={`NPC Crowd Density: ${d}`}
                  onClick={() => updateSettings({ crowdDensity: d })}
                  className={`rounded-lg border py-1.5 text-xs font-bold uppercase ${
                    settings.crowdDensity === d
                      ? 'border-[#e3a849] bg-[#e3a849] text-[#1a120b]'
                      : 'border-[#e3a849]/30 bg-[#241a11] text-[#e6d5bc]'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#e6d5bc]">
              Mobile Touch Controls
            </label>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {(['auto', 'on', 'off'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-label={`Mobile Touch Controls: ${m}`}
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
          className="mt-5 w-full rounded-lg bg-[#e3a849] py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#1a120b]"
        >
          Done
        </button>
      </div>
    </div>
  );
};

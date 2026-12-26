import {
  NPC_VOICE_PROFILES,
  resolveDialogueText,
  type DialogueLineRecord,
} from '../../config/dialogueData';
import type { VoiceLanguage } from '../../config/gameConfig';
import type { AudioEngine } from './audioEngine';
import {
  computeEmotionProsody,
  computeWordSpans,
  pickBestSpeechVoice,
  type WordTimingSpan,
} from './npcVoiceLogic';

export interface VoicePlaybackSnapshot {
  isSpeaking: boolean;
  npcId: string | null;
  dialogueId: string | null;
  activeWordIndex: number;
  wordCount: number;
  mouthOpen: number;
  mode: 'asset' | 'speech_synthesis' | 'subtitle_only' | 'idle';
  audioBlocked: boolean;
  hasHindiVoice: boolean;
}

type VoiceListener = (snap: VoicePlaybackSnapshot) => void;

export class NpcVoiceManager {
  private audioEngine: AudioEngine | null = null;
  private listeners = new Set<VoiceListener>();
  private manifestLoaded = false;
  private manifestLoading: Promise<void> | null = null;
  private manifestClips: Record<string, string> = {};
  private audioCache = new Map<string, HTMLAudioElement>();
  private activeAudio: HTMLAudioElement | null = null;
  private activeToken = 0;
  private wordTimer = 0;
  private mouthTimer = 0;
  private cachedVoices: SpeechSynthesisVoice[] = [];
  private voicesBound = false;

  private snapshot: VoicePlaybackSnapshot = {
    isSpeaking: false,
    npcId: null,
    dialogueId: null,
    activeWordIndex: -1,
    wordCount: 0,
    mouthOpen: 0,
    mode: 'idle',
    audioBlocked: false,
    hasHindiVoice: true,
  };

  public attachAudioEngine(engine: AudioEngine | null): void {
    this.audioEngine = engine;
  }

  public subscribe(listener: VoiceListener): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getSnapshot(): VoicePlaybackSnapshot {
    return this.snapshot;
  }

  private emit(partial: Partial<VoicePlaybackSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...partial };
    for (const l of this.listeners) {
      l(this.snapshot);
    }
  }

  private ensureSpeechVoices(): SpeechSynthesisVoice[] {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return [];
    }
    const synth = window.speechSynthesis;
    const list = synth.getVoices();
    if (list.length > 0) {
      this.cachedVoices = list;
    }
    if (!this.voicesBound) {
      this.voicesBound = true;
      synth.addEventListener?.('voiceschanged', () => {
        const next = synth.getVoices();
        if (next.length > 0) {
          this.cachedVoices = next;
        }
      });
    }
    return this.cachedVoices;
  }

  private async ensureManifest(): Promise<void> {
    if (this.manifestLoaded || typeof fetch === 'undefined') return;
    if (this.manifestLoading) {
      await this.manifestLoading;
      return;
    }
    this.manifestLoading = fetch('/audio/voices/manifest.json')
      .then(async (res) => {
        if (res.ok) {
          const data = (await res.json()) as { clips?: Record<string, string> };
          this.manifestClips = data.clips ?? {};
        }
      })
      .catch(() => {
        this.manifestClips = {};
      })
      .finally(() => {
        this.manifestLoaded = true;
      });
    await this.manifestLoading;
  }

  public async playLine(params: {
    line: DialogueLineRecord;
    language: VoiceLanguage;
    voiceEnabled: boolean;
    volume: number; // masterVolume * voiceVolume (0..1)
    userGesture?: boolean;
  }): Promise<void> {
    const { line, language, voiceEnabled, volume, userGesture } = params;

    // Immediately interrupt any prior voice before starting next
    this.stop();
    const token = ++this.activeToken;

    const displayText = resolveDialogueText(line, language);
    const words = displayText.trim().split(/\s+/).filter(Boolean);
    const durationMs = Math.max(
      1400,
      Math.round((line.subtitleTimingMs ?? words.length * 380) / Math.max(0.75, line.speakingSpeed)),
    );
    const spans = computeWordSpans(displayText, durationMs);

    if (!voiceEnabled || volume <= 0.01) {
      this.startWordSync(token, line, spans, 'subtitle_only', false, true);
      return;
    }

    if (userGesture && this.audioEngine) {
      void this.audioEngine.unlockAudio();
    }

    this.audioEngine?.setConversationDucking(true);

    // Tier A: Check voice manifest for pre-recorded asset (progressive + cached, zero 404 console spam)
    await this.ensureManifest();
    if (token !== this.activeToken) return;

    const clipKey = `${line.npcId}/${line.dialogueId}_${language}`;
    const fallbackKey = `${line.npcId}/${line.dialogueId}`;
    const assetUrl = this.manifestClips[clipKey] ?? this.manifestClips[fallbackKey];

    if (assetUrl && typeof Audio !== 'undefined') {
      const played = await this.tryPlayAsset(token, assetUrl, line, spans, volume);
      if (played || token !== this.activeToken) return;
    }

    // Tier B: Browser Web Speech API with distinct NPC persona + graceful Hindi/Hinglish fallback
    if (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined'
    ) {
      const ok = this.tryPlaySpeechSynthesis(token, line, language, spans, volume);
      if (ok) return;
    }

    // Tier C: Graceful subtitle-synchronized cue fallback when TTS is unsupported
    this.startWordSync(token, line, spans, 'subtitle_only', false, false);
  }

  private async tryPlayAsset(
    token: number,
    assetUrl: string,
    line: DialogueLineRecord,
    spans: WordTimingSpan[],
    volume: number,
  ): Promise<boolean> {
    try {
      let audio = this.audioCache.get(assetUrl);
      if (!audio) {
        audio = new Audio(assetUrl);
        audio.preload = 'auto';
        if (this.audioCache.size >= 24) {
          const oldestKey = this.audioCache.keys().next().value;
          if (oldestKey) this.audioCache.delete(oldestKey);
        }
        this.audioCache.set(assetUrl, audio);
      }

      audio.currentTime = 0;
      audio.volume = Math.min(1, Math.max(0, volume));
      audio.playbackRate = line.speakingSpeed;
      this.activeAudio = audio;

      await audio.play();
      if (token !== this.activeToken) {
        audio.pause();
        return true;
      }

      this.startWordSync(token, line, spans, 'asset', false, true);
      audio.onended = () => {
        if (token === this.activeToken) {
          this.stop();
        }
      };
      audio.onerror = () => {
        if (token === this.activeToken) {
          this.stop();
        }
      };
      return true;
    } catch (err) {
      const isAutoplayBlock =
        err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'AbortError');
      if (isAutoplayBlock) {
        this.emit({ audioBlocked: true });
      }
      this.activeAudio = null;
      return false;
    }
  }

  private tryPlaySpeechSynthesis(
    token: number,
    line: DialogueLineRecord,
    language: VoiceLanguage,
    spans: WordTimingSpan[],
    volume: number,
  ): boolean {
    try {
      const synth = window.speechSynthesis;
      synth.cancel();

      const profile = NPC_VOICE_PROFILES[line.npcId] ?? NPC_VOICE_PROFILES.chacha_ram;
      const voices = this.ensureSpeechVoices();
      const selection = pickBestSpeechVoice(voices, language, profile);
      const prosody = computeEmotionProsody(profile, line.emotion, line.speakingSpeed);

      // Keep Devanagari subtitles in UI, while using Hinglish phonetic speech if OS lacks a hi-IN voice
      const spokenText = selection.needsPhoneticFallback
        ? line.hinglishText || line.englishText
        : resolveDialogueText(line, language);

      const utter = new SpeechSynthesisUtterance(spokenText);
      if (selection.voice) {
        utter.voice = selection.voice;
      }
      utter.lang = selection.speechLang;
      utter.pitch = prosody.pitch;
      utter.rate = prosody.rate;
      utter.volume = Math.min(1, Math.max(0, volume));

      this.startWordSync(
        token,
        line,
        spans,
        'speech_synthesis',
        false,
        selection.hasHindiVoice,
      );

      let boundaryFired = false;
      utter.onboundary = (ev) => {
        if (token !== this.activeToken || ev.name !== 'word') return;
        boundaryFired = true;
        const prefix = spokenText.slice(0, ev.charIndex + 1).trim();
        const spokenWordIdx = Math.max(0, prefix.split(/\s+/).length - 1);
        const mappedIdx = Math.min(
          spans.length - 1,
          Math.round((spokenWordIdx / Math.max(1, spokenText.split(/\s+/).length - 1)) * (spans.length - 1)),
        );
        this.emit({ activeWordIndex: mappedIdx, mouthOpen: 0.72 + Math.random() * 0.25 });
      };

      utter.onend = () => {
        if (token === this.activeToken) {
          this.stop();
        }
      };

      utter.onerror = (ev) => {
        if (token !== this.activeToken) return;
        if (ev.error === 'not-allowed') {
          this.emit({ audioBlocked: true });
        }
        // Keep subtitle sync running smoothly cleanly when speech engine rejects silently in headless environments
        if (!boundaryFired) {
          this.emit({ mode: 'subtitle_only' });
        }
      };

      synth.speak(utter);
      return true;
    } catch {
      return false;
    }
  }

  private startWordSync(
    token: number,
    line: DialogueLineRecord,
    spans: WordTimingSpan[],
    mode: VoicePlaybackSnapshot['mode'],
    audioBlocked: boolean,
    hasHindiVoice: boolean,
  ): void {
    clearInterval(this.wordTimer);
    clearInterval(this.mouthTimer);

    const startTime = performance.now();
    this.emit({
      isSpeaking: true,
      npcId: line.npcId,
      dialogueId: line.dialogueId,
      activeWordIndex: 0,
      wordCount: spans.length,
      mouthOpen: 0.45,
      mode,
      audioBlocked,
      hasHindiVoice,
    });

    const totalMs = spans.length > 0 ? spans[spans.length - 1].endMs : 1500;

    this.wordTimer = window.setInterval(() => {
      if (token !== this.activeToken) return;
      const elapsed = performance.now() - startTime;
      const current = spans.find((s) => elapsed >= s.startMs && elapsed <= s.endMs);
      if (current && current.index !== this.snapshot.activeWordIndex) {
        this.emit({ activeWordIndex: current.index });
      }
      if (elapsed >= totalMs + 180) {
        // For subtitle_only mode or if speechSynthesis onend didn't fire in headless sandbox, conclude cleanly
        if (this.snapshot.mode === 'subtitle_only' || elapsed >= totalMs + 1400) {
          this.stop();
        }
      }
    }, 65);

    this.mouthTimer = window.setInterval(() => {
      if (token !== this.activeToken) return;
      const elapsed = performance.now() - startTime;
      const syllableWave =
        0.35 +
        Math.abs(Math.sin(elapsed * 0.017)) * 0.42 +
        Math.abs(Math.cos(elapsed * 0.029)) * 0.23;
      this.emit({ mouthOpen: Number(syllableWave.toFixed(2)) });
    }, 60);
  }

  public stop(): void {
    this.activeToken += 1;
    clearInterval(this.wordTimer);
    clearInterval(this.mouthTimer);

    if (this.activeAudio) {
      this.activeAudio.pause();
      this.activeAudio.currentTime = 0;
      this.activeAudio.onended = null;
      this.activeAudio.onerror = null;
      this.activeAudio = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser speech cleanup errors
      }
    }

    this.audioEngine?.setConversationDucking(false);

    if (this.snapshot.isSpeaking || this.snapshot.mouthOpen > 0) {
      this.emit({
        isSpeaking: false,
        activeWordIndex: -1,
        mouthOpen: 0,
        mode: 'idle',
      });
    }
  }

  public dispose(): void {
    this.stop();
    this.listeners.clear();
    this.audioCache.clear();
  }
}

export const npcVoiceManager = new NpcVoiceManager();

import { Howler } from 'howler';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private masterVolume = 0.75;
  private sfxVolume = 0.75;
  private musicVolume = 0.45;
  private engineTimer = 0;

  // Ambient Indian background score + ducking state
  private musicMasterGain: GainNode | null = null;
  private duckGain: GainNode | null = null;
  private musicStarted = false;
  private musicLoopTimer = 0;
  private musicStep = 0;
  private isDucked = false;
  private unlocked = false;

  private get effectiveSfx(): number {
    return this.muted ? 0 : this.masterVolume * this.sfxVolume;
  }

  private get effectiveMusic(): number {
    return this.muted ? 0 : this.masterVolume * this.musicVolume * 0.22;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().then(() => {
          this.unlocked = true;
          this.startAmbientMusicIfReady();
        }).catch(() => {});
      } else if (this.ctx.state === 'running') {
        this.unlocked = true;
        this.startAmbientMusicIfReady();
      }
    }
    return this.ctx;
  }

  public async unlockAudio(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        return false;
      }
    }
    this.unlocked = this.ctx.state === 'running';
    if (this.unlocked) {
      this.startAmbientMusicIfReady();
    }
    return this.unlocked;
  }

  public isUnlocked(): boolean {
    if (this.ctx && this.ctx.state === 'running') {
      this.unlocked = true;
    }
    return this.unlocked;
  }

  public getContext(): AudioContext | null {
    return this.ensureContext();
  }

  public setSettings(
    muted: boolean,
    masterVolume: number,
    sfxVolume = 0.75,
    musicVolume = 0.45,
  ): void {
    this.muted = muted;
    this.masterVolume = masterVolume;
    this.sfxVolume = sfxVolume;
    this.musicVolume = musicVolume;
    Howler.mute(muted);
    Howler.volume(masterVolume);

    if (this.ctx && this.musicMasterGain) {
      this.musicMasterGain.gain.setTargetAtTime(this.effectiveMusic, this.ctx.currentTime, 0.12);
    }
  }

  public setConversationDucking(active: boolean): void {
    this.isDucked = active;
    if (this.ctx && this.duckGain) {
      const target = active ? 0.22 : 1.0;
      this.duckGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.18);
    }
  }

  private startAmbientMusicIfReady(): void {
    if (this.musicStarted || !this.ctx || this.ctx.state !== 'running') return;
    this.musicStarted = true;

    const ctx = this.ctx;
    this.musicMasterGain = ctx.createGain();
    this.musicMasterGain.gain.value = this.effectiveMusic;
    this.duckGain = ctx.createGain();
    this.duckGain.gain.value = this.isDucked ? 0.22 : 1.0;

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = 620;

    lpf.connect(this.duckGain);
    this.duckGain.connect(this.musicMasterGain);
    this.musicMasterGain.connect(ctx.destination);

    // Gentle Raag Yaman-inspired pentatonic phrase (never noisy, runs softly every 1.4s)
    const scaleHz = [146.83, 185.0, 220.0, 246.94, 293.66, 329.63, 293.66, 220.0];
    this.musicLoopTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted || this.musicVolume <= 0.01) {
        return;
      }
      const now = this.ctx.currentTime;
      // Soft tanpura drone pulse every 4 beats
      if (this.musicStep % 4 === 0) {
        const drone = this.ctx.createOscillator();
        const droneGain = this.ctx.createGain();
        drone.type = 'triangle';
        drone.frequency.setValueAtTime(146.83, now);
        droneGain.gain.setValueAtTime(0.001, now);
        droneGain.gain.linearRampToValueAtTime(0.14, now + 0.6);
        droneGain.gain.exponentialRampToValueAtTime(0.001, now + 4.8);
        drone.connect(droneGain);
        droneGain.connect(lpf);
        drone.start(now);
        drone.stop(now + 4.9);
      }
      // Subtle bansuri-like melody note
      const noteHz = scaleHz[this.musicStep % scaleHz.length];
      const flute = this.ctx.createOscillator();
      const fluteGain = this.ctx.createGain();
      flute.type = 'sine';
      flute.frequency.setValueAtTime(noteHz, now);
      fluteGain.gain.setValueAtTime(0.001, now);
      fluteGain.gain.linearRampToValueAtTime(0.08, now + 0.25);
      fluteGain.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
      flute.connect(fluteGain);
      fluteGain.connect(lpf);
      flute.start(now);
      flute.stop(now + 1.3);

      this.musicStep += 1;
    }, 1450);
  }

  public playFootstep(): void {
    const vol = this.effectiveSfx;
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const pitch = 95 + (Math.random() - 0.5) * 16;
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.06);
    gain.gain.setValueAtTime(0.06 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playJump(): void {
    const vol = this.effectiveSfx;
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.14);
    gain.gain.setValueAtTime(0.09 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playInteraction(): void {
    const vol = this.effectiveSfx;
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.09);
    gain.gain.setValueAtTime(0.1 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playRewardChime(): void {
    const vol = this.effectiveSfx;
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const now = ctx.currentTime + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.12 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.32);
    });
  }

  public playImpact(intensity = 1): void {
    const vol = this.effectiveSfx;
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.16);
    gain.gain.setValueAtTime(Math.min(0.2, 0.12 * intensity) * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public updateMotorcycleThump(dt: number, isRiding: boolean, speedKmh: number): void {
    const vol = this.effectiveSfx;
    if (!isRiding || vol <= 0.001) return;
    const pulseRate = 8 + Math.min(26, speedKmh * 0.28);
    this.engineTimer += dt * pulseRate;
    if (this.engineTimer >= 1) {
      this.engineTimer -= 1;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const baseHz = 54 + Math.min(62, speedKmh * 0.65);
      osc.frequency.setValueAtTime(baseHz, now);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 0.65, now + 0.05);
      gain.gain.setValueAtTime(0.045 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
    }
  }

  public dispose(): void {
    clearInterval(this.musicLoopTimer);
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

import { Howler } from 'howler';

export interface EngineAudioParams {
  active: boolean;
  rpm: number;
  rpmNorm: number; // 0..1
  throttleLoad: number; // 0..1
  speedKmh: number;
  isCruiser?: boolean;
  isTractor?: boolean;
}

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

  // Continuous Motorcycle Engine Synth Graph
  private engineOscMain: OscillatorNode | null = null;
  private engineOscSub: OscillatorNode | null = null;
  private engineOscHarm: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  // Dual-Tone Press-and-Hold Horn Synth Graph
  private hornOscA: OscillatorNode | null = null;
  private hornOscB: OscillatorNode | null = null;
  private hornFilter: BiquadFilterNode | null = null;
  private hornGain: GainNode | null = null;
  private hornActive = false;

  // Continuous Tire Skid Noise Graph
  private skidSource: AudioBufferSourceNode | null = null;
  private skidFilter: BiquadFilterNode | null = null;
  private skidGain: GainNode | null = null;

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

    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.musicMasterGain) {
        this.musicMasterGain.gain.setTargetAtTime(this.effectiveMusic, now, 0.12);
      }
      if (muted || this.effectiveSfx <= 0.001) {
        if (this.engineGain) this.engineGain.gain.setTargetAtTime(0, now, 0.04);
        if (this.hornGain) this.hornGain.gain.setTargetAtTime(0, now, 0.02);
        if (this.skidGain) this.skidGain.gain.setTargetAtTime(0, now, 0.02);
      }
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

  public playLand(intensity = 1): void {
    const vol = this.effectiveSfx;
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(44, now + 0.09);
    const amp = Math.min(0.14, 0.075 * Math.max(0.5, intensity)) * vol;
    gain.gain.setValueAtTime(amp, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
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

  public playGearShift(direction: 'up' | 'down'): void {
    const vol = this.effectiveSfx;
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Crisp mechanical gearbox dog-engagement clunk
    const clunk = ctx.createOscillator();
    const clunkGain = ctx.createGain();
    clunk.type = 'triangle';
    clunk.frequency.setValueAtTime(direction === 'up' ? 165 : 135, now);
    clunk.frequency.exponentialRampToValueAtTime(58, now + 0.055);
    clunkGain.gain.setValueAtTime(0.08 * vol, now);
    clunkGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    clunk.connect(clunkGain);
    clunkGain.connect(ctx.destination);
    clunk.start(now);
    clunk.stop(now + 0.065);

    // Subtle exhaust burble pop on downshift
    if (direction === 'down') {
      const pop = ctx.createOscillator();
      const popGain = ctx.createGain();
      pop.type = 'sawtooth';
      pop.frequency.setValueAtTime(78, now + 0.03);
      pop.frequency.exponentialRampToValueAtTime(42, now + 0.12);
      popGain.gain.setValueAtTime(0.045 * vol, now + 0.03);
      popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      pop.connect(popGain);
      popGain.connect(ctx.destination);
      pop.start(now + 0.03);
      pop.stop(now + 0.14);
    }
  }

  private ensureEngineNodes(ctx: AudioContext): void {
    if (this.engineGain) return;
    const now = ctx.currentTime;

    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.setValueAtTime(240, now);
    this.engineFilter.Q.setValueAtTime(2.6, now);

    this.engineGain = ctx.createGain();
    this.engineGain.gain.setValueAtTime(0, now);

    this.engineOscMain = ctx.createOscillator();
    this.engineOscMain.type = 'sawtooth';
    this.engineOscMain.frequency.setValueAtTime(32, now);

    this.engineOscSub = ctx.createOscillator();
    this.engineOscSub.type = 'triangle';
    this.engineOscSub.frequency.setValueAtTime(16, now);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.85, now);

    this.engineOscHarm = ctx.createOscillator();
    this.engineOscHarm.type = 'square';
    this.engineOscHarm.frequency.setValueAtTime(64, now);
    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(0.18, now);

    this.engineOscMain.connect(this.engineFilter);
    this.engineOscSub.connect(subGain);
    subGain.connect(this.engineFilter);
    this.engineOscHarm.connect(harmGain);
    harmGain.connect(this.engineFilter);

    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(ctx.destination);

    this.engineOscMain.start(now);
    this.engineOscSub.start(now);
    this.engineOscHarm.start(now);
  }

  /**
   * Continuous multi-harmonic 4-stroke engine synthesizer modulated by live RPM, throttle load & bike type.
   */
  public updateMotorcycleEngine(_dt: number, params: EngineAudioParams): void {
    const vol = this.effectiveSfx;
    if (!params.active || vol <= 0.001) {
      if (this.ctx && this.engineGain) {
        this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    this.ensureEngineNodes(ctx);
    if (
      !this.engineOscMain ||
      !this.engineOscSub ||
      !this.engineOscHarm ||
      !this.engineFilter ||
      !this.engineGain
    ) {
      return;
    }

    const now = ctx.currentTime;
    const baseScale = params.isTractor ? 0.78 : params.isCruiser ? 0.86 : 1.0;
    const firingHz = Math.max(18, (params.rpm / 60) * 1.15 * baseScale);

    this.engineOscMain.frequency.setTargetAtTime(firingHz, now, 0.035);
    this.engineOscSub.frequency.setTargetAtTime(firingHz * 0.5, now, 0.035);
    this.engineOscHarm.frequency.setTargetAtTime(firingHz * 2.02, now, 0.035);

    // Throttle opens the exhaust filter cleanly; off-throttle closes it into a warm thump
    const cutoff =
      (params.isCruiser ? 170 : 210) +
      params.rpmNorm * 520 +
      params.throttleLoad * 440 +
      Math.min(180, params.speedKmh * 1.8);
    this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.045);

    const targetGain =
      vol * (0.048 + params.rpmNorm * 0.032 + params.throttleLoad * 0.042);
    this.engineGain.gain.setTargetAtTime(targetGain, now, 0.05);
  }

  public updateMotorcycleThump(dt: number, isRiding: boolean, speedKmh: number): void {
    const vol = this.effectiveSfx;
    if (!isRiding || vol <= 0.001) {
      if (this.ctx && this.engineGain) {
        this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
      }
      return;
    }
    const estRpm = 1100 + Math.min(5400, speedKmh * 58);
    const estNorm = Math.min(1, Math.max(0, (estRpm - 1100) / 5400));
    this.engineTimer += dt;
    this.updateMotorcycleEngine(dt, {
      active: true,
      rpm: estRpm,
      rpmNorm: estNorm,
      throttleLoad: speedKmh > 6 ? 0.45 : 0.15,
      speedKmh,
    });
  }

  private ensureHornNodes(ctx: AudioContext): void {
    if (this.hornGain) return;
    const now = ctx.currentTime;

    this.hornFilter = ctx.createBiquadFilter();
    this.hornFilter.type = 'bandpass';
    this.hornFilter.frequency.setValueAtTime(1180, now);
    this.hornFilter.Q.setValueAtTime(1.15, now);

    this.hornGain = ctx.createGain();
    this.hornGain.gain.setValueAtTime(0, now);

    // Classic Indian dual-tone two-wheeler piezo horn interval (F#4/G#4 & B4 ~ 415 Hz + 522 Hz)
    this.hornOscA = ctx.createOscillator();
    this.hornOscA.type = 'sawtooth';
    this.hornOscA.frequency.setValueAtTime(415, now);

    this.hornOscB = ctx.createOscillator();
    this.hornOscB.type = 'sawtooth';
    this.hornOscB.frequency.setValueAtTime(522, now);

    this.hornOscA.connect(this.hornFilter);
    this.hornOscB.connect(this.hornFilter);
    this.hornFilter.connect(this.hornGain);
    this.hornGain.connect(ctx.destination);

    this.hornOscA.start(now);
    this.hornOscB.start(now);
  }

  /**
   * Press-and-hold motorcycle horn with natural brass resonance and crisp attack/release.
   */
  public setHornActive(active: boolean, toneVariant: 'bike' | 'heavy' = 'bike'): void {
    if (active === this.hornActive && (!active || this.effectiveSfx <= 0.001)) return;
    this.hornActive = active;

    if (!active || this.effectiveSfx <= 0.001) {
      if (this.ctx && this.hornGain) {
        this.hornGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.022);
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;
    this.ensureHornNodes(ctx);
    if (!this.hornOscA || !this.hornOscB || !this.hornFilter || !this.hornGain) return;

    const now = ctx.currentTime;
    const freqA = toneVariant === 'heavy' ? 328 : 415;
    const freqB = toneVariant === 'heavy' ? 412 : 522;
    this.hornOscA.frequency.setTargetAtTime(freqA, now, 0.008);
    this.hornOscB.frequency.setTargetAtTime(freqB, now, 0.008);
    this.hornFilter.frequency.setTargetAtTime(toneVariant === 'heavy' ? 920 : 1220, now, 0.01);

    const targetVol = 0.14 * this.effectiveSfx;
    this.hornGain.gain.setTargetAtTime(targetVol, now, 0.012);
  }

  public isHornActive(): boolean {
    return this.hornActive;
  }

  public triggerHornBlast(durationMs = 220, toneVariant: 'bike' | 'heavy' = 'bike'): void {
    this.setHornActive(true, toneVariant);
    window.setTimeout(() => {
      this.setHornActive(false, toneVariant);
    }, durationMs);
  }

  private ensureSkidNodes(ctx: AudioContext): void {
    if (this.skidGain) return;
    const now = ctx.currentTime;
    const bufferSize = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this.skidSource = ctx.createBufferSource();
    this.skidSource.buffer = buffer;
    this.skidSource.loop = true;

    this.skidFilter = ctx.createBiquadFilter();
    this.skidFilter.type = 'bandpass';
    this.skidFilter.frequency.setValueAtTime(1650, now);
    this.skidFilter.Q.setValueAtTime(3.2, now);

    this.skidGain = ctx.createGain();
    this.skidGain.gain.setValueAtTime(0, now);

    this.skidSource.connect(this.skidFilter);
    this.skidFilter.connect(this.skidGain);
    this.skidGain.connect(ctx.destination);
    this.skidSource.start(now);
  }

  public updateSkidSound(active: boolean, intensity: number): void {
    const vol = this.effectiveSfx;
    if (!active || intensity <= 0.05 || vol <= 0.001) {
      if (this.ctx && this.skidGain) {
        this.skidGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
      }
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    this.ensureSkidNodes(ctx);
    if (!this.skidGain || !this.skidFilter) return;

    const now = ctx.currentTime;
    this.skidFilter.frequency.setTargetAtTime(1350 + intensity * 650, now, 0.04);
    this.skidGain.gain.setTargetAtTime(0.055 * intensity * vol, now, 0.035);
  }

  /**
   * Subtle, proximity-weighted WebAudio ambient sound effects for NPC daily work.
   */
  public playWorkSfx(
    kind: 'tea_simmer' | 'cup_clink' | 'scale_weigh' | 'cash_bell' | 'wrench_clank' | 'air_pump',
    proximityGain = 0.5,
  ): void {
    const vol = this.effectiveSfx * Math.max(0, Math.min(1, proximityGain));
    if (vol <= 0.015) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    if (kind === 'cup_clink' || kind === 'cash_bell' || kind === 'scale_weigh') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const freq = kind === 'cash_bell' ? 1480 : kind === 'scale_weigh' ? 980 : 1240;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.15, now + 0.08);
      gain.gain.setValueAtTime(0.032 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (kind === 'wrench_clank') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.09);
      gain.gain.setValueAtTime(0.04 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    } else {
      // Soft breathy noise burst for tea simmering or air pump
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(kind === 'air_pump' ? 130 : 210, now);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(kind === 'air_pump' ? 780 : 1400, now);
      filter.Q.setValueAtTime(1.5, now);
      gain.gain.setValueAtTime(0.022 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.18);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    }
  }

  public dispose(): void {
    clearInterval(this.musicLoopTimer);
    try {
      this.engineOscMain?.stop();
      this.engineOscSub?.stop();
      this.engineOscHarm?.stop();
      this.hornOscA?.stop();
      this.hornOscB?.stop();
      this.skidSource?.stop();
    } catch {
      // ignore if already stopped
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

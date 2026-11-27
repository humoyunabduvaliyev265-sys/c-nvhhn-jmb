export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private musicVolume = 0.45;
  private sfxVolume = 0.75;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicMode: 'idle' | 'fight' | 'finish' = 'idle';
  private musicRunning = false;

  public unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();

        this.musicGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this.applyVolumes();
        this.buildNoiseBuffer();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // Audio unavailable in current browser environment
    }
  }

  public setVolumes(muted: boolean, musicVol: number, sfxVol: number): void {
    this.muted = muted;
    this.musicVolume = musicVol;
    this.sfxVolume = sfxVol;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.02);
    this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.55, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.02);
  }

  private buildNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 1.5;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  public startMusic(mode: 'idle' | 'fight' | 'finish'): void {
    this.musicMode = mode;
    if (this.musicRunning) return;
    this.musicRunning = true;
    const tick = () => {
      if (!this.musicRunning) return;
      this.playMusicBeat();
      const interval = this.musicMode === 'finish' ? 165 : this.musicMode === 'fight' ? 210 : 320;
      this.musicTimer = window.setTimeout(tick, interval);
    };
    tick();
  }

  public setMusicMode(mode: 'idle' | 'fight' | 'finish'): void {
    this.musicMode = mode;
  }

  public stopMusic(): void {
    this.musicRunning = false;
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playMusicBeat(): void {
    if (!this.ctx || !this.musicGain || this.ctx.state !== 'running' || this.muted) return;
    const now = this.ctx.currentTime;
    const step = this.musicStep % 16;
    this.musicStep++;

    // Low dark drone on beats 0 and 8
    if (step === 0 || step === 8) {
      const drone = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      drone.type = 'sawtooth';
      const baseFreq = this.musicMode === 'finish' ? 55 : 48.99; // A1 or G1
      drone.frequency.setValueAtTime(step === 8 && this.musicMode === 'finish' ? 58.27 : baseFreq, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.musicMode === 'finish' ? 240 : 165, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
      drone.connect(filter);
      filter.connect(g);
      g.connect(this.musicGain);
      drone.start(now);
      drone.stop(now + 1.2);
    }

    // Tribal percussion kick & tom
    if (step % 4 === 0 || (this.musicMode !== 'idle' && step === 10) || (this.musicMode === 'finish' && step % 2 === 0)) {
      const kick = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(step % 4 === 0 ? 118 : 88, now);
      kick.frequency.exponentialRampToValueAtTime(34, now + 0.14);
      g.gain.setValueAtTime(step % 4 === 0 ? 0.34 : 0.2, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      kick.connect(g);
      g.connect(this.musicGain);
      kick.start(now);
      kick.stop(now + 0.18);
    }

    // Metallic shaker on offbeats
    if (this.musicMode !== 'idle' && step % 2 === 1 && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(3800, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.06, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.musicGain);
      src.start(now);
      src.stop(now + 0.05);
    }

    // Minor-scale dark arpeggio melody
    const scale = [196, 233.08, 261.63, 293.66, 311.13, 392]; // G minor / Phrygian dark notes
    const pattern = [0, -1, 2, 1, 3, -1, 4, 2, 0, -1, 5, 4, 3, -1, 1, 0];
    const idx = pattern[step];
    if (idx >= 0 && (this.musicMode !== 'idle' || step % 4 === 0)) {
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = this.musicMode === 'finish' ? 'square' : 'triangle';
      const freq = scale[idx] * (this.musicMode === 'finish' ? 1.122 : 1);
      osc.frequency.setValueAtTime(freq, now);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(this.musicMode === 'finish' ? 1400 : 880, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.25);
    }
  }

  private playNoiseBurst(duration: number, filterFreq: number, type: BiquadFilterType, gainAmount: number): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(filterFreq, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainAmount, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + duration);
  }

  public playMenuClick(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.06);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playWhoosh(pitchScale = 1): void {
    this.playNoiseBurst(0.11, 950 * pitchScale, 'bandpass', 0.24);
  }

  public playJump(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.12);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playLand(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.09);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playHit(heavy: boolean): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const pitchVar = 0.92 + Math.random() * 0.16;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = heavy ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime((heavy ? 165 : 220) * pitchVar, now);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 36 : 55, now + (heavy ? 0.22 : 0.12));
    g.gain.setValueAtTime(heavy ? 0.48 : 0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.24 : 0.13));
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + (heavy ? 0.25 : 0.14));
    this.playNoiseBurst(heavy ? 0.16 : 0.08, heavy ? 700 : 1200, 'lowpass', heavy ? 0.42 : 0.25);
  }

  public playBlock(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.08);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playProjectile(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.22);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.25);
    this.playNoiseBurst(0.18, 1800, 'bandpass', 0.2);
  }

  public playFreeze(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.28);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.31);
  }

  public playTeleport(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.14);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playExplosion(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.52);
    g.gain.setValueAtTime(0.5, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.56);
    this.playNoiseBurst(0.45, 520, 'lowpass', 0.45);
  }

  public playGong(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = [98, 147, 221, 296];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.96, now + 1.4);
      g.gain.setValueAtTime(0.2 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.45);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 1.5);
    });
  }

  public playAnnouncerSting(kind: 'round' | 'fight' | 'ko' | 'finish' | 'victory'): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    filt.type = 'bandpass';
    filt.Q.setValueAtTime(3.2, now);

    if (kind === 'round') {
      osc.frequency.setValueAtTime(112, now);
      osc.frequency.linearRampToValueAtTime(92, now + 0.35);
      filt.frequency.setValueAtTime(520, now);
    } else if (kind === 'fight') {
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.linearRampToValueAtTime(165, now + 0.22);
      filt.frequency.setValueAtTime(760, now);
    } else if (kind === 'ko') {
      osc.frequency.setValueAtTime(125, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.55);
      filt.frequency.setValueAtTime(420, now);
    } else if (kind === 'finish') {
      osc.frequency.setValueAtTime(102, now);
      osc.frequency.linearRampToValueAtTime(76, now + 0.65);
      filt.frequency.setValueAtTime(380, now);
      this.playGong();
    } else {
      osc.frequency.setValueAtTime(146, now);
      osc.frequency.linearRampToValueAtTime(220, now + 0.45);
      filt.frequency.setValueAtTime(840, now);
    }

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.58);
  }
}

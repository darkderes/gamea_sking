import type { PowerUpKind } from '../game/types';

/**
 * Procedural Web Audio synthesizer for Alpine Carver 3D.
 * Produces real-time snow carving & wind ambience plus arcade SFX without external audio files.
 */
class AlpineSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private snowGain: GainNode | null = null;
  private snowFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private muted = false;
  private volume = 0.7;
  private initialized = false;

  init(): void {
    if (this.initialized || typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.6 * this.volume;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Build looped filtered noise buffer (2 seconds)
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.14) * 0.4;
      }

      // Snow carving noise channel
      const snowSrc = ctx.createBufferSource();
      snowSrc.buffer = noiseBuffer;
      snowSrc.loop = true;

      const snowFilter = ctx.createBiquadFilter();
      snowFilter.type = 'bandpass';
      snowFilter.frequency.value = 1100;
      snowFilter.Q.value = 0.9;

      const snowGain = ctx.createGain();
      snowGain.gain.value = 0;

      snowSrc.connect(snowFilter);
      snowFilter.connect(snowGain);
      snowGain.connect(master);
      snowSrc.start();

      this.snowFilter = snowFilter;
      this.snowGain = snowGain;

      // Alpine wind channel
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = noiseBuffer;
      windSrc.loop = true;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'lowpass';
      windFilter.frequency.value = 420;
      windFilter.Q.value = 1.4;

      const windGain = ctx.createGain();
      windGain.gain.value = 0;

      windSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(master);
      windSrc.start();

      this.windFilter = windFilter;
      this.windGain = windGain;

      this.initialized = true;
    } catch {
      // AudioContext creation failed or blocked
    }
  }

  private configureAudioSession(): void {
    if (typeof navigator === 'undefined') return;
    try {
      const nav = navigator as Navigator & { audioSession?: { type: string } };
      if (nav.audioSession && nav.audioSession.type !== 'playback') {
        nav.audioSession.type = 'playback';
      }
    } catch {
      // audioSession not supported
    }
  }

  private unlockMobileAudio(ctx: AudioContext): void {
    try {
      const unlockBuf = ctx.createBuffer(1, 1, 22050);
      const unlockSrc = ctx.createBufferSource();
      unlockSrc.buffer = unlockBuf;
      unlockSrc.connect(ctx.destination);
      unlockSrc.start(0);
    } catch {
      // Ignore unlock buffer errors
    }
  }

  resume(): void {
    this.configureAudioSession();
    if (!this.initialized) {
      this.init();
    }
    if (this.ctx && (this.ctx.state as string) !== 'running') {
      this.unlockMobileAudio(this.ctx);
      void this.ctx.resume().catch(() => {});
    }
  }

  installAutoUnlock(): () => void {
    if (typeof window === 'undefined') return () => {};
    const unlock = () => {
      if (!this.initialized || (this.ctx && (this.ctx.state as string) !== 'running')) {
        this.resume();
      }
    };
    const onVisibility = () => {
      if (!document.hidden) unlock();
    };
    const events: (keyof WindowEventMap)[] = [
      'pointerdown',
      'touchstart',
      'touchend',
      'click',
      'keydown',
    ];
    for (const ev of events) {
      window.addEventListener(ev, unlock, { capture: true, passive: true });
    }
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      for (const ev of events) {
        window.removeEventListener(ev, unlock, { capture: true });
      }
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.setMuted(this.muted);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : 0.6 * this.volume,
        this.ctx.currentTime,
        0.04
      );
    }
  }

  updateAmbience(
    active: boolean,
    speed: number,
    carveIntensity: number,
    brakeFactor: number,
    isAirborne: boolean
  ): void {
    if (!this.ctx || !this.snowGain || !this.snowFilter || !this.windGain || !this.windFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.snowGain.gain.setTargetAtTime(0, now, 0.08);
      this.windGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const speedNorm = Math.max(0, Math.min(1.4, (speed - 14) / 36));
    const targetSnowGain = isAirborne
      ? 0
      : (0.06 + speedNorm * 0.08 + carveIntensity * 0.14 + brakeFactor * 0.16);
    const targetSnowFreq = 850 + speedNorm * 900 + carveIntensity * 1200 + brakeFactor * 800;

    this.snowGain.gain.setTargetAtTime(targetSnowGain, now, 0.05);
    this.snowFilter.frequency.setTargetAtTime(targetSnowFreq, now, 0.06);

    const targetWindGain = 0.04 + speedNorm * 0.13 + (isAirborne ? 0.06 : 0);
    const targetWindFreq = 260 + speedNorm * 520 + (isAirborne ? 240 : 0);
    this.windGain.gain.setTargetAtTime(targetWindGain, now, 0.08);
    this.windFilter.frequency.setTargetAtTime(targetWindFreq, now, 0.08);
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    if (!this.ctx || !this.masterGain || this.muted || (this.ctx.state as string) !== 'running') {
      return;
    }
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playCoin(): void {
    this.playTone(987.77, 1318.51, 0.14, 'triangle', 0.24);
    this.playTone(1318.51, 1567.98, 0.16, 'sine', 0.16, 0.045);
  }

  playGatePass(combo: number): void {
    const semitones = Math.min(14, (combo - 1) * 1.5);
    const root = 440 * Math.pow(2, semitones / 12);
    this.playTone(root, root * 1.01, 0.16, 'triangle', 0.24, 0);
    this.playTone(root * 1.25, root * 1.26, 0.2, 'sine', 0.2, 0.06);
    this.playTone(root * 1.5, root * 1.52, 0.24, 'sine', 0.18, 0.12);
  }

  playGateMiss(): void {
    this.playTone(260, 175, 0.22, 'sawtooth', 0.11);
  }

  playJump(fromRamp: boolean): void {
    if (fromRamp) {
      this.playTone(240, 740, 0.24, 'sine', 0.25);
      this.playTone(360, 980, 0.22, 'triangle', 0.14, 0.03);
    } else {
      this.playTone(220, 480, 0.14, 'sine', 0.18);
    }
  }

  playTrickComplete(): void {
    this.playTone(587.33, 587.33, 0.15, 'triangle', 0.22, 0);
    this.playTone(739.99, 739.99, 0.17, 'triangle', 0.2, 0.055);
    this.playTone(880, 1174.66, 0.24, 'sine', 0.22, 0.11);
  }

  playLanding(boosted: boolean): void {
    this.playTone(130, 58, 0.12, 'sine', 0.24);
    if (boosted) {
      this.playTone(440, 880, 0.24, 'triangle', 0.18, 0.04);
    }
  }

  playPowerUp(kind: PowerUpKind): void {
    switch (kind) {
      case 'shield':
        this.playTone(392, 784, 0.26, 'sine', 0.24);
        this.playTone(587, 1174, 0.28, 'triangle', 0.18, 0.07);
        break;
      case 'magnet':
        this.playTone(523, 659, 0.15, 'triangle', 0.22);
        this.playTone(659, 1046, 0.22, 'sine', 0.22, 0.08);
        break;
      case 'slowmo':
        this.playTone(740, 310, 0.34, 'sine', 0.24);
        break;
      case 'turbo':
        this.playTone(220, 880, 0.3, 'sawtooth', 0.16);
        this.playTone(440, 1320, 0.28, 'triangle', 0.18, 0.06);
        break;
    }
  }

  playShieldBreak(): void {
    this.playTone(640, 140, 0.26, 'sawtooth', 0.22);
    this.playTone(1480, 420, 0.22, 'triangle', 0.18, 0.02);
  }

  playTurboSmash(): void {
    this.playTone(190, 70, 0.16, 'square', 0.18);
    this.playTone(420, 620, 0.14, 'triangle', 0.14, 0.03);
  }

  playCrash(): void {
    this.playTone(150, 38, 0.42, 'sawtooth', 0.34);
    this.playTone(96, 32, 0.48, 'square', 0.22, 0.02);
  }
}

export const soundEngine = new AlpineSoundEngine();

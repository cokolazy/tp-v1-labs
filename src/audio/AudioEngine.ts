import { foleyEngine } from './FoleyEngine';

export type GenerativeTrackId = 'analog-horizon' | 'kyoto-concrete' | 'midnight-tape';
export type DockedModuleMode = 'NONE' | 'TP_P1_TUBE' | 'TP_S1_MONITOR';

export interface EqSettings {
  low: number;
  mid: number;
  high: number;
}

export type EqBand = keyof EqSettings;

const IDLE_SPECTRUM = [
  0.16, 0.34, 0.52, 0.28, 0.62, 0.42, 0.68, 0.32, 0.48, 0.56, 0.24, 0.46, 0.58, 0.36, 0.2, 0.38,
];

/**
 * Native Web Audio DSP engine for TP-V1 LABS:
 * - Synthesizes 3 rich stereo generative ambient tracks offline (zero external files)
 * - Decodes local .mp3 / .wav uploads into the same AudioBuffer pipeline
 * - Applies analog RIAA warmth BiquadFilter chain, smooth master GainNode,
 *   real playbackRate pitch ramping (33 RPM = 1.0x vs 45 RPM = 1.35x),
 *   and 16-band logarithmic FFT AnalyserNode output.
 */
class AudioEngine {
  private ctx: AudioContext | null = null;
  private warmthShelf: BiquadFilterNode | null = null;
  private eqLow: BiquadFilterNode | null = null;
  private eqMid: BiquadFilterNode | null = null;
  private eqHigh: BiquadFilterNode | null = null;
  private moduleDryGain: GainNode | null = null;
  private tubeShaper: WaveShaperNode | null = null;
  private tubeWarmth: BiquadFilterNode | null = null;
  private tubeWetGain: GainNode | null = null;
  private monitorHp: BiquadFilterNode | null = null;
  private monitorPresence: BiquadFilterNode | null = null;
  private monitorWetGain: GainNode | null = null;
  private analogLowpass: BiquadFilterNode | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private fftBytes: Uint8Array<ArrayBuffer> | null = null;

  private eqValues: EqSettings = { low: 0, mid: 0, high: 0 };
  private activeModuleMode: DockedModuleMode = 'NONE';

  private activeSource: AudioBufferSourceNode | null = null;
  private sourceFadeGain: GainNode | null = null;
  private activeTrackId: string | null = null;
  private activeSourceType: 'archive' | 'local' = 'archive';
  private playSessionId = 0;
  private onTrackEndedCb: (() => void) | null = null;
  private endedDispatchedForSession = -1;

  private isPlayingAudio = false;
  private playbackRate = 1.0;
  private volume = 0.78;
  private trackOffsetSec = 0;
  private lastClockTime = 0;
  private totalDurationSec = 252;
  private lastScrubReseekMs = 0;
  private activeBuffer: AudioBuffer | null = null;

  private generativeCache = new Map<string, AudioBuffer>();
  private localCache = new Map<string, AudioBuffer>();
  private renderingPromises = new Map<string, Promise<AudioBuffer>>();

  public readonly latestBins: number[] = [...IDLE_SPECTRUM];

  /**
   * Synchronously initializes and unlocks the AudioContext inside user gesture handlers.
   */
  public unlock(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtxCtor) return null;

      const ctx = new AudioCtxCtor();
      this.ctx = ctx;

      // Analog warmth chain: RIAA low-shelf -> 3-Band Analog EQ -> smooth high-end rolloff
      this.warmthShelf = ctx.createBiquadFilter();
      this.warmthShelf.type = 'lowshelf';
      this.warmthShelf.frequency.value = 150;
      this.warmthShelf.gain.value = 3.0;

      // 3-Band Analog Equalizer (LOW 120Hz, MID 1200Hz Q=1.0, HIGH 6500Hz)
      this.eqLow = ctx.createBiquadFilter();
      this.eqLow.type = 'lowshelf';
      this.eqLow.frequency.value = 120;
      this.eqLow.gain.value = this.eqValues.low;

      this.eqMid = ctx.createBiquadFilter();
      this.eqMid.type = 'peaking';
      this.eqMid.frequency.value = 1200;
      this.eqMid.Q.value = 1.0;
      this.eqMid.gain.value = this.eqValues.mid;

      this.eqHigh = ctx.createBiquadFilter();
      this.eqHigh.type = 'highshelf';
      this.eqHigh.frequency.value = 6500;
      this.eqHigh.gain.value = this.eqValues.high;

      // Parallel Magnetic Side Module DSP bus (click-free transparent bypass <-> TP-P1 Tube <-> TP-S1 Monitor)
      this.moduleDryGain = ctx.createGain();
      this.moduleDryGain.gain.value = this.activeModuleMode === 'NONE' ? 1.0 : 0.0;

      // TP-P1 Tube Preamp: warm asymmetric 2nd-order soft-clipping WaveShaper + +1.5 dB @ 250 Hz
      this.tubeShaper = ctx.createWaveShaper();
      this.tubeShaper.oversample = '4x';
      const curveLen = 1024;
      const curve = new Float32Array(curveLen);
      for (let i = 0; i < curveLen; i++) {
        const x = (i / (curveLen - 1)) * 2 - 1;
        // Subtle asymmetric even-harmonic tube saturation normalized for unity headroom
        curve[i] = Math.tanh(1.55 * x + 0.16 * x * x) / Math.tanh(1.71);
      }
      this.tubeShaper.curve = curve;

      this.tubeWarmth = ctx.createBiquadFilter();
      this.tubeWarmth.type = 'peaking';
      this.tubeWarmth.frequency.value = 250;
      this.tubeWarmth.Q.value = 0.85;
      this.tubeWarmth.gain.value = 1.5;

      this.tubeWetGain = ctx.createGain();
      this.tubeWetGain.gain.value = this.activeModuleMode === 'TP_P1_TUBE' ? 1.0 : 0.0;

      // TP-S1 Studio Monitor: tight 85 Hz nearfield HPF + crisp 3.2 kHz presence lift
      this.monitorHp = ctx.createBiquadFilter();
      this.monitorHp.type = 'highpass';
      this.monitorHp.frequency.value = 85;
      this.monitorHp.Q.value = 0.72;

      this.monitorPresence = ctx.createBiquadFilter();
      this.monitorPresence.type = 'peaking';
      this.monitorPresence.frequency.value = 3200;
      this.monitorPresence.Q.value = 1.1;
      this.monitorPresence.gain.value = 2.6;

      this.monitorWetGain = ctx.createGain();
      this.monitorWetGain.gain.value = this.activeModuleMode === 'TP_S1_MONITOR' ? 1.0 : 0.0;

      this.analogLowpass = ctx.createBiquadFilter();
      this.analogLowpass.type = 'lowpass';
      this.analogLowpass.frequency.value = 13800;
      this.analogLowpass.Q.value = 0.65;

      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = this.volume;

      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.76;
      this.fftBytes = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.warmthShelf.connect(this.eqLow);
      this.eqLow.connect(this.eqMid);
      this.eqMid.connect(this.eqHigh);

      // Route eqHigh in parallel to Dry Bypass, TP-P1 Tube Preamp, and TP-S1 Nearfield Monitor
      this.eqHigh.connect(this.moduleDryGain);
      this.moduleDryGain.connect(this.analogLowpass);

      this.eqHigh.connect(this.tubeShaper);
      this.tubeShaper.connect(this.tubeWarmth);
      this.tubeWarmth.connect(this.tubeWetGain);
      this.tubeWetGain.connect(this.analogLowpass);

      this.eqHigh.connect(this.monitorHp);
      this.monitorHp.connect(this.monitorPresence);
      this.monitorPresence.connect(this.monitorWetGain);
      this.monitorWetGain.connect(this.analogLowpass);

      this.analogLowpass.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(ctx.destination);

      // Attach FoleyEngine to shared AudioContext, routing crackle through master gain + analyser
      foleyEngine.attach(ctx, this.masterGain);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    return this.ctx;
  }

  /**
   * Smoothly ramps a single 3-band EQ filter gain (-12 dB to +12 dB) with zero pops.
   */
  public setEqBand(band: EqBand, gainDb: number): void {
    const clamped = Math.max(-12, Math.min(12, gainDb));
    this.eqValues[band] = clamped;
    if (!this.ctx) return;

    const node =
      band === 'low' ? this.eqLow : band === 'mid' ? this.eqMid : this.eqHigh;
    if (!node) return;

    const now = this.ctx.currentTime;
    node.gain.cancelScheduledValues(now);
    node.gain.setTargetAtTime(clamped, now, 0.025);
  }

  /**
   * Applies all three EQ bands smoothly (used for persistence rehydration & FLAT reset).
   */
  public setEq(eq: EqSettings): void {
    this.setEqBand('low', eq.low);
    this.setEqBand('mid', eq.mid);
    this.setEqBand('high', eq.high);
  }

  /**
   * Smoothly crossfades the docked magnetic side module DSP stage with zero clicks:
   * - NONE: clean transparent dry bypass
   * - TP_P1_TUBE: warm 2nd-order WaveShaper tube saturation + 250Hz low-mid warmth
   * - TP_S1_MONITOR: nearfield 85Hz high-pass + 3.2kHz presence boost
   */
  public setDockedModule(mode: DockedModuleMode): void {
    this.activeModuleMode = mode;
    if (!this.ctx || !this.moduleDryGain || !this.tubeWetGain || !this.monitorWetGain) return;

    const now = this.ctx.currentTime;
    const tc = 0.035;

    this.moduleDryGain.gain.cancelScheduledValues(now);
    this.tubeWetGain.gain.cancelScheduledValues(now);
    this.monitorWetGain.gain.cancelScheduledValues(now);

    this.moduleDryGain.gain.setTargetAtTime(mode === 'NONE' ? 1.0 : 0.0, now, tc);
    this.tubeWetGain.gain.setTargetAtTime(mode === 'TP_P1_TUBE' ? 1.0 : 0.0, now, tc);
    this.monitorWetGain.gain.setTargetAtTime(mode === 'TP_S1_MONITOR' ? 1.0 : 0.0, now, tc);
  }

  /**
   * Returns normalized low-frequency energy (0..1) from live FFT for TP-S1 woofer excursion.
   */
  public getBassEnergy(): number {
    if (!this.isPlayingAudio) return 0;
    return (
      this.latestBins[0] * 0.4 +
      this.latestBins[1] * 0.32 +
      this.latestBins[2] * 0.18 +
      this.latestBins[3] * 0.1
    );
  }

  /**
   * Returns normalized overall audio energy (0..1) for TP-P1 vacuum tube filament glow pulse.
   */
  public getLevelEnergy(): number {
    if (!this.isPlayingAudio) return 0;
    let sum = 0;
    for (let i = 0; i < 16; i++) sum += this.latestBins[i];
    return sum / 16;
  }

  /**
   * Smoothly ramps master output gain with zero zipper noise or audio pops.
   */
  public setVolume(vol: number): void {
    this.volume = Math.min(1, Math.max(0, vol));
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.volume, now, 0.025);
  }

  /**
   * Smoothly ramps real hardware playbackRate (1.0x for 33.3 RPM, 1.35x for 45.0 RPM).
   */
  public setPlaybackRate(rate: number, timeConstant = 0.08): void {
    const clamped = Math.max(0.25, Math.min(2.0, rate));
    this.advanceOffset();
    this.playbackRate = clamped;

    if (this.ctx && this.activeSource) {
      const now = this.ctx.currentTime;
      this.activeSource.playbackRate.cancelScheduledValues(now);
      this.activeSource.playbackRate.setTargetAtTime(clamped, now, timeConstant);
    }
  }

  /**
   * Decodes a user-uploaded .mp3 / .wav File into an AudioBuffer and returns its real duration.
   */
  public async decodeLocalFile(trackId: string, file: File): Promise<number> {
    const ctx = this.unlock();
    if (!ctx) return 0;

    const arrayBuf = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
    this.localCache.set(trackId, decoded);
    return decoded.duration;
  }

  public setOnTrackEnded(cb: (() => void) | null): void {
    this.onTrackEndedCb = cb;
  }

  /**
   * Releases a decoded local AudioBuffer when a user removes a queued local track.
   */
  public releaseLocalTrack(trackId: string): void {
    if (this.activeTrackId === trackId) {
      this.stop();
      this.activeTrackId = null;
    }
    this.localCache.delete(trackId);
  }

  /**
   * Pre-renders a generative track buffer while the 2-stage tonearm swings in,
   * eliminating cold-start latency when the stylus lands on the vinyl.
   */
  public prewarmTrack(synthId?: GenerativeTrackId): void {
    const key = synthId ?? 'analog-horizon';
    if (this.generativeCache.has(key) || this.renderingPromises.has(key)) return;
    void this.resolveBuffer(key, 'archive', key);
  }

  /**
   * Starts or resumes playback of either a generative ambient track or a decoded local file.
   */
  public async startTrack(options: {
    trackId: string;
    source: 'archive' | 'local';
    synthId?: GenerativeTrackId;
    file?: File;
    offsetSec: number;
    durationSec: number;
    rpm: 33 | 45;
  }): Promise<void> {
    const ctx = this.unlock();
    if (!ctx || !this.warmthShelf) return;

    const sessionId = ++this.playSessionId;
    const buffer = await this.resolveBuffer(options.trackId, options.source, options.synthId, options.file);
    if (!buffer || sessionId !== this.playSessionId) return;

    this.stopSourceNode(true);

    this.activeTrackId = options.trackId;
    this.activeSourceType = options.source;
    this.activeBuffer = buffer;
    this.totalDurationSec =
      options.source === 'local' ? buffer.duration : Math.max(options.durationSec, buffer.duration);
    this.trackOffsetSec = Math.max(0, options.offsetSec);
    this.playbackRate = options.rpm === 45 ? 1.35 : 1.0;

    this.spawnBufferSource(buffer, this.trackOffsetSec, this.playbackRate, sessionId, 0.045);
  }

  private spawnBufferSource(
    buffer: AudioBuffer,
    offsetSec: number,
    rate: number,
    sessionId: number,
    fadeInSec: number
  ): void {
    if (!this.ctx || !this.warmthShelf) return;

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = this.activeSourceType === 'archive';
    src.playbackRate.setValueAtTime(rate, this.ctx.currentTime);

    if (this.activeSourceType === 'local') {
      src.onended = () => {
        if (
          this.isPlayingAudio &&
          sessionId === this.playSessionId &&
          this.endedDispatchedForSession !== sessionId
        ) {
          this.endedDispatchedForSession = sessionId;
          this.isPlayingAudio = false;
          this.trackOffsetSec = this.totalDurationSec;
          this.onTrackEndedCb?.();
        }
      };
    }

    const fade = this.ctx.createGain();
    const now = this.ctx.currentTime;
    fade.gain.setValueAtTime(0.001, now);
    fade.gain.linearRampToValueAtTime(1.0, now + fadeInSec);

    src.connect(fade);
    fade.connect(this.warmthShelf);

    const bufferOffset =
      this.activeSourceType === 'archive' && buffer.duration > 0
        ? ((offsetSec % buffer.duration) + buffer.duration) % buffer.duration
        : Math.min(Math.max(0, offsetSec), Math.max(0, buffer.duration - 0.05));
    src.start(now, bufferOffset);

    this.activeSource = src;
    this.sourceFadeGain = fade;
    this.lastClockTime = now;
    this.isPlayingAudio = true;
  }

  /**
   * Immediately seeks playback to an exact timestamp (used by Manual Needle Drop & Scrubbing).
   */
  public seekTo(targetSec: number, rpm?: 33 | 45): void {
    const maxSec = this.totalDurationSec > 0 ? Math.max(0, this.totalDurationSec - 0.08) : 0;
    const clamped = Math.max(0, Math.min(maxSec, targetSec));
    this.trackOffsetSec = clamped;

    if (!this.isPlayingAudio || !this.ctx || !this.activeBuffer) {
      return;
    }

    const rate = rpm ? (rpm === 45 ? 1.35 : 1.0) : this.playbackRate;
    this.playbackRate = rate;
    const sessionId = ++this.playSessionId;
    this.stopSourceNode(true);
    this.spawnBufferSource(this.activeBuffer, clamped, rate, sessionId, 0.018);
  }

  /**
   * Modulates momentary playbackRate and track playhead from direct platter scrubbing.
   */
  public applyScrubVelocity(angularVelRadPerSec: number, rpm: 33 | 45, deltaSecOffset: number): number {
    const nominalOmega = ((rpm === 33 ? 33.33 : 45.0) * Math.PI * 2) / 60;
    const nominalRate = rpm === 45 ? 1.35 : 1.0;

    // Advance or rewind tracked playhead cleanly within track bounds
    const maxSec = this.totalDurationSec > 0 ? Math.max(0, this.totalDurationSec - 0.08) : 0;
    const nextSec = Math.max(0, Math.min(maxSec, this.trackOffsetSec + deltaSecOffset));
    this.trackOffsetSec = nextSec;
    if (this.ctx) {
      this.lastClockTime = this.ctx.currentTime;
    }

    if (this.isPlayingAudio && this.ctx && this.activeSource) {
      const now = this.ctx.currentTime;
      const ratio = angularVelRadPerSec / nominalOmega;

      if (ratio >= 0.08) {
        const targetRate = Math.max(0.18, Math.min(2.4, nominalRate * ratio));
        this.playbackRate = targetRate;
        this.activeSource.playbackRate.cancelScheduledValues(now);
        this.activeSource.playbackRate.setTargetAtTime(targetRate, now, 0.025);
        if (this.sourceFadeGain) {
          this.sourceFadeGain.gain.setTargetAtTime(1.0, now, 0.02);
        }
      } else {
        // Stalled or reverse scrub: slow pitch smoothly and periodically re-anchor buffer playhead
        const slowRate = Math.max(0.15, Math.min(1.6, nominalRate * Math.max(0.15, Math.abs(ratio) * 0.7)));
        this.playbackRate = slowRate;
        this.activeSource.playbackRate.cancelScheduledValues(now);
        this.activeSource.playbackRate.setTargetAtTime(slowRate, now, 0.02);
        if (this.sourceFadeGain) {
          this.sourceFadeGain.gain.setTargetAtTime(ratio < -0.05 ? 0.55 : 0.25, now, 0.025);
        }

        const nowMs = performance.now();
        if (Math.abs(deltaSecOffset) > 0.02 && nowMs - this.lastScrubReseekMs > 110 && this.activeBuffer) {
          this.lastScrubReseekMs = nowMs;
          const sessionId = ++this.playSessionId;
          this.stopSourceNode(false);
          this.spawnBufferSource(this.activeBuffer, nextSec, slowRate, sessionId, 0.012);
        }
      }
    }

    return nextSec;
  }

  /**
   * Smoothly recovers direct-drive nominal RPM playbackRate after releasing platter scrub.
   */
  public releaseScrub(rpm: 33 | 45): void {
    const nominalRate = rpm === 45 ? 1.35 : 1.0;
    this.playbackRate = nominalRate;

    if (!this.isPlayingAudio || !this.ctx) return;

    if (this.activeBuffer) {
      // Re-sync playhead cleanly to exact scrubbed timestamp with soft recovery ramp
      const sessionId = ++this.playSessionId;
      this.stopSourceNode(true);
      this.spawnBufferSource(this.activeBuffer, this.trackOffsetSec, Math.max(0.55, nominalRate * 0.72), sessionId, 0.02);
      if (this.activeSource) {
        const now = this.ctx.currentTime;
        this.activeSource.playbackRate.setTargetAtTime(nominalRate, now, 0.085);
      }
    }
  }

  public pause(): void {
    this.playSessionId++;
    if (!this.isPlayingAudio) return;
    this.advanceOffset();
    this.isPlayingAudio = false;
    this.stopSourceNode(true);
  }

  public stop(): void {
    this.playSessionId++;
    this.isPlayingAudio = false;
    this.trackOffsetSec = 0;
    this.stopSourceNode(true);
  }

  public getIsPlaying(): boolean {
    return this.isPlayingAudio;
  }

  public getActiveTrackId(): string | null {
    return this.activeTrackId;
  }

  public getElapsedSec(): number {
    this.advanceOffset();
    return this.trackOffsetSec;
  }

  /**
   * Updates `this.latestBins` (16 normalized bars 0..1) from the live FFT AnalyserNode.
   * Designed to be called at 60 FPS with zero heap allocations.
   */
  public sampleSpectrum(dt: number): number[] {
    if (this.isPlayingAudio && this.analyser && this.fftBytes) {
      this.analyser.getByteFrequencyData(this.fftBytes);

      // Logarithmic bin ranges across 128 FFT bins (0..~22kHz) for balanced 16-band visual response
      const binEdges = [
        1, 2, 3, 4, 6, 8, 10, 13, 17, 22, 28, 36, 46, 58, 74, 94, 118,
      ];

      for (let i = 0; i < 16; i++) {
        const start = binEdges[i];
        const end = Math.max(start + 1, binEdges[i + 1]);
        let sum = 0;
        let peak = 0;
        for (let b = start; b < end; b++) {
          const v = this.fftBytes[b] / 255;
          sum += v;
          if (v > peak) peak = v;
        }
        const avg = sum / (end - start);
        // Emphasize mids/highs slightly so upper bands stay lively like an analog LED meter
        const tilt = 1.0 + i * 0.055;
        const raw = Math.min(1, (avg * 0.65 + peak * 0.35) * tilt * 1.25);
        const target = Math.max(0.08, raw);
        const prev = this.latestBins[i];
        // Fast attack, smooth analog peak decay
        const speed = target > prev ? 24 : 9.5;
        this.latestBins[i] = prev + (target - prev) * Math.min(1, dt * speed);
      }
    } else {
      // Smoothly settle toward standby reference curve when paused/stopped
      const alpha = Math.min(1, dt * 6);
      for (let i = 0; i < 16; i++) {
        this.latestBins[i] += (IDLE_SPECTRUM[i] - this.latestBins[i]) * alpha;
      }
    }

    return this.latestBins;
  }

  private advanceOffset(): void {
    if (!this.isPlayingAudio || !this.ctx) return;
    const now = this.ctx.currentTime;
    const delta = Math.max(0, now - this.lastClockTime);
    this.lastClockTime = now;
    this.trackOffsetSec += delta * this.playbackRate;

    if (this.totalDurationSec > 0 && this.trackOffsetSec >= this.totalDurationSec) {
      this.trackOffsetSec = this.totalDurationSec;
      if (
        this.activeSourceType === 'archive' &&
        this.endedDispatchedForSession !== this.playSessionId
      ) {
        this.endedDispatchedForSession = this.playSessionId;
        this.isPlayingAudio = false;
        this.stopSourceNode(true);
        this.onTrackEndedCb?.();
      }
    }
  }

  private stopSourceNode(fadeOut: boolean): void {
    const src = this.activeSource;
    const fade = this.sourceFadeGain;
    this.activeSource = null;
    this.sourceFadeGain = null;

    if (!src || !this.ctx) return;

    const now = this.ctx.currentTime;
    if (fadeOut && fade) {
      try {
        fade.gain.cancelScheduledValues(now);
        fade.gain.setValueAtTime(Math.max(0.001, fade.gain.value), now);
        fade.gain.exponentialRampToValueAtTime(0.0005, now + 0.04);
        src.stop(now + 0.05);
      } catch {
        // Source already stopped
      }
    } else {
      try {
        src.stop(now);
      } catch {
        // Source already stopped
      }
    }
  }

  private async resolveBuffer(
    trackId: string,
    source: 'archive' | 'local',
    synthId?: GenerativeTrackId,
    file?: File
  ): Promise<AudioBuffer | null> {
    if (source === 'local') {
      const cached = this.localCache.get(trackId);
      if (cached) return cached;
      if (file) {
        await this.decodeLocalFile(trackId, file);
        return this.localCache.get(trackId) ?? null;
      }
      return null;
    }

    const key = synthId ?? 'analog-horizon';
    const existing = this.generativeCache.get(key);
    if (existing) return existing;

    const pending = this.renderingPromises.get(key);
    if (pending) return pending;

    const promise = this.renderGenerativeTrack(key).then((buf) => {
      this.generativeCache.set(key, buf);
      this.renderingPromises.delete(key);
      return buf;
    });
    this.renderingPromises.set(key, promise);
    return promise;
  }

  /**
   * Renders a lush, seamless 16-second stereo ambient composition using OfflineAudioContext.
   */
  private async renderGenerativeTrack(trackId: GenerativeTrackId): Promise<AudioBuffer> {
    const sampleRate = 44100;
    const duration = 16.0;
    const offline = new OfflineAudioContext(2, Math.floor(sampleRate * duration), sampleRate);

    // Master offline compressor + stereo feedback delay bus for spacious studio depth
    const bus = offline.createGain();
    bus.gain.value = 0.72;

    const delayL = offline.createDelay(1.0);
    const delayR = offline.createDelay(1.0);
    delayL.delayTime.value = trackId === 'kyoto-concrete' ? 0.375 : 0.48;
    delayR.delayTime.value = trackId === 'kyoto-concrete' ? 0.56 : 0.64;

    const fbL = offline.createGain();
    const fbR = offline.createGain();
    fbL.gain.value = 0.38;
    fbR.gain.value = 0.35;

    const delayLP = offline.createBiquadFilter();
    delayLP.type = 'lowpass';
    delayLP.frequency.value = 2600;

    const merger = offline.createChannelMerger(2);
    const wetGain = offline.createGain();
    wetGain.gain.value = 0.36;

    bus.connect(offline.destination);
    bus.connect(delayLP);
    delayLP.connect(delayL);
    delayLP.connect(delayR);
    delayL.connect(fbL);
    fbL.connect(delayR);
    delayR.connect(fbR);
    fbR.connect(delayL);
    delayL.connect(merger, 0, 0);
    delayR.connect(merger, 0, 1);
    merger.connect(wetGain);
    wetGain.connect(offline.destination);

    if (trackId === 'analog-horizon') {
      // 01. Analog Horizon — Warm Dieter Rams dub-ambient pads in D minor 9 / Bb maj 7
      const chords = [
        [146.83, 174.61, 220.0, 261.63, 329.63], // Dm9
        [116.54, 174.61, 220.0, 293.66, 349.23], // Bbmaj7
        [130.81, 196.0, 246.94, 293.66, 392.0], // C6/9
        [146.83, 174.61, 220.0, 261.63, 293.66], // Dm7
      ];

      // Warm evolving stereo pads (4s per chord)
      chords.forEach((notes, cIdx) => {
        const t0 = cIdx * 4.0;
        notes.forEach((freq, nIdx) => {
          const osc1 = offline.createOscillator();
          const osc2 = offline.createOscillator();
          osc1.type = 'sawtooth';
          osc2.type = 'triangle';
          osc1.frequency.value = freq;
          osc2.frequency.value = freq * 1.0038;

          const filt = offline.createBiquadFilter();
          filt.type = 'lowpass';
          filt.frequency.setValueAtTime(360, t0);
          filt.frequency.linearRampToValueAtTime(1150, t0 + 1.8);
          filt.frequency.exponentialRampToValueAtTime(420, t0 + 3.95);
          filt.Q.value = 1.6;

          const pan = offline.createStereoPanner();
          pan.pan.value = ((nIdx % 2 === 0 ? -1 : 1) * (0.2 + nIdx * 0.12));

          const env = offline.createGain();
          env.gain.setValueAtTime(0.001, t0);
          env.gain.linearRampToValueAtTime(0.052, t0 + 0.85);
          env.gain.setValueAtTime(0.048, t0 + 3.0);
          env.gain.linearRampToValueAtTime(0.001, t0 + 4.0);

          osc1.connect(filt);
          osc2.connect(filt);
          filt.connect(pan);
          pan.connect(env);
          env.connect(bus);

          osc1.start(t0);
          osc2.start(t0);
          osc1.stop(t0 + 4.05);
          osc2.stop(t0 + 4.05);
        });
      });

      // Rhythmic dub sub-bass & muted chord stabs (16 steps @ 1s / 0.5s grid)
      const bassRoots = [73.42, 73.42, 58.27, 58.27, 65.41, 65.41, 73.42, 65.41];
      for (let step = 0; step < 32; step++) {
        const t = step * 0.5;
        const root = bassRoots[Math.floor(step / 4) % bassRoots.length];
        if (step % 2 === 0 || step % 8 === 5) {
          const sub = offline.createOscillator();
          sub.type = 'sine';
          sub.frequency.setValueAtTime(root, t);

          const env = offline.createGain();
          env.gain.setValueAtTime(0.001, t);
          env.gain.linearRampToValueAtTime(0.24, t + 0.025);
          env.gain.exponentialRampToValueAtTime(0.001, t + 0.44);

          sub.connect(env);
          env.connect(bus);
          sub.start(t);
          sub.stop(t + 0.46);
        }

        // Dub echo chord pluck on syncopated offbeats
        if (step % 4 === 3) {
          const chord = chords[Math.floor(step / 8) % chords.length];
          chord.slice(1, 4).forEach((f) => {
            const osc = offline.createOscillator();
            osc.type = 'triangle';
            osc.frequency.value = f * 2;
            const lp = offline.createBiquadFilter();
            lp.type = 'bandpass';
            lp.frequency.setValueAtTime(1600, t);
            lp.Q.value = 1.8;
            const env = offline.createGain();
            env.gain.setValueAtTime(0.001, t);
            env.gain.linearRampToValueAtTime(0.055, t + 0.015);
            env.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
            osc.connect(lp);
            lp.connect(env);
            env.connect(bus);
            osc.start(t);
            osc.stop(t + 0.3);
          });
        }
      }
    } else if (trackId === 'kyoto-concrete') {
      // 02. Kyoto Concrete — Architectural minimalist FM bells & concrete sub-pulse in C# pentatonic
      const scale = [277.18, 329.63, 369.99, 415.3, 493.88, 554.37, 659.25, 739.99];
      const pattern = [0, 3, 5, 2, 4, 6, 3, 1, 0, 4, 7, 5, 2, 6, 4, 3];

      // Sub architectural drone
      const drone = offline.createOscillator();
      drone.type = 'sine';
      drone.frequency.value = 69.3; // C#2
      const droneLfo = offline.createOscillator();
      droneLfo.frequency.value = 0.125; // exact 2 cycles per 16s loop
      const droneLfoGain = offline.createGain();
      droneLfoGain.gain.value = 0.05;
      const droneGain = offline.createGain();
      droneGain.gain.value = 0.18;
      droneLfo.connect(droneLfoGain);
      droneLfoGain.connect(droneGain.gain);
      drone.connect(droneGain);
      droneGain.connect(bus);
      drone.start(0);
      droneLfo.start(0);
      drone.stop(duration);
      droneLfo.stop(duration);

      // Pluck FM Rhodes / glass bell sequence
      for (let i = 0; i < 32; i++) {
        const t = i * 0.5;
        const noteFreq = scale[pattern[i % pattern.length]];

        const carrier = offline.createOscillator();
        const mod = offline.createOscillator();
        const modGain = offline.createGain();
        carrier.type = 'sine';
        mod.type = 'sine';
        carrier.frequency.value = noteFreq;
        mod.frequency.value = noteFreq * 2.0;

        modGain.gain.setValueAtTime(noteFreq * 0.65, t);
        modGain.gain.exponentialRampToValueAtTime(2.0, t + 0.32);

        const pan = offline.createStereoPanner();
        pan.pan.value = Math.sin(i * 0.9) * 0.65;

        const env = offline.createGain();
        env.gain.setValueAtTime(0.001, t);
        env.gain.linearRampToValueAtTime(i % 4 === 0 ? 0.14 : 0.085, t + 0.008);
        env.gain.exponentialRampToValueAtTime(0.0008, t + 1.15);

        mod.connect(modGain);
        modGain.connect(carrier.frequency);
        carrier.connect(pan);
        pan.connect(env);
        env.connect(bus);

        carrier.start(t);
        mod.start(t);
        carrier.stop(t + 1.2);
        mod.stop(t + 1.2);

        // Minimal muted wooden pulse every bar
        if (i % 4 === 0) {
          const kick = offline.createOscillator();
          kick.type = 'triangle';
          kick.frequency.setValueAtTime(140, t);
          kick.frequency.exponentialRampToValueAtTime(52, t + 0.12);
          const kEnv = offline.createGain();
          kEnv.gain.setValueAtTime(0.001, t);
          kEnv.gain.linearRampToValueAtTime(0.22, t + 0.01);
          kEnv.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
          kick.connect(kEnv);
          kEnv.connect(bus);
          kick.start(t);
          kick.stop(t + 0.26);
        }
      }
    } else {
      // 03. Midnight Tape — Slow nocturnal tape-warble electric piano chords in A minor / F maj 7
      const chords = [
        [110.0, 164.81, 196.0, 246.94, 329.63], // Am9
        [87.31, 130.81, 164.81, 220.0, 261.63], // Fmaj7
        [98.0, 146.83, 196.0, 246.94, 293.66], // G6
        [82.41, 123.47, 164.81, 196.0, 246.94], // Em7
      ];

      chords.forEach((notes, cIdx) => {
        const t0 = cIdx * 4.0;
        notes.forEach((freq, nIdx) => {
          const osc = offline.createOscillator();
          const overtone = offline.createOscillator();
          osc.type = 'sine';
          overtone.type = 'triangle';
          osc.frequency.value = freq;
          overtone.frequency.value = freq * 2.0;

          // Subtle analog tape wow/flutter LFO
          const wow = offline.createOscillator();
          wow.frequency.value = 0.5 + nIdx * 0.125;
          const wowDepth = offline.createGain();
          wowDepth.gain.value = freq * 0.0045;
          wow.connect(wowDepth);
          wowDepth.connect(osc.frequency);

          const lp = offline.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(1400, t0);
          lp.frequency.exponentialRampToValueAtTime(520, t0 + 3.8);

          const pan = offline.createStereoPanner();
          pan.pan.value = (nIdx - 2) * 0.24;

          const overGain = offline.createGain();
          overGain.gain.value = 0.22;

          const env = offline.createGain();
          env.gain.setValueAtTime(0.001, t0);
          env.gain.linearRampToValueAtTime(0.095, t0 + 0.18 + nIdx * 0.03);
          env.gain.exponentialRampToValueAtTime(0.015, t0 + 3.7);
          env.gain.linearRampToValueAtTime(0.001, t0 + 4.0);

          osc.connect(lp);
          overtone.connect(overGain);
          overGain.connect(lp);
          lp.connect(pan);
          pan.connect(env);
          env.connect(bus);

          osc.start(t0);
          overtone.start(t0);
          wow.start(t0);
          osc.stop(t0 + 4.02);
          overtone.stop(t0 + 4.02);
          wow.stop(t0 + 4.02);
        });
      });

      // Gentle melodic tape lead notes floating above chords
      const melody: [number, number][] = [
        [1.5, 493.88],
        [3.0, 440.0],
        [5.5, 523.25],
        [7.25, 440.0],
        [9.5, 392.0],
        [11.5, 440.0],
        [13.5, 329.63],
      ];
      melody.forEach(([t, freq]) => {
        const osc = offline.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const env = offline.createGain();
        env.gain.setValueAtTime(0.001, t);
        env.gain.linearRampToValueAtTime(0.075, t + 0.08);
        env.gain.exponentialRampToValueAtTime(0.0008, t + 1.8);
        osc.connect(env);
        env.connect(bus);
        osc.start(t);
        osc.stop(t + 1.85);
      });
    }

    const rendered = await offline.startRendering();

    // Smooth micro crossfade on first/last 20ms for click-free infinite vinyl loop
    const fadeSamples = Math.floor(sampleRate * 0.02);
    for (let ch = 0; ch < rendered.numberOfChannels; ch++) {
      const data = rendered.getChannelData(ch);
      for (let i = 0; i < fadeSamples; i++) {
        const gain = i / fadeSamples;
        data[i] *= gain;
        data[data.length - 1 - i] *= gain;
      }
    }

    return rendered;
  }

  public dispose(): void {
    this.playSessionId++;
    this.isPlayingAudio = false;
    this.stopSourceNode(false);
    foleyEngine.dispose();

    this.warmthShelf?.disconnect();
    this.eqLow?.disconnect();
    this.eqMid?.disconnect();
    this.eqHigh?.disconnect();
    this.moduleDryGain?.disconnect();
    this.tubeShaper?.disconnect();
    this.tubeWarmth?.disconnect();
    this.tubeWetGain?.disconnect();
    this.monitorHp?.disconnect();
    this.monitorPresence?.disconnect();
    this.monitorWetGain?.disconnect();
    this.analogLowpass?.disconnect();
    this.masterGain?.disconnect();
    this.analyser?.disconnect();

    this.warmthShelf = null;
    this.eqLow = null;
    this.eqMid = null;
    this.eqHigh = null;
    this.moduleDryGain = null;
    this.tubeShaper = null;
    this.tubeWarmth = null;
    this.tubeWetGain = null;
    this.monitorHp = null;
    this.monitorPresence = null;
    this.monitorWetGain = null;
    this.analogLowpass = null;
    this.masterGain = null;
    this.analyser = null;
    this.fftBytes = null;
    this.generativeCache.clear();
    this.localCache.clear();
    this.renderingPromises.clear();

    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close();
    }
    this.ctx = null;
  }
}

export const audioEngine = new AudioEngine();

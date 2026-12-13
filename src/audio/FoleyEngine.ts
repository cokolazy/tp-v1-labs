/**
 * Procedural mechanical hardware foley synthesizer & vinyl surface crackle loop.
 * Uses native Web Audio API with zero external audio assets.
 */
class FoleyEngine {
  private ctx: AudioContext | null = null;
  private foleyBus: GainNode | null = null;
  private crackleGain: GainNode | null = null;
  private crackleSource: AudioBufferSourceNode | null = null;
  private crackleBuffer: AudioBuffer | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private crackleEnabled = true;
  private vinylActive = false;
  private lastScratchMs = 0;

  /**
   * Attaches FoleyEngine to the shared AudioContext and optional master destination.
   */
  public attach(ctx: AudioContext, crackleDestination?: AudioNode): void {
    if (this.ctx === ctx) return;
    this.ctx = ctx;

    // Dedicated dry mechanical SFX bus routed directly to output (clicks stay audible even at low gain)
    this.foleyBus = ctx.createGain();
    this.foleyBus.gain.value = 0.65;
    this.foleyBus.connect(ctx.destination);

    // Pre-generate 0.5s white noise buffer for tactile switch transients
    const nLen = Math.floor(ctx.sampleRate * 0.5);
    this.noiseBuffer = ctx.createBuffer(1, nLen, ctx.sampleRate);
    const nData = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < nLen; i++) {
      nData[i] = Math.random() * 2 - 1;
    }

    // Pre-generate 4s seamless analog vinyl surface noise + dust crackle loop
    const cLen = Math.floor(ctx.sampleRate * 4.0);
    this.crackleBuffer = ctx.createBuffer(2, cLen, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = this.crackleBuffer.getChannelData(ch);
      let pink = 0;
      for (let i = 0; i < cLen; i++) {
        const white = Math.random() * 2 - 1;
        pink = 0.96 * pink + 0.04 * white;

        // Rare dust pops & micro-ticks
        const r = Math.random();
        let pop = 0;
        if (r > 0.99945) {
          pop = (Math.random() * 1.4 - 0.7) * 0.85;
        } else if (r > 0.9965) {
          pop = (Math.random() * 0.45 - 0.225) * 0.5;
        }
        data[i] = pink * 0.085 + white * 0.012 + pop;
      }
    }

    // Crackle EQ chain (warm analog dust band)
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 420;

    const bp = ctx.createBiquadFilter();
    bp.type = 'peaking';
    bp.frequency.value = 2600;
    bp.Q.value = 0.85;
    bp.gain.value = 4.5;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 6800;

    this.crackleGain = ctx.createGain();
    this.crackleGain.gain.value = 0;

    this.crackleSource = ctx.createBufferSource();
    this.crackleSource.buffer = this.crackleBuffer;
    this.crackleSource.loop = true;

    this.crackleSource.connect(hp);
    hp.connect(bp);
    bp.connect(lp);
    lp.connect(this.crackleGain);
    this.crackleGain.connect(crackleDestination ?? ctx.destination);
    this.crackleSource.start();
  }

  public setCrackleState(enabled: boolean, vinylActive: boolean): void {
    this.crackleEnabled = enabled;
    this.vinylActive = vinylActive;
    if (!this.ctx || !this.crackleGain) return;
    const target = this.crackleEnabled && this.vinylActive ? 0.24 : 0;
    this.crackleGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.045);
  }

  /**
   * Short, crisp mechanical keycap press click (PLAY, STOP, RECORD, MODE, SCAN, FM).
   */
  public playKeycapClick(variant: 'heavy' | 'light' = 'heavy'): void {
    if (!this.ctx || !this.foleyBus || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Layer 1: Crisp switch snap transient
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(variant === 'heavy' ? 2900 : 3800, now);
    bp.Q.value = 1.6;

    const nEnv = this.ctx.createGain();
    nEnv.gain.setValueAtTime(0.001, now);
    nEnv.gain.linearRampToValueAtTime(variant === 'heavy' ? 0.36 : 0.24, now + 0.0015);
    nEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.016);

    noise.connect(bp);
    bp.connect(nEnv);
    nEnv.connect(this.foleyBus);
    noise.start(now, Math.random() * 0.2, 0.025);

    // Layer 2: Machined aluminum chassis bottom-out thock
    const bodyOsc = this.ctx.createOscillator();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(variant === 'heavy' ? 240 : 320, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(variant === 'heavy' ? 88 : 130, now + 0.024);

    const bEnv = this.ctx.createGain();
    bEnv.gain.setValueAtTime(0.001, now);
    bEnv.gain.linearRampToValueAtTime(variant === 'heavy' ? 0.22 : 0.14, now + 0.002);
    bEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.028);

    bodyOsc.connect(bEnv);
    bEnv.connect(this.foleyBus);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.032);
  }

  /**
   * Metallic bat-handle toggle detent snap (33/45 RPM, CRACKLE ON/OFF).
   */
  public playToggleSnap(flippedUp: boolean): void {
    if (!this.ctx || !this.foleyBus || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const triggerMicroSnap = (offset: number, freq: number, amp: number) => {
      if (!this.ctx || !this.foleyBus || !this.noiseBuffer) return;
      const t = now + offset;

      // Metallic ping resonance
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.62, t + 0.018);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(amp, t + 0.001);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.02);

      osc.connect(env);
      env.connect(this.foleyBus);
      osc.start(t);
      osc.stop(t + 0.024);

      // Sharp metal detent noise
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(freq * 1.1, t);
      hp.Q.value = 3.2;

      const nEnv = this.ctx.createGain();
      nEnv.gain.setValueAtTime(0.001, t);
      nEnv.gain.linearRampToValueAtTime(amp * 1.35, t + 0.001);
      nEnv.gain.exponentialRampToValueAtTime(0.001, t + 0.01);

      src.connect(hp);
      hp.connect(nEnv);
      nEnv.connect(this.foleyBus);
      src.start(t, Math.random() * 0.25, 0.015);
    };

    // Spring release + hard metallic stop
    const baseFreq = flippedUp ? 4400 : 3650;
    triggerMicroSnap(0, baseFreq * 0.85, 0.14);
    triggerMicroSnap(0.013, baseFreq, 0.24);
  }

  /**
   * Soft cartridge thump & diamond needle settling into vinyl lead-in groove.
   */
  public playStylusDrop(): void {
    if (!this.ctx || !this.foleyBus || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Low damped cartridge contact thud
    const thump = this.ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(118, now);
    thump.frequency.exponentialRampToValueAtTime(42, now + 0.065);

    const tEnv = this.ctx.createGain();
    tEnv.gain.setValueAtTime(0.001, now);
    tEnv.gain.linearRampToValueAtTime(0.32, now + 0.005);
    tEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    thump.connect(tEnv);
    tEnv.connect(this.foleyBus);
    thump.start(now);
    thump.stop(now + 0.085);

    // Subtle vinyl groove scrape + micro static pop
    const scrape = this.ctx.createBufferSource();
    scrape.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1650, now);
    bp.Q.value = 1.1;

    const sEnv = this.ctx.createGain();
    sEnv.gain.setValueAtTime(0.001, now);
    sEnv.gain.linearRampToValueAtTime(0.18, now + 0.008);
    sEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    scrape.connect(bp);
    bp.connect(sEnv);
    sEnv.connect(this.foleyBus);
    scrape.start(now, Math.random() * 0.2, 0.11);
  }

  /**
   * Subtle cueing lever / stylus lift off vinyl groove.
   */
  public playStylusLift(): void {
    if (!this.ctx || !this.foleyBus || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(78, now);
    osc.frequency.exponentialRampToValueAtTime(145, now + 0.032);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.14, now + 0.004);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

    osc.connect(env);
    env.connect(this.foleyBus);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  /**
   * Synthesized matte paper-sleeve friction slide when swapping vinyl discs.
   */
  public playVinylSleeveSlide(direction: 'out' | 'in' = 'out'): void {
    if (!this.ctx || !this.foleyBus || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.35;
    if (direction === 'out') {
      bp.frequency.setValueAtTime(1050, now);
      bp.frequency.exponentialRampToValueAtTime(2150, now + 0.17);
    } else {
      bp.frequency.setValueAtTime(1950, now);
      bp.frequency.exponentialRampToValueAtTime(920, now + 0.17);
    }

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 4200;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.22, now + 0.032);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

    src.connect(bp);
    bp.connect(lp);
    lp.connect(env);
    env.connect(this.foleyBus);
    src.start(now, Math.random() * 0.2, 0.21);
  }

  /**
   * Soft damped audiophile vinyl thud settling onto the machined platter mat.
   */
  public playPlatterThud(): void {
    if (!this.ctx || !this.foleyBus || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Low damped platter body thump
    const body = this.ctx.createOscillator();
    body.type = 'sine';
    body.frequency.setValueAtTime(96, now);
    body.frequency.exponentialRampToValueAtTime(36, now + 0.09);

    const bEnv = this.ctx.createGain();
    bEnv.gain.setValueAtTime(0.001, now);
    bEnv.gain.linearRampToValueAtTime(0.36, now + 0.006);
    bEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    body.connect(bEnv);
    bEnv.connect(this.foleyBus);
    body.start(now);
    body.stop(now + 0.12);

    // Subtle matte vinyl-on-platter surface tap
    const tap = this.ctx.createBufferSource();
    tap.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(640, now);
    bp.Q.value = 1.2;

    const tEnv = this.ctx.createGain();
    tEnv.gain.setValueAtTime(0.001, now);
    tEnv.gain.linearRampToValueAtTime(0.16, now + 0.004);
    tEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.028);

    tap.connect(bp);
    bp.connect(tEnv);
    tEnv.connect(this.foleyBus);
    tap.start(now, Math.random() * 0.2, 0.035);
  }

  /**
   * Metallic neodymium snap when magnetically docking or detaching a side module (TP-P1 / TP-S1).
   */
  public playMagneticSnap(attaching = true): void {
    if (!this.ctx || !this.foleyBus || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Layer 1: High-velocity magnetic pull click
    const click = this.ctx.createOscillator();
    click.type = 'sine';
    click.frequency.setValueAtTime(attaching ? 2600 : 1950, now);
    click.frequency.exponentialRampToValueAtTime(attaching ? 780 : 540, now + 0.022);

    const cEnv = this.ctx.createGain();
    cEnv.gain.setValueAtTime(0.001, now);
    cEnv.gain.linearRampToValueAtTime(0.28, now + 0.0015);
    cEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.028);

    click.connect(cEnv);
    cEnv.connect(this.foleyBus);
    click.start(now);
    click.stop(now + 0.032);

    // Layer 2: Solid 6061 aluminum chassis coupling thump (delayed 16ms on attach for 2-stage snap)
    const thumpT = attaching ? now + 0.016 : now;
    const body = this.ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(attaching ? 195 : 145, thumpT);
    body.frequency.exponentialRampToValueAtTime(58, thumpT + 0.065);

    const bEnv = this.ctx.createGain();
    bEnv.gain.setValueAtTime(0.001, thumpT);
    bEnv.gain.linearRampToValueAtTime(attaching ? 0.34 : 0.22, thumpT + 0.003);
    bEnv.gain.exponentialRampToValueAtTime(0.001, thumpT + 0.075);

    body.connect(bEnv);
    bEnv.connect(this.foleyBus);
    body.start(thumpT);
    body.stop(thumpT + 0.082);

    // Layer 3: Crisp pogo-pin metallic transient
    const pin = this.ctx.createBufferSource();
    pin.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(attaching ? 4600 : 3400, thumpT);
    bp.Q.value = 3.6;

    const pEnv = this.ctx.createGain();
    pEnv.gain.setValueAtTime(0.001, thumpT);
    pEnv.gain.linearRampToValueAtTime(0.24, thumpT + 0.001);
    pEnv.gain.exponentialRampToValueAtTime(0.001, thumpT + 0.014);

    pin.connect(bp);
    bp.connect(pEnv);
    pEnv.connect(this.foleyBus);
    pin.start(thumpT, Math.random() * 0.2, 0.02);
  }

  /**
   * Soft damped acrylic friction hinge glide & settle when opening/closing the dust cover.
   */
  public playHingeCreak(opening = true): void {
    if (!this.ctx || !this.foleyBus || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Layer 1: Damped hydraulic hinge glide noise
    const glide = this.ctx.createBufferSource();
    glide.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 2.4;
    if (opening) {
      bp.frequency.setValueAtTime(480, now);
      bp.frequency.exponentialRampToValueAtTime(1250, now + 0.24);
    } else {
      bp.frequency.setValueAtTime(1180, now);
      bp.frequency.exponentialRampToValueAtTime(420, now + 0.22);
    }

    const gEnv = this.ctx.createGain();
    gEnv.gain.setValueAtTime(0.001, now);
    gEnv.gain.linearRampToValueAtTime(0.11, now + 0.04);
    gEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    glide.connect(bp);
    bp.connect(gEnv);
    gEnv.connect(this.foleyBus);
    glide.start(now, Math.random() * 0.15, 0.28);

    // Layer 2: Soft rubber bumper settle tap on close (or detent click on open)
    const settleT = now + (opening ? 0.19 : 0.21);
    const tap = this.ctx.createOscillator();
    tap.type = 'sine';
    tap.frequency.setValueAtTime(opening ? 320 : 128, settleT);
    tap.frequency.exponentialRampToValueAtTime(opening ? 180 : 54, settleT + 0.045);

    const tEnv = this.ctx.createGain();
    tEnv.gain.setValueAtTime(0.001, settleT);
    tEnv.gain.linearRampToValueAtTime(opening ? 0.08 : 0.18, settleT + 0.004);
    tEnv.gain.exponentialRampToValueAtTime(0.001, settleT + 0.055);

    tap.connect(tEnv);
    tEnv.connect(this.foleyBus);
    tap.start(settleT);
    tap.stop(settleT + 0.06);
  }

  /**
   * Subtle tactile vinyl scratch friction SFX while manually scrubbing the platter.
   * Throttled so dragging feels continuous and authentic without audio clipping.
   */
  public playVinylScratch(intensity: number, pitchFactor = 1.0): void {
    if (!this.ctx || !this.foleyBus || !this.noiseBuffer) return;
    const nowMs = performance.now();
    if (nowMs - this.lastScratchMs < 42) return;
    this.lastScratchMs = nowMs;

    const clampedInt = Math.max(0.05, Math.min(1.0, intensity));
    const clampedPitch = Math.max(0.45, Math.min(2.4, pitchFactor));
    const now = this.ctx.currentTime;

    // Layer 1: Needle-in-groove vinyl friction burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1100 * clampedPitch, now);
    bp.frequency.exponentialRampToValueAtTime(1900 * clampedPitch, now + 0.048);
    bp.Q.value = 2.6;

    const nEnv = this.ctx.createGain();
    nEnv.gain.setValueAtTime(0.001, now);
    nEnv.gain.linearRampToValueAtTime(0.16 * clampedInt, now + 0.008);
    nEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    src.connect(bp);
    bp.connect(nEnv);
    nEnv.connect(this.foleyBus);
    src.start(now, Math.random() * 0.25, 0.062);

    // Layer 2: Soft resonant groove pitch chirp
    const chirp = this.ctx.createOscillator();
    chirp.type = 'triangle';
    chirp.frequency.setValueAtTime(290 * clampedPitch, now);
    chirp.frequency.exponentialRampToValueAtTime(460 * clampedPitch, now + 0.04);

    const cEnv = this.ctx.createGain();
    cEnv.gain.setValueAtTime(0.001, now);
    cEnv.gain.linearRampToValueAtTime(0.042 * clampedInt, now + 0.006);
    cEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.046);

    chirp.connect(cEnv);
    cEnv.connect(this.foleyBus);
    chirp.start(now);
    chirp.stop(now + 0.05);
  }

  /**
   * Precision pneumatic rail slide & machined detent click when toggling 3D Exploded View.
   */
  public playExplodeSlide(expanding: boolean): void {
    if (!this.ctx || !this.foleyBus || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Layer 1: Filtered pneumatic air-rail glide
    const air = this.ctx.createBufferSource();
    air.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.9;
    if (expanding) {
      bp.frequency.setValueAtTime(620, now);
      bp.frequency.exponentialRampToValueAtTime(2250, now + 0.28);
    } else {
      bp.frequency.setValueAtTime(2050, now);
      bp.frequency.exponentialRampToValueAtTime(540, now + 0.26);
    }

    const airEnv = this.ctx.createGain();
    airEnv.gain.setValueAtTime(0.001, now);
    airEnv.gain.linearRampToValueAtTime(0.18, now + 0.045);
    airEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.31);

    air.connect(bp);
    bp.connect(airEnv);
    airEnv.connect(this.foleyBus);
    air.start(now, Math.random() * 0.15, 0.34);

    // Layer 2: Soft precision actuator glide tone
    const servo = this.ctx.createOscillator();
    servo.type = 'triangle';
    if (expanding) {
      servo.frequency.setValueAtTime(115, now);
      servo.frequency.exponentialRampToValueAtTime(220, now + 0.24);
    } else {
      servo.frequency.setValueAtTime(205, now);
      servo.frequency.exponentialRampToValueAtTime(92, now + 0.24);
    }

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;

    const sEnv = this.ctx.createGain();
    sEnv.gain.setValueAtTime(0.001, now);
    sEnv.gain.linearRampToValueAtTime(0.09, now + 0.03);
    sEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.27);

    servo.connect(lp);
    lp.connect(sEnv);
    sEnv.connect(this.foleyBus);
    servo.start(now);
    servo.stop(now + 0.29);

    // Layer 3: Subtle machined lock detent at travel settle
    const lockT = now + 0.23;
    const detent = this.ctx.createOscillator();
    detent.type = 'sine';
    detent.frequency.setValueAtTime(expanding ? 1680 : 1240, lockT);
    detent.frequency.exponentialRampToValueAtTime(expanding ? 940 : 620, lockT + 0.022);

    const dEnv = this.ctx.createGain();
    dEnv.gain.setValueAtTime(0.001, lockT);
    dEnv.gain.linearRampToValueAtTime(0.11, lockT + 0.002);
    dEnv.gain.exponentialRampToValueAtTime(0.001, lockT + 0.028);

    detent.connect(dEnv);
    dEnv.connect(this.foleyBus);
    detent.start(lockT);
    detent.stop(lockT + 0.032);
  }

  /**
   * Warm analog studio harmonic chime on Focus / Break Pomodoro session completion.
   */
  public playFocusChime(): void {
    if (!this.ctx || !this.foleyBus) return;
    const now = this.ctx.currentTime;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2400, now);
    lp.connect(this.foleyBus);

    // Warm Fmaj7 studio bell arpeggio (F4, A4, C5, E5)
    const tones = [349.23, 440.0, 523.25, 659.25];
    tones.forEach((freq, idx) => {
      if (!this.ctx) return;
      const t = now + idx * 0.11;
      const osc = this.ctx.createOscillator();
      const overtone = this.ctx.createOscillator();
      osc.type = 'sine';
      overtone.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      overtone.frequency.setValueAtTime(freq * 2, t);

      const overGain = this.ctx.createGain();
      overGain.gain.value = 0.16;

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(0.14, t + 0.018);
      env.gain.exponentialRampToValueAtTime(0.0008, t + 1.65);

      osc.connect(env);
      overtone.connect(overGain);
      overGain.connect(env);
      env.connect(lp);

      osc.start(t);
      overtone.start(t);
      osc.stop(t + 1.7);
      overtone.stop(t + 1.7);
    });
  }

  public dispose(): void {
    try {
      this.crackleSource?.stop();
    } catch {
      // Already stopped
    }
    this.crackleSource?.disconnect();
    this.crackleGain?.disconnect();
    this.foleyBus?.disconnect();
    this.crackleSource = null;
    this.crackleGain = null;
    this.foleyBus = null;
    this.crackleBuffer = null;
    this.noiseBuffer = null;
    this.ctx = null;
    this.vinylActive = false;
  }
}

export const foleyEngine = new FoleyEngine();

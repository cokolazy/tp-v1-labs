import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(__dirname, '../public/soundtrack.wav');

const SAMPLE_RATE = 44100;
const FPS = 30;
const TOTAL_FRAMES = 1050;
const DURATION_SEC = TOTAL_FRAMES / FPS; // 35.0s exact
const TOTAL_SAMPLES = Math.round(SAMPLE_RATE * DURATION_SEC);
const TWO_PI = Math.PI * 2;

const frameToSec = (frame) => frame / FPS;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Deterministic PRNG (Mulberry32) for reproducible vinyl crackle and foley transients.
 */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Simple stereo Biquad filter (Audio EQ Cookbook) for real analog sweeps & 3-band EQ.
 */
class Biquad {
  constructor() {
    this.b0 = 1;
    this.b1 = 0;
    this.b2 = 0;
    this.a1 = 0;
    this.a2 = 0;
    this.x1 = 0;
    this.x2 = 0;
    this.y1 = 0;
    this.y2 = 0;
  }

  setLowpass(freq, q = 0.707) {
    const w0 = (TWO_PI * clamp(freq, 20, SAMPLE_RATE * 0.45)) / SAMPLE_RATE;
    const cosW = Math.cos(w0);
    const alpha = Math.sin(w0) / (2 * q);
    const a0 = 1 + alpha;
    this.b0 = ((1 - cosW) / 2) / a0;
    this.b1 = (1 - cosW) / a0;
    this.b2 = ((1 - cosW) / 2) / a0;
    this.a1 = (-2 * cosW) / a0;
    this.a2 = (1 - alpha) / a0;
  }

  setBandpass(freq, q = 1.4) {
    const w0 = (TWO_PI * clamp(freq, 20, SAMPLE_RATE * 0.45)) / SAMPLE_RATE;
    const cosW = Math.cos(w0);
    const alpha = Math.sin(w0) / (2 * q);
    const a0 = 1 + alpha;
    this.b0 = alpha / a0;
    this.b1 = 0;
    this.b2 = -alpha / a0;
    this.a1 = (-2 * cosW) / a0;
    this.a2 = (1 - alpha) / a0;
  }

  setLowShelf(freq, gainDb) {
    const A = Math.pow(10, gainDb / 40);
    const w0 = (TWO_PI * freq) / SAMPLE_RATE;
    const cosW = Math.cos(w0);
    const sinW = Math.sin(w0);
    const alpha = (sinW / 2) * Math.sqrt((A + 1 / A) * (1 / 0.9 - 1) + 2);
    const twoSqrtAAlpha = 2 * Math.sqrt(A) * alpha;
    const a0 = A + 1 + (A - 1) * cosW + twoSqrtAAlpha;
    this.b0 = (A * (A + 1 - (A - 1) * cosW + twoSqrtAAlpha)) / a0;
    this.b1 = (2 * A * (A - 1 - (A + 1) * cosW)) / a0;
    this.b2 = (A * (A + 1 - (A - 1) * cosW - twoSqrtAAlpha)) / a0;
    this.a1 = (-2 * (A - 1 + (A + 1) * cosW)) / a0;
    this.a2 = (A + 1 + (A - 1) * cosW - twoSqrtAAlpha) / a0;
  }

  setPeaking(freq, q, gainDb) {
    const A = Math.pow(10, gainDb / 40);
    const w0 = (TWO_PI * freq) / SAMPLE_RATE;
    const cosW = Math.cos(w0);
    const alpha = Math.sin(w0) / (2 * q);
    const a0 = 1 + alpha / A;
    this.b0 = (1 + alpha * A) / a0;
    this.b1 = (-2 * cosW) / a0;
    this.b2 = (1 - alpha * A) / a0;
    this.a1 = (-2 * cosW) / a0;
    this.a2 = (1 - alpha / A) / a0;
  }

  setHighShelf(freq, gainDb) {
    const A = Math.pow(10, gainDb / 40);
    const w0 = (TWO_PI * freq) / SAMPLE_RATE;
    const cosW = Math.cos(w0);
    const sinW = Math.sin(w0);
    const alpha = (sinW / 2) * Math.sqrt((A + 1 / A) * (1 / 0.9 - 1) + 2);
    const twoSqrtAAlpha = 2 * Math.sqrt(A) * alpha;
    const a0 = A + 1 - (A - 1) * cosW + twoSqrtAAlpha;
    this.b0 = (A * (A + 1 + (A - 1) * cosW + twoSqrtAAlpha)) / a0;
    this.b1 = (-2 * A * (A - 1 + (A + 1) * cosW)) / a0;
    this.b2 = (A * (A + 1 + (A - 1) * cosW - twoSqrtAAlpha)) / a0;
    this.a1 = (2 * (A - 1 - (A + 1) * cosW)) / a0;
    this.a2 = (A + 1 - (A - 1) * cosW - twoSqrtAAlpha) / a0;
  }

  process(x) {
    const y =
      this.b0 * x +
      this.b1 * this.x1 +
      this.b2 * this.x2 -
      this.a1 * this.y1 -
      this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

// Buffers: musical bed + dedicated dry foley bus + vinyl noise bus
const bedL = new Float32Array(TOTAL_SAMPLES);
const bedR = new Float32Array(TOTAL_SAMPLES);
const foleyL = new Float32Array(TOTAL_SAMPLES);
const foleyR = new Float32Array(TOTAL_SAMPLES);
const vinylL = new Float32Array(TOTAL_SAMPLES);
const vinylR = new Float32Array(TOTAL_SAMPLES);

const rand = mulberry32(2026042);

// Helper: mix mono sample with constant-power stereo pan (-1..+1)
function addStereo(bufL, bufR, idx, sample, pan = 0) {
  if (idx < 0 || idx >= TOTAL_SAMPLES) return;
  const angle = ((pan + 1) * Math.PI) / 4;
  bufL[idx] += sample * Math.cos(angle);
  bufR[idx] += sample * Math.sin(angle);
}

// ============================================================================
// 1. VINYL SURFACE CRACKLE + WARM LOW-PASSED TAPE HISS (0.0s -> 35.0s)
// ============================================================================
{
  const lpL = new Biquad();
  const lpR = new Biquad();
  lpL.setLowpass(3600, 0.7);
  lpR.setLowpass(3600, 0.7);
  let pinkL = 0;
  let pinkR = 0;

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const wL = rand() * 2 - 1;
    const wR = rand() * 2 - 1;
    pinkL = 0.965 * pinkL + 0.035 * wL;
    pinkR = 0.965 * pinkR + 0.035 * wR;

    // Subtle analog dust crackle impulses
    const rL = rand();
    const rR = rand();
    let popL = 0;
    let popR = 0;
    if (rL > 0.99955) popL = (rand() * 1.4 - 0.7) * 0.24;
    else if (rL > 0.997) popL = (rand() * 0.4 - 0.2) * 0.08;

    if (rR > 0.99955) popR = (rand() * 1.4 - 0.7) * 0.24;
    else if (rR > 0.997) popR = (rand() * 0.4 - 0.2) * 0.08;

    // Gentle fade-in at start and soft vinyl tail fading to silence over final 2.0s
    let env = 1.0;
    if (t < 0.35) env = t / 0.35;
    else if (t > 33.2) env = Math.max(0, 0.5 * (1 + Math.cos(((t - 33.2) / 1.8) * Math.PI)));

    vinylL[i] = (lpL.process(pinkL * 0.16 + wL * 0.012) + popL) * env * 0.42;
    vinylR[i] = (lpR.process(pinkR * 0.16 + wR * 0.012) + popR) * env * 0.42;
  }
}

// ============================================================================
// 2. WARM ANALOG SYNTH PAD (Fmaj9 -> Dm9 -> Cmaj9 -> Am9) + 120 BPM SUB PULSE
// ============================================================================
const CHORDS = [
  { name: 'Fmaj9', root: 87.31, notes: [174.61, 220.0, 261.63, 329.63, 392.0] },
  { name: 'Dm9', root: 73.42, notes: [146.83, 174.61, 220.0, 261.63, 329.63] },
  { name: 'Cmaj9', root: 65.41, notes: [130.81, 164.81, 196.0, 246.94, 293.66] },
  { name: 'Am9', root: 55.0, notes: [110.0, 164.81, 196.0, 246.94, 329.63] },
];

// Schedule chords starting right at the title reveal (frame 60 = 2.0s), 4.0s per chord,
// resolving warmly on Fmaj9 at frame 900 (30.0s -> 35.0s outro fade)
const CHORD_EVENTS = [
  { startSec: 2.0, durSec: 4.5, chord: CHORDS[0] }, // Fmaj9 (Scene 01 reveal -> Scene 02)
  { startSec: 6.0, durSec: 4.5, chord: CHORDS[1] }, // Dm9   (Scene 02 split)
  { startSec: 10.0, durSec: 4.5, chord: CHORDS[2] }, // Cmaj9 (Scene 03 anatomy)
  { startSec: 14.0, durSec: 4.5, chord: CHORDS[3] }, // Am9   (Scene 03 -> Scene 04)
  { startSec: 18.0, durSec: 4.5, chord: CHORDS[0] }, // Fmaj9 (Scene 04 EQ sweep)
  { startSec: 22.0, durSec: 4.5, chord: CHORDS[1] }, // Dm9   (Scene 04 -> Scene 05)
  { startSec: 26.0, durSec: 4.5, chord: CHORDS[2] }, // Cmaj9 (Scene 05 OLED morph)
  { startSec: 30.0, durSec: 5.0, chord: CHORDS[0] }, // Fmaj9 resolution (Scene 06 Outro)
];

// Synthesize rich detuned warm pad with slow LFO filter motion
{
  const padRawL = new Float32Array(TOTAL_SAMPLES);
  const padRawR = new Float32Array(TOTAL_SAMPLES);

  CHORD_EVENTS.forEach((ev) => {
    const startIdx = Math.floor(ev.startSec * SAMPLE_RATE);
    const len = Math.floor(ev.durSec * SAMPLE_RATE);

    ev.chord.notes.forEach((freq, nIdx) => {
      const pan = (nIdx - 2) * 0.28;
      const detune = 1.0032;
      const phaseOffset = rand() * TWO_PI;

      for (let i = 0; i < len; i++) {
        const idx = startIdx + i;
        if (idx >= TOTAL_SAMPLES) break;
        const t = i / SAMPLE_RATE;

        // Smooth analog attack & overlapping release
        const attack = Math.min(1, t / 0.85);
        const releaseStart = ev.durSec - 1.1;
        const release = t > releaseStart ? Math.max(0, (ev.durSec - t) / 1.1) : 1;
        const env = attack * release;

        // Subtle analog tape wow (0.4 Hz)
        const wow = 1 + Math.sin(TWO_PI * 0.35 * t + nIdx) * 0.0018;
        const f1 = freq * wow;
        const f2 = freq * detune * wow;

        // Warm band-limited analog waveform (fundamental + soft 2nd + delicate 3rd)
        const osc1 =
          Math.sin(TWO_PI * f1 * t + phaseOffset) +
          0.32 * Math.sin(TWO_PI * f1 * 2 * t + phaseOffset) +
          0.11 * Math.sin(TWO_PI * f1 * 3 * t + phaseOffset);
        const osc2 =
          Math.sin(TWO_PI * f2 * t) +
          0.24 * Math.sin(TWO_PI * f2 * 2 * t);

        const sample = (osc1 + osc2) * 0.048 * env;
        addStereo(padRawL, padRawR, idx, sample, pan);
      }
    });
  });

  // Pass pad through slow LFO-modulated warm lowpass filter
  const padLpL = new Biquad();
  const padLpR = new Biquad();
  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    if (i % 64 === 0) {
      const t = i / SAMPLE_RATE;
      const lfo = 0.5 + 0.5 * Math.sin(TWO_PI * 0.14 * t);
      const cutoff = 680 + lfo * 820;
      padLpL.setLowpass(cutoff, 0.85);
      padLpR.setLowpass(cutoff * 1.04, 0.85);
    }
    bedL[i] += padLpL.process(padRawL[i]);
    bedR[i] += padLpR.process(padRawR[i]);
  }
}

// Soft Muted 120 BPM Sub-Pulse (every 15 frames = 0.5s, from frame 75 = 2.5s to frame 900 = 30.0s)
{
  for (let f = 75; f < 900; f += 15) {
    const startSec = frameToSec(f);
    const startIdx = Math.floor(startSec * SAMPLE_RATE);

    // Match current chord root for harmonic cohesion
    let currentChord = CHORDS[0];
    for (const ev of CHORD_EVENTS) {
      if (startSec >= ev.startSec) currentChord = ev.chord;
    }

    const beatInBar = Math.floor((f - 75) / 15) % 4;
    const isDownbeat = beatInBar === 0;
    const isOffAccent = beatInBar === 2;

    // Warm sub pulse on beats 1 & 3 (soft ghost on 2 & 4)
    const amp = isDownbeat ? 0.22 : isOffAccent ? 0.16 : 0.065;
    const dur = Math.floor(0.36 * SAMPLE_RATE);
    for (let i = 0; i < dur; i++) {
      const idx = startIdx + i;
      if (idx >= TOTAL_SAMPLES) break;
      const t = i / SAMPLE_RATE;
      const env = Math.min(1, t / 0.012) * Math.exp(-t * 9.2);
      const pitch = currentChord.root * (1 + 0.22 * Math.exp(-t * 36));
      const s = Math.sin(TWO_PI * pitch * t) * amp * env;
      bedL[idx] += s;
      bedR[idx] += s;
    }

    // Subtle muted dub electric-piano pluck on beat 4 with stereo ping-pong echo
    if (beatInBar === 3 && f < 860) {
      const pluckFreq = currentChord.notes[3];
      const echoDelays = [
        { delaySec: 0, gain: 0.075, pan: -0.35 },
        { delaySec: 0.375, gain: 0.042, pan: 0.42 },
        { delaySec: 0.75, gain: 0.02, pan: -0.25 },
      ];
      echoDelays.forEach((echo) => {
        const eStart = startIdx + Math.floor(echo.delaySec * SAMPLE_RATE);
        const eLen = Math.floor(0.32 * SAMPLE_RATE);
        for (let i = 0; i < eLen; i++) {
          const idx = eStart + i;
          if (idx >= TOTAL_SAMPLES) break;
          const t = i / SAMPLE_RATE;
          const env = Math.min(1, t / 0.008) * Math.exp(-t * 11);
          const s =
            (Math.sin(TWO_PI * pluckFreq * t) + 0.25 * Math.sin(TWO_PI * pluckFreq * 2 * t)) *
            echo.gain *
            env;
          addStereo(bedL, bedR, idx, s, echo.pan);
        }
      });
    }
  }
}

// ============================================================================
// 3. SCENE 04 LIVE 3-BAND ANALOG EQ SWEEP APPLIED TO MUSICAL BED (Frames 540–750)
// ============================================================================
{
  const eqLowL = new Biquad();
  const eqLowR = new Biquad();
  const eqMidL = new Biquad();
  const eqMidR = new Biquad();
  const eqHighL = new Biquad();
  const eqHighR = new Biquad();

  const s4Start = Math.floor(frameToSec(540) * SAMPLE_RATE);
  const s4End = Math.floor(frameToSec(765) * SAMPLE_RATE); // gentle return after Scene 04

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    if (i % 64 === 0) {
      let lowDb = 0;
      let midDb = 0;
      let highDb = 0;

      if (i >= s4Start && i <= s4End) {
        const localFrame = (i / SAMPLE_RATE) * FPS - 540;
        // Mirror Scene04SignalPath.tsx EQ faders audibly: bass boost -> mid sculpt -> airy high open-up
        if (localFrame < 75) {
          lowDb = lerp(0, 7.5, clamp((localFrame - 15) / 60, 0, 1));
        } else if (localFrame < 140) {
          lowDb = lerp(7.5, 4.5, clamp((localFrame - 75) / 65, 0, 1));
        } else {
          lowDb = lerp(4.5, 0, clamp((localFrame - 185) / 35, 0, 1));
        }

        if (localFrame < 90) {
          midDb = lerp(0, -3.5, clamp((localFrame - 25) / 65, 0, 1));
        } else if (localFrame < 160) {
          midDb = lerp(-3.5, 2.0, clamp((localFrame - 90) / 70, 0, 1));
        } else {
          midDb = lerp(2.0, 0, clamp((localFrame - 185) / 35, 0, 1));
        }

        if (localFrame < 100) {
          highDb = lerp(0, 4.0, clamp((localFrame - 35) / 65, 0, 1));
        } else if (localFrame < 165) {
          highDb = lerp(4.0, 8.0, clamp((localFrame - 100) / 65, 0, 1));
        } else {
          highDb = lerp(8.0, 0, clamp((localFrame - 185) / 35, 0, 1));
        }
      }

      eqLowL.setLowShelf(120, lowDb);
      eqLowR.setLowShelf(120, lowDb);
      eqMidL.setPeaking(1200, 1.0, midDb);
      eqMidR.setPeaking(1200, 1.0, midDb);
      eqHighL.setHighShelf(5200, highDb);
      eqHighR.setHighShelf(5200, highDb);
    }

    bedL[i] = eqHighL.process(eqMidL.process(eqLowL.process(bedL[i])));
    bedR[i] = eqHighR.process(eqMidR.process(eqLowR.process(bedR[i])));
  }
}

// ============================================================================
// 4. FRAME-ACCURATE MECHANICAL FOLEY & TRANSITION SFX
// ============================================================================

/** Crisp mechanical keycap / switch click */
function triggerSwitchClick(frame, { heavy = true, pan = 0, gain = 1.0 } = {}) {
  const startIdx = Math.floor(frameToSec(frame) * SAMPLE_RATE);
  const len = Math.floor(0.036 * SAMPLE_RATE);
  const bp = new Biquad();
  bp.setBandpass(heavy ? 2850 : 3700, 1.6);

  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const n = bp.process(rand() * 2 - 1);
    const nEnv = Math.min(1, t / 0.0012) * Math.exp(-t * 190);
    const bodyFreq = lerp(heavy ? 245 : 330, heavy ? 85 : 130, Math.min(1, t / 0.022));
    const body = Math.sin(TWO_PI * bodyFreq * t) * Math.exp(-t * 120);
    const s = (n * (heavy ? 0.44 : 0.28) * nEnv + body * (heavy ? 0.24 : 0.14)) * gain;
    addStereo(foleyL, foleyR, startIdx + i, s, pan);
  }
}

/** Dual-transient metallic bat-toggle snap */
function triggerToggleSnap(frame, pan = 0.2) {
  const offsets = [
    { dt: 0, freq: 3750, amp: 0.16 },
    { dt: 0.013, freq: 4550, amp: 0.28 },
  ];
  offsets.forEach(({ dt, freq, amp }) => {
    const startIdx = Math.floor((frameToSec(frame) + dt) * SAMPLE_RATE);
    const len = Math.floor(0.025 * SAMPLE_RATE);
    const bp = new Biquad();
    bp.setBandpass(freq, 3.0);
    for (let i = 0; i < len; i++) {
      const t = i / SAMPLE_RATE;
      const env = Math.min(1, t / 0.001) * Math.exp(-t * 175);
      const ping = Math.sin(TWO_PI * freq * t) * 0.55 + bp.process(rand() * 2 - 1) * 0.85;
      addStereo(foleyL, foleyR, startIdx + i, ping * amp * env, pan);
    }
  });
}

/** Smooth filtered air/mechanical slide whoosh + damped metallic settle */
function triggerChassisSplit(frame) {
  const startIdx = Math.floor(frameToSec(frame) * SAMPLE_RATE);
  const dur = 0.48;
  const len = Math.floor(dur * SAMPLE_RATE);
  const bp = new Biquad();

  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const norm = t / dur;
    if (i % 32 === 0) {
      const freq = norm < 0.45 ? lerp(520, 1750, norm / 0.45) : lerp(1750, 740, (norm - 0.45) / 0.55);
      bp.setBandpass(freq, 1.5);
    }
    const env = Math.sin(norm * Math.PI) * 0.34;
    const s = bp.process(rand() * 2 - 1) * env;
    // Slight stereo outward spread as modules separate
    const pan = (norm - 0.5) * 0.5;
    addStereo(foleyL, foleyR, startIdx + i, s, pan);
  }
  // Damped metallic settle lock at end of split
  triggerSwitchClick(frame + 16, { heavy: true, pan: 0, gain: 0.85 });
}

/** Soft vinyl sleeve brush */
function triggerSleeveBrush(frame, pan = -0.25) {
  const startIdx = Math.floor(frameToSec(frame) * SAMPLE_RATE);
  const dur = 0.21;
  const len = Math.floor(dur * SAMPLE_RATE);
  const bp = new Biquad();
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const norm = t / dur;
    if (i % 32 === 0) {
      bp.setBandpass(lerp(1100, 2150, norm), 1.35);
    }
    const env = Math.min(1, t / 0.03) * Math.exp(-t * 14);
    const s = bp.process(rand() * 2 - 1) * 0.28 * env;
    addStereo(foleyL, foleyR, startIdx + i, s, pan);
  }
}

/** Damped audiophile platter thud */
function triggerPlatterThud(frame) {
  const startIdx = Math.floor(frameToSec(frame) * SAMPLE_RATE);
  const len = Math.floor(0.14 * SAMPLE_RATE);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const freq = lerp(96, 36, Math.min(1, t / 0.085));
    const env = Math.min(1, t / 0.005) * Math.exp(-t * 28);
    const s = Math.sin(TWO_PI * freq * t) * 0.38 * env;
    addStereo(foleyL, foleyR, startIdx + i, s, 0);
  }
}

/** Warm Fmaj7 studio harmonic chime matching FoleyEngine.ts */
function triggerFocusChime(frame) {
  const tones = [349.23, 440.0, 523.25, 659.25]; // F4, A4, C5, E5
  const pans = [-0.35, -0.1, 0.15, 0.35];
  tones.forEach((freq, idx) => {
    const startIdx = Math.floor((frameToSec(frame) + idx * 0.11) * SAMPLE_RATE);
    const len = Math.floor(1.85 * SAMPLE_RATE);
    const lp = new Biquad();
    lp.setLowpass(2400, 0.7);
    for (let i = 0; i < len; i++) {
      const t = i / SAMPLE_RATE;
      const env = Math.min(1, t / 0.018) * Math.exp(-t * 2.65);
      const raw =
        Math.sin(TWO_PI * freq * t) + 0.18 * Math.sin(TWO_PI * freq * 2 * t);
      const s = lp.process(raw) * 0.14 * env;
      addStereo(foleyL, foleyR, startIdx + i, s, pans[idx]);
    }
  });
}

// --- Scene 01 Boot (0–120f): Telemetry micro-ticks + sub-bass & relay click on title reveal ---
for (let f = 10; f <= 55; f += 3) {
  const progress = (f - 10) / 45;
  const startIdx = Math.floor(frameToSec(f) * SAMPLE_RATE);
  const len = Math.floor(0.014 * SAMPLE_RATE);
  const freq = lerp(2100, 3600, progress);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.min(1, t / 0.001) * Math.exp(-t * 260);
    const s = Math.sin(TWO_PI * freq * t) * 0.11 * env;
    addStereo(foleyL, foleyR, startIdx + i, s, (progress - 0.5) * 0.3);
  }
}

// Title reveal sub-bass impact + crisp relay click (frame 64 reveal + frame 75 lock)
triggerSwitchClick(64, { heavy: true, pan: 0, gain: 0.9 });
triggerSwitchClick(75, { heavy: true, pan: 0, gain: 1.05 });
{
  const startIdx = Math.floor(frameToSec(75) * SAMPLE_RATE);
  const len = Math.floor(0.65 * SAMPLE_RATE);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const freq = lerp(92, 43.65, Math.min(1, t / 0.16));
    const env = Math.min(1, t / 0.01) * Math.exp(-t * 4.2);
    const s = Math.sin(TWO_PI * freq * t) * 0.34 * env;
    addStereo(foleyL, foleyR, startIdx + i, s, 0);
  }
}

// --- Scene 02 Architecture (120–330f): Mechanical air slide + settle on split (~frame 165) ---
triggerChassisSplit(165);

// --- Scene 03 Anatomy (330–540f): 4 callout clicks + vinyl sleeve brush + platter thud ---
triggerSwitchClick(330, { heavy: true, pan: -0.25, gain: 0.95 }); // Pin 01
triggerSwitchClick(382, { heavy: true, pan: 0.05, gain: 0.95 }); // Pin 02
triggerSleeveBrush(386, -0.3); // Orange pressing brush
triggerSwitchClick(434, { heavy: true, pan: 0.25, gain: 0.95 }); // Pin 03
triggerSleeveBrush(438, 0.25); // Charcoal pressing brush
triggerSwitchClick(486, { heavy: true, pan: 0.0, gain: 0.95 }); // Pin 04
triggerPlatterThud(492); // Sorbothane / Platter settle

// --- Scene 04 Signal Path (540–750f): Bat-toggle snap on 33->45 RPM flip (frame 645) ---
triggerToggleSnap(645, 0.15);

// --- Scene 05 OLED Dual-Mode (750–900f): Scanline blip + warm Fmaj7 Focus chime (~frame 825) ---
{
  // High-tech scanline sweep blip (frame 818 -> 825)
  const startIdx = Math.floor(frameToSec(818) * SAMPLE_RATE);
  const dur = 0.16;
  const len = Math.floor(dur * SAMPLE_RATE);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const norm = t / dur;
    const freq = lerp(1150, 2650, norm);
    const env = Math.sin(norm * Math.PI) * 0.12;
    addStereo(foleyL, foleyR, startIdx + i, Math.sin(TWO_PI * freq * t) * env, (norm - 0.5) * 0.6);
  }
}
triggerFocusChime(825);

// --- Scene 06 Outro (900–1050f): Soft relay settle on end-card ---
triggerSwitchClick(908, { heavy: false, pan: 0, gain: 0.65 });

// ============================================================================
// 5. MASTER MIX, 2.0s OUTRO FADE-OUT & -1.5 dBFS PEAK NORMALIZATION
// ============================================================================
const masterL = new Float32Array(TOTAL_SAMPLES);
const masterR = new Float32Array(TOTAL_SAMPLES);

const fadeStartSec = DURATION_SEC - 2.0; // 33.0s -> 35.0s clean 2.0s fade-out

let maxPeak = 0;
for (let i = 0; i < TOTAL_SAMPLES; i++) {
  const t = i / SAMPLE_RATE;

  // Smooth cosine S-curve fade-out on musical bed & foley (33.0s -> 34.7s),
  // letting gentle vinyl crackle tail kiss silence right at 35.0s
  let musicFade = 1.0;
  if (t >= fadeStartSec) {
    const p = clamp((t - fadeStartSec) / 1.75, 0, 1);
    musicFade = 0.5 * (1 + Math.cos(p * Math.PI));
  }

  let tailFade = 1.0;
  if (t >= fadeStartSec) {
    const p = clamp((t - fadeStartSec) / 2.0, 0, 1);
    tailFade = 0.5 * (1 + Math.cos(p * Math.PI));
  }

  const rawL = (bedL[i] + foleyL[i]) * musicFade + vinylL[i] * tailFade;
  const rawR = (bedR[i] + foleyR[i]) * musicFade + vinylR[i] * tailFade;

  // Gentle analog soft-clip warmth
  const satL = Math.tanh(rawL * 1.08);
  const satR = Math.tanh(rawR * 1.08);

  masterL[i] = satL;
  masterR[i] = satR;

  const absL = Math.abs(satL);
  const absR = Math.abs(satR);
  if (absL > maxPeak) maxPeak = absL;
  if (absR > maxPeak) maxPeak = absR;
}

// Normalize cleanly to -1.5 dBFS (no clipping)
const targetPeak = Math.pow(10, -1.5 / 20); // ~0.841395
const normGain = maxPeak > 0 ? targetPeak / maxPeak : 1;

// ============================================================================
// 6. WRITE 44.1kHz 16-BIT STEREO PCM WAV
// ============================================================================
const numChannels = 2;
const bitsPerSample = 16;
const blockAlign = (numChannels * bitsPerSample) / 8;
const byteRate = SAMPLE_RATE * blockAlign;
const dataSize = TOTAL_SAMPLES * blockAlign;
const buffer = Buffer.alloc(44 + dataSize);

// RIFF Header
buffer.write('RIFF', 0);
buffer.writeUInt32LE(36 + dataSize, 4);
buffer.write('WAVE', 8);
buffer.write('fmt ', 12);
buffer.writeUInt32LE(16, 16); // PCM chunk size
buffer.writeUInt16LE(1, 20); // PCM format
buffer.writeUInt16LE(numChannels, 22);
buffer.writeUInt32LE(SAMPLE_RATE, 24);
buffer.writeUInt32LE(byteRate, 28);
buffer.writeUInt16LE(blockAlign, 32);
buffer.writeUInt16LE(bitsPerSample, 34);
buffer.write('data', 36);
buffer.writeUInt32LE(dataSize, 40);

let offset = 44;
for (let i = 0; i < TOTAL_SAMPLES; i++) {
  const sL = clamp(masterL[i] * normGain, -1, 1);
  const sR = clamp(masterR[i] * normGain, -1, 1);
  buffer.writeInt16LE(Math.round(sL * 32767), offset);
  buffer.writeInt16LE(Math.round(sR * 32767), offset + 2);
  offset += 4;
}

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, buffer);

const peakDb = 20 * Math.log10(Math.min(1, maxPeak * normGain));
console.log(
  `Generated ${OUT_PATH} | ${DURATION_SEC.toFixed(1)}s (${TOTAL_FRAMES}f @ ${FPS}fps) | ` +
    `${SAMPLE_RATE}Hz 16-bit stereo | ${(buffer.length / (1024 * 1024)).toFixed(2)} MB | ` +
    `Peak: ${peakDb.toFixed(2)} dBFS`
);

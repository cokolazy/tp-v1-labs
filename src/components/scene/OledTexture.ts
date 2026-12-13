import * as THREE from 'three';
import {
  formatCountdown,
  formatTime,
  type DeckPhase,
  type FocusPhase,
  type OledMode,
  type RpmMode,
} from '../../store/useTurntableStore';

export interface OledDrawState {
  oledMode: OledMode;
  isPlaying: boolean;
  deckPhase: DeckPhase;
  rpm: RpmMode;
  trackTitle: string;
  elapsedSec: number;
  durationSec: number;
  volume: number;
  crackleOn: boolean;
  spectrumBins: number[];
  focusPhase: FocusPhase;
  focusSessionCount: number;
  focusRemainingSec: number;
  focusTotalSec: number;
  focusRunning: boolean;
  autoStopOnFocusEnd: boolean;
  pulseIntensity?: number;
  pulseLabel?: string;
}

/**
 * Offscreen 2D CanvasTexture controller for the physical 3D OLED screen on Module B.
 * Supports synchronized AUDIO (16-band FFT) and FOCUS (Pomodoro countdown) modes.
 */
export class OledDisplayController {
  public readonly canvas: HTMLCanvasElement;
  public readonly texture: THREE.CanvasTexture;
  private readonly ctx: CanvasRenderingContext2D;
  private lastDrawHash = '';

  constructor(width = 512, height = 360) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to create 2D context for OLED texture');
    }
    this.ctx = ctx;

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.anisotropy = 8;
  }

  public update(state: OledDrawState, force = false): void {
    const pulseStep = Math.round((state.pulseIntensity ?? 0) * 16);
    const modeHash =
      state.oledMode === 'FOCUS'
        ? `FOCUS|${state.focusPhase}|${state.focusSessionCount}|${Math.ceil(
            state.focusRemainingSec
          )}|${state.focusTotalSec}|${state.focusRunning}|${state.autoStopOnFocusEnd}|${
            state.trackTitle
          }|${state.rpm}`
        : `AUDIO|${state.isPlaying}|${state.deckPhase}|${state.rpm}|${state.trackTitle}|${Math.floor(
            state.elapsedSec
          )}|${Math.floor(state.durationSec)}|${Math.round(state.volume * 100)}|${
            state.crackleOn
          }|${state.spectrumBins
            .slice(0, 16)
            .map((v) => Math.round(v * 20))
            .join(',')}`;

    const hash = `${modeHash}|${pulseStep}|${state.pulseLabel ?? ''}`;
    if (!force && hash === this.lastDrawHash) return;
    this.lastDrawHash = hash;

    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;

    // Deep matte obsidian OLED substrate
    ctx.fillStyle = '#08090B';
    ctx.fillRect(0, 0, w, h);

    // Subtle crisp hairline frame
    ctx.strokeStyle = '#25282C';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, w - 28, h - 28);

    if (state.oledMode === 'FOCUS') {
      this.drawFocusView(ctx, w, state);
    } else {
      this.drawAudioView(ctx, w, state);
    }

    // Subtle safety-orange telemetry pulse overlay (local queue ingest / EQ flat / Focus complete)
    const pulse = state.pulseIntensity ?? 0;
    if (pulse > 0.04) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, pulse);
      ctx.strokeStyle = '#FF4D1A';
      ctx.lineWidth = 4;
      ctx.strokeRect(14, 14, w - 28, h - 28);

      if (state.pulseLabel) {
        ctx.fillStyle = '#FF4D1A';
        ctx.fillRect(28, 22, w - 56, 30);
        ctx.fillStyle = '#121315';
        ctx.font = '700 17px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(state.pulseLabel, w / 2, 37);
      }
      ctx.restore();
    }

    this.texture.needsUpdate = true;
  }

  private drawAudioView(ctx: CanvasRenderingContext2D, w: number, state: OledDrawState): void {
    const isActivePhase = state.deckPhase === 'PLAYING' || state.deckPhase === 'CUEING';
    ctx.fillStyle = isActivePhase ? '#FF4D1A' : '#8A3A22';
    ctx.fillRect(28, 30, 12, 12);

    const statusText =
      state.deckPhase === 'PLAYING'
        ? 'DSP ACTIVE'
        : state.deckPhase === 'CUEING'
          ? 'CUEING ARM'
          : state.deckPhase === 'RETURNING'
            ? 'ARM RETURN'
            : 'STANDBY';

    ctx.fillStyle = '#FF4D1A';
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(statusText, 50, 27);

    // Right-aligned RPM readout
    ctx.fillStyle = '#F5F5F3';
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${state.rpm === 33 ? '33.3' : '45.0'} RPM`, w - 28, 26);

    // Divider line
    ctx.strokeStyle = '#24272B';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(28, 62);
    ctx.lineTo(w - 28, 62);
    ctx.stroke();

    // Real-time 16-band Safety Orange FFT spectrum
    const specX = 28;
    const specY = 78;
    const specW = w - 56;
    const specH = 136;

    ctx.fillStyle = '#111316';
    ctx.fillRect(specX, specY, specW, specH);
    ctx.strokeStyle = '#23262A';
    ctx.strokeRect(specX, specY, specW, specH);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    for (let g = 1; g <= 3; g++) {
      const gy = specY + (specH * g) / 4;
      ctx.beginPath();
      ctx.moveTo(specX + 1, gy);
      ctx.lineTo(specX + specW - 1, gy);
      ctx.stroke();
    }

    const bars = 16;
    const padX = 10;
    const gap = 6;
    const barW = (specW - padX * 2 - gap * (bars - 1)) / bars;

    for (let i = 0; i < bars; i++) {
      const val = Math.max(0.08, Math.min(1, state.spectrumBins[i] ?? 0.2));
      const bh = Math.round((specH - 16) * val);
      const bx = specX + padX + i * (barW + gap);
      const by = specY + specH - 8 - bh;

      ctx.fillStyle = '#FF4D1A';
      ctx.fillRect(bx, by, barW, bh);

      ctx.fillStyle = '#FFE0D4';
      ctx.fillRect(bx, Math.max(specY + 6, by - 4), barW, 2);
    }

    // Track Title
    ctx.fillStyle = '#F5F5F3';
    ctx.font = '700 22px "Space Grotesk", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const trimmedTitle =
      state.trackTitle.length > 26 ? `${state.trackTitle.slice(0, 25)}…` : state.trackTitle;
    ctx.fillText(trimmedTitle, 28, 232);

    // Bottom timer + gain + crackle telemetry
    const elapsedStr = formatTime(state.elapsedSec);
    const totalStr = state.durationSec > 0 ? formatTime(state.durationSec) : '--:--';
    ctx.fillStyle = '#C7C9CC';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(`${elapsedStr} / ${totalStr}`, 28, 276);

    ctx.fillStyle = state.crackleOn ? '#FF4D1A' : '#666A70';
    ctx.font = '600 15px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(
      `GAIN ${Math.round(state.volume * 100)}% · CRK ${state.crackleOn ? 'ON' : 'OFF'}`,
      w - 28,
      279
    );

    // Progress hairline
    const progress =
      state.durationSec > 0 ? Math.min(1, Math.max(0, state.elapsedSec / state.durationSec)) : 0;
    ctx.fillStyle = '#202327';
    ctx.fillRect(28, 318, w - 56, 6);
    ctx.fillStyle = '#FF4D1A';
    ctx.fillRect(28, 318, Math.round((w - 56) * progress), 6);
  }

  private drawFocusView(ctx: CanvasRenderingContext2D, w: number, state: OledDrawState): void {
    const sessionStr = String(state.focusSessionCount).padStart(2, '0');
    const phaseLabel = `${state.focusPhase} // ${sessionStr}`;

    ctx.fillStyle = state.focusRunning ? '#FF4D1A' : '#8A3A22';
    ctx.fillRect(28, 30, 12, 12);

    ctx.fillStyle = '#FF4D1A';
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(phaseLabel, 50, 27);

    ctx.fillStyle = state.focusRunning ? '#F5F5F3' : '#8D9197';
    ctx.font = '700 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(state.focusRunning ? 'TIMER ACTIVE' : 'TIMER PAUSED', w - 28, 28);

    // Divider
    ctx.strokeStyle = '#24272B';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(28, 62);
    ctx.lineTo(w - 28, 62);
    ctx.stroke();

    // Center Pomodoro Countdown Frame
    const boxX = 28;
    const boxY = 78;
    const boxW = w - 56;
    const boxH = 158;
    ctx.fillStyle = '#111316';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = state.focusRunning ? '#FF4D1A' : '#23262A';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    // Oversized tabular countdown
    const countdownStr = formatCountdown(state.focusRemainingSec);
    ctx.fillStyle = '#F5F5F3';
    ctx.font = '700 84px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(countdownStr, w / 2, boxY + 72);

    ctx.fillStyle = state.autoStopOnFocusEnd ? '#FF4D1A' : '#666A70';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText(
      `DEEP WORK OLED · AUTO-STOP ${state.autoStopOnFocusEnd ? 'ON' : 'OFF'}`,
      w / 2,
      boxY + 134
    );

    // Compact deck companion status line
    const trimmedTitle =
      state.trackTitle.length > 22 ? `${state.trackTitle.slice(0, 21)}…` : state.trackTitle;
    ctx.fillStyle = '#C7C9CC';
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(trimmedTitle, 28, 260);

    ctx.fillStyle = '#8D9197';
    ctx.textAlign = 'right';
    ctx.fillText(`${state.rpm === 33 ? '33.3' : '45.0'} RPM`, w - 28, 260);

    // Countdown progress hairline
    const elapsedFocus = Math.max(0, state.focusTotalSec - state.focusRemainingSec);
    const progress =
      state.focusTotalSec > 0 ? Math.min(1, Math.max(0, elapsedFocus / state.focusTotalSec)) : 0;
    ctx.fillStyle = '#202327';
    ctx.fillRect(28, 304, w - 56, 8);
    ctx.fillStyle = '#FF4D1A';
    ctx.fillRect(28, 304, Math.round((w - 56) * progress), 8);
  }

  public forceRefresh(): void {
    this.lastDrawHash = '';
    this.texture.needsUpdate = true;
  }

  public dispose(): void {
    this.texture.dispose();
  }
}

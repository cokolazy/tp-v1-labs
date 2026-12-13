import { formatTime, useTurntableStore } from '../store/useTurntableStore';
import { foleyEngine } from '../audio/FoleyEngine';
import { audioEngine } from '../audio/AudioEngine';

type SnapshotProvider = () => string | null;

let registeredSnapshotProvider: SnapshotProvider | null = null;

/**
 * Registers a synchronous WebGL frame capture callback from inside `<Canvas />`.
 * Invokes `gl.render(scene, camera)` immediately before `toDataURL('image/png')`
 * so snapshots are never blank while keeping `preserveDrawingBuffer: false` at runtime.
 */
export function registerStageSnapshotCapture(provider: SnapshotProvider | null): void {
  registeredSnapshotProvider = provider;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawCrosshair(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 8, y);
  ctx.lineTo(x + 8, y);
  ctx.moveTo(x, y - 8);
  ctx.lineTo(x, y + 8);
  ctx.stroke();
  ctx.restore();
}

function formatDbShort(val: number): string {
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(1)}dB`;
}

function formatCardTimestamp(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}.${m}.${d} // ${hh}:${mm}`;
}

/**
 * Captures the live 3D TP-V1 WebGL stage, composites a 1080×1350 Swiss-industrial
 * Collector Pressing Card PNG, triggers browser download, and fires HUD confirmation toast.
 */
export async function exportPressingCard(): Promise<boolean> {
  audioEngine.unlock();
  foleyEngine.playKeycapClick('heavy');

  const state = useTurntableStore.getState();
  const activeTrack = state.tracks[state.activeTrackIdx] ?? state.tracks[0];
  const isDark = state.theme === 'dark';

  // Synchronous WebGL snapshot render
  const stageDataUrl = registeredSnapshotProvider ? registeredSnapshotProvider() : null;
  const [stageImg, coverImg] = await Promise.all([
    stageDataUrl ? loadImage(stageDataUrl) : Promise.resolve(null),
    activeTrack?.coverArtUrl ? loadImage(activeTrack.coverArtUrl) : Promise.resolve(null),
  ]);

  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  // Swiss-industrial palette aligned to active theme
  const bg = isDark ? '#131417' : '#F1F1EE';
  const cardBg = isDark ? '#1A1C20' : '#FFFFFF';
  const ink = isDark ? '#F5F5F3' : '#121315';
  const muted = isDark ? '#9A9EA6' : '#6A6E75';
  const border = isDark ? '#2B2E35' : '#D5D6D1';
  const obsidian = '#121315';
  const orange = '#FF4D1A';

  // Background fill + outer 1px Swiss frame
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const M = 48; // Outer margin
  const innerW = W - M * 2;

  ctx.strokeStyle = border;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(M, M, innerW, H - M * 2);

  // =========================================================================
  // 1. TOP TELEMETRY BAR (y = 48 .. 118)
  // =========================================================================
  const headerH = 68;
  ctx.fillStyle = obsidian;
  ctx.fillRect(M, M, innerW, headerH);

  // Orange live square + Title
  ctx.fillStyle = orange;
  ctx.fillRect(M + 22, M + 28, 12, 12);

  ctx.fillStyle = '#F5F5F3';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('TP-V1 // CUSTOM PRESSING', M + 46, M + headerH / 2);

  const now = new Date();
  const catalogId = `CAT // TP-V1-${String(state.activeTrackIdx + 1).padStart(2, '0')}${state.finish.slice(0, 2)}`;
  ctx.fillStyle = '#9A9EA6';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`${formatCardTimestamp(now)}   |   ${catalogId}`, M + innerW - 24, M + headerH / 2);

  // =========================================================================
  // 2. FRAMED 3D TURNTABLE SNAPSHOT (y = 144 .. 754)
  // =========================================================================
  const frameX = M + 24;
  const frameY = M + headerH + 28;
  const frameW = innerW - 48;
  const frameH = 608;

  ctx.fillStyle = isDark ? '#101215' : '#E7E7E3';
  ctx.fillRect(frameX, frameY, frameW, frameH);

  if (stageImg) {
    // Aspect-fill cover crop centered on the 3D turntable stage
    const srcAspect = stageImg.naturalWidth / Math.max(1, stageImg.naturalHeight);
    const dstAspect = frameW / frameH;
    let sx = 0;
    let sy = 0;
    let sw = stageImg.naturalWidth;
    let sh = stageImg.naturalHeight;
    if (srcAspect > dstAspect) {
      sw = stageImg.naturalHeight * dstAspect;
      sx = (stageImg.naturalWidth - sw) * 0.5;
    } else {
      sh = stageImg.naturalWidth / dstAspect;
      sy = (stageImg.naturalHeight - sh) * 0.5;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(frameX, frameY, frameW, frameH);
    ctx.clip();
    ctx.drawImage(stageImg, sx, sy, sw, sh, frameX, frameY, frameW, frameH);
    ctx.restore();
  } else {
    ctx.fillStyle = muted;
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('TP-V1 3D STAGE CAPTURE', frameX + frameW / 2, frameY + frameH / 2);
  }

  // Crisp 1px snapshot border + corner + crosshairs
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(frameX, frameY, frameW, frameH);
  drawCrosshair(ctx, frameX, frameY, orange);
  drawCrosshair(ctx, frameX + frameW, frameY, orange);
  drawCrosshair(ctx, frameX, frameY + frameH, orange);
  drawCrosshair(ctx, frameX + frameW, frameY + frameH, orange);

  const chassisLabel =
    state.chassisColor === 'SILVER'
      ? 'RAW SILVER'
      : state.chassisColor === 'OBSIDIAN'
        ? 'OBSIDIAN'
        : 'SAFETY ORANGE';
  const moduleLabel =
    state.activeModule === 'TP_P1_TUBE'
      ? 'TP-P1 TUBE PREAMP'
      : state.activeModule === 'TP_S1_MONITOR'
        ? 'TP-S1 MONITOR'
        : 'STANDALONE';

  // Subtle corner stage badge overlays inside frame
  ctx.fillStyle = 'rgba(18, 19, 21, 0.88)';
  ctx.fillRect(frameX + 18, frameY + frameH - 46, 468, 28);
  ctx.fillStyle = orange;
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `PRESSING: ${state.finish} // CHASSIS: ${chassisLabel} // ${state.rpm === 33 ? '33.3' : '45.0'} RPM`,
    frameX + 30,
    frameY + frameH - 32
  );

  // =========================================================================
  // 3. ACTIVE TRACK, ARTIST, PRESSING BADGE & EQ CURVE (y = 780 .. 980)
  // =========================================================================
  const metaY = frameY + frameH + 28;
  const metaH = 196;

  ctx.fillStyle = cardBg;
  ctx.fillRect(frameX, metaY, frameW, metaH);
  ctx.strokeStyle = border;
  ctx.strokeRect(frameX, metaY, frameW, metaH);

  let textLeft = frameX + 26;

  // Optional circular embedded ID3 cover art medallion
  if (coverImg) {
    const medR = 54;
    const medCx = frameX + 26 + medR;
    const medCy = metaY + metaH / 2;

    ctx.save();
    ctx.beginPath();
    ctx.arc(medCx, medCy, medR, 0, Math.PI * 2);
    ctx.clip();
    const asp = coverImg.naturalWidth / Math.max(1, coverImg.naturalHeight);
    const d = medR * 2;
    const dw = asp > 1 ? d * asp : d;
    const dh = asp > 1 ? d : d / asp;
    ctx.drawImage(coverImg, medCx - dw / 2, medCy - dh / 2, dw, dh);
    ctx.restore();

    ctx.strokeStyle = orange;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(medCx, medCy, medR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = obsidian;
    ctx.beginPath();
    ctx.arc(medCx, medCy, 10, 0, Math.PI * 2);
    ctx.fill();

    textLeft = medCx + medR + 28;
  }

  // Track source pill + Finish badge
  ctx.fillStyle = orange;
  ctx.fillRect(textLeft, metaY + 24, 128, 24);
  ctx.fillStyle = obsidian;
  ctx.font = '700 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${state.finish} VINYL`, textLeft + 64, metaY + 36);

  ctx.fillStyle = obsidian;
  ctx.fillRect(textLeft + 138, metaY + 24, 102, 24);
  ctx.fillStyle = '#F5F5F3';
  ctx.fillText(`${state.rpm === 33 ? '33.3' : '45.0'} RPM`, textLeft + 189, metaY + 36);

  // Oversized active track title
  ctx.fillStyle = ink;
  ctx.font = '700 38px "Space Grotesk", sans-serif';
  ctx.textAlign = 'left';
  const maxTitleChars = coverImg ? 20 : 25;
  const rawTitle = (activeTrack?.title ?? 'TP-V1 TEST PRESSING').toUpperCase();
  const displayTitle =
    rawTitle.length > maxTitleChars ? `${rawTitle.slice(0, maxTitleChars - 1)}…` : rawTitle;
  ctx.fillText(displayTitle, textLeft, metaY + 96);

  // Artist + BPM + Crackle metadata
  ctx.fillStyle = muted;
  ctx.font = '600 15px "JetBrains Mono", monospace';
  const artistStr = (activeTrack?.artist ?? 'TP-V1 LABS // CUSTOM PRESSING').toUpperCase();
  ctx.fillText(
    `${artistStr.slice(0, 32)}  ·  ${activeTrack?.bpm ?? 120} BPM`,
    textLeft,
    metaY + 138
  );

  ctx.fillStyle = orange;
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.fillText(
    `DOCK: ${moduleLabel}  //  CHASSIS: ${chassisLabel}`,
    textLeft,
    metaY + 166
  );

  // Right EQ Curve Readout Sub-Panel inside metadata card
  const eqBoxW = 248;
  const eqBoxX = frameX + frameW - eqBoxW;
  ctx.strokeStyle = border;
  ctx.beginPath();
  ctx.moveTo(eqBoxX, metaY);
  ctx.lineTo(eqBoxX, metaY + metaH);
  ctx.stroke();

  ctx.fillStyle = muted;
  ctx.font = '700 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('3-BAND RIAA EQ CURVE', eqBoxX + 20, metaY + 32);

  const eqRows: { label: string; val: number }[] = [
    { label: 'LOW', val: state.eq.low },
    { label: 'MID', val: state.eq.mid },
    { label: 'HI ', val: state.eq.high },
  ];

  eqRows.forEach((row, idx) => {
    const ry = metaY + 72 + idx * 42;
    ctx.fillStyle = muted;
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(row.label, eqBoxX + 20, ry);

    // Mini bipolar horizontal bar (-12 .. +12 dB)
    const barX = eqBoxX + 64;
    const barW = 92;
    const barH = 8;
    ctx.fillStyle = isDark ? '#272A30' : '#E2E3DE';
    ctx.fillRect(barX, ry - barH / 2, barW, barH);
    const center = barX + barW / 2;
    const fillW = (row.val / 12) * (barW / 2);
    ctx.fillStyle = row.val !== 0 ? orange : muted;
    ctx.fillRect(fillW >= 0 ? center : center + fillW, ry - barH / 2, Math.max(2, Math.abs(fillW)), barH);

    ctx.fillStyle = row.val !== 0 ? orange : ink;
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(formatDbShort(row.val), eqBoxX + eqBoxW - 18, ry);
  });

  // =========================================================================
  // 4. TRACKLIST PREVIEW RAIL (y = 1004 .. 1244)
  // =========================================================================
  const listY = metaY + metaH + 24;
  const listH = 224;

  ctx.fillStyle = cardBg;
  ctx.fillRect(frameX, listY, frameW, listH);
  ctx.strokeStyle = border;
  ctx.strokeRect(frameX, listY, frameW, listH);

  // Tracklist mini header
  ctx.fillStyle = isDark ? '#16181C' : '#ECECE8';
  ctx.fillRect(frameX, listY, frameW, 38);
  ctx.strokeStyle = border;
  ctx.beginPath();
  ctx.moveTo(frameX, listY + 38);
  ctx.lineTo(frameX + frameW, listY + 38);
  ctx.stroke();

  ctx.fillStyle = muted;
  ctx.font = '700 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('ARCHIVE // PRESSING TRACKLIST', frameX + 20, listY + 19);
  ctx.textAlign = 'right';
  ctx.fillText(`${state.tracks.length} CUTS LOADED`, frameX + frameW - 20, listY + 19);

  const previewTracks = state.tracks.slice(0, 4);
  previewTracks.forEach((tr, idx) => {
    const rowY = listY + 38 + idx * 46;
    const isCurrent = idx === state.activeTrackIdx;

    if (isCurrent) {
      ctx.fillStyle = obsidian;
      ctx.fillRect(frameX + 1, rowY + 1, frameW - 2, 44);
      ctx.fillStyle = orange;
      ctx.fillRect(frameX + 1, rowY + 1, 5, 44);
    } else if (idx > 0) {
      ctx.strokeStyle = border;
      ctx.beginPath();
      ctx.moveTo(frameX, rowY);
      ctx.lineTo(frameX + frameW, rowY);
      ctx.stroke();
    }

    const rowMidY = rowY + 23;
    ctx.fillStyle = isCurrent ? orange : muted;
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(String(idx + 1).padStart(2, '0'), frameX + 22, rowMidY);

    ctx.fillStyle = isCurrent ? '#F5F5F3' : ink;
    ctx.font = '700 16px "Space Grotesk", sans-serif';
    ctx.fillText(tr.title.toUpperCase().slice(0, 34), frameX + 68, rowMidY);

    ctx.fillStyle = isCurrent ? '#9A9EA6' : muted;
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    const dur = tr.durationSec > 0 ? formatTime(tr.durationSec) : '--:--';
    ctx.fillText(`${tr.bpm} BPM  ·  ${tr.rpm} RPM  ·  ${dur}`, frameX + frameW - 20, rowMidY);
  });

  // =========================================================================
  // 5. FOOTER TELEMETRY SPEC LINE
  // =========================================================================
  const footY = H - M - 24;
  ctx.fillStyle = muted;
  ctx.font = '600 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('ZURICH LAB-09  ·  CNC 6061-T6 BILLET  ·  32-BIT / 96K RIAA DSP', frameX, footY);
  ctx.fillStyle = orange;
  ctx.textAlign = 'right';
  ctx.fillText('TP-V1.LABS // REV 4.0', frameX + frameW, footY);

  // Trigger clean PNG download
  const pngUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = pngUrl;
  link.download = 'tp-v1-pressing-card.png';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  state.triggerExportToast('CARD EXPORTED // PNG');
  return true;
}

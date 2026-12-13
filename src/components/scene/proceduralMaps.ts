import * as THREE from 'three';
import type { DiscFinish } from '../../store/useTurntableStore';

export interface AluminumTextureSet {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

export interface VinylTextureSet {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  anisotropyMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Deterministic PRNG (Mulberry32) so procedural grain is consistent across reloads.
 */
function mulberry32(seed: number): () => number {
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
 * Generates bead-blasted / finely brushed 6061 anodized aluminum micro-grain PBR maps.
 */
export function createAluminumTextures(): AluminumTextureSet {
  const size = 512;
  const rand = mulberry32(6061);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  // Combine fine isotropic bead-blast grain with subtle directional CNC brushing
  for (let y = 0; y < size; y++) {
    const rowStreak = (rand() - 0.5) * 14;
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const microGrain = (rand() - 0.5) * 28;
      const streak = rowStreak * 0.55 + Math.sin(x * 0.04 + y * 0.35) * 3;

      const bumpVal = Math.max(0, Math.min(255, Math.round(128 + microGrain + streak)));
      bImg.data[idx] = bumpVal;
      bImg.data[idx + 1] = bumpVal;
      bImg.data[idx + 2] = bumpVal;
      bImg.data[idx + 3] = 255;

      // Roughness sits around 0.28..0.38 (canvas value 72..98)
      const roughVal = Math.max(58, Math.min(112, Math.round(82 + microGrain * 0.45 + streak * 0.35)));
      rImg.data[idx] = roughVal;
      rImg.data[idx + 1] = roughVal;
      rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;
    }
  }

  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);
  bumpMap.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);
  roughnessMap.anisotropy = 8;

  return {
    bumpMap,
    roughnessMap,
    dispose: () => {
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Generates high-resolution concentric radial micro-grooves + tangent-space anisotropy map
 * for MeshPhysicalMaterial so light creates realistic radial bowtie vinyl specular sheen.
 */
export function createVinylGrooveTextures(): VinylTextureSet {
  const size = 1024;
  const half = size / 2;
  const rand = mulberry32(3345);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const anisoCanvas = document.createElement('canvas');
  anisoCanvas.width = size;
  anisoCanvas.height = size;
  const aCtx = anisoCanvas.getContext('2d')!;

  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const aImg = aCtx.createImageData(size, size);

  // Precompute radial groove modulation profile (track bands & silent lead-in/out gaps)
  const maxR = Math.ceil(half * 1.42);
  const grooveHeight = new Float32Array(maxR);
  const grooveRough = new Float32Array(maxR);

  for (let r = 0; r < maxR; r++) {
    const nr = r / half; // 0..1
    const isLabel = nr < 0.34;
    const isLeadOut = nr >= 0.34 && nr < 0.4;
    const isLeadIn = nr > 0.96;
    const isTrackGap =
      (nr > 0.55 && nr < 0.568) ||
      (nr > 0.72 && nr < 0.736) ||
      (nr > 0.86 && nr < 0.874);

    if (isLabel) {
      grooveHeight[r] = 128;
      grooveRough[r] = 130;
    } else if (isLeadOut || isLeadIn || isTrackGap) {
      // Smooth mirror-like dead wax bands
      grooveHeight[r] = 128 + Math.sin(r * 0.45) * 10;
      grooveRough[r] = 44;
    } else {
      // Dense micro-grooves with realistic audio density variation
      const carrier = Math.sin(r * 1.95) * 58 + Math.sin(r * 3.9) * 20;
      const density = (rand() - 0.5) * 34;
      grooveHeight[r] = Math.max(0, Math.min(255, 128 + carrier + density));
      grooveRough[r] = Math.max(48, Math.min(138, 78 + Math.abs(carrier) * 0.45 + density * 0.4));
    }
  }

  for (let y = 0; y < size; y++) {
    const dy = y - half;
    for (let x = 0; x < size; x++) {
      const dx = x - half;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const rIdx = Math.min(maxR - 1, Math.round(dist));
      const idx = (y * size + x) * 4;

      // Subtle angular specular modulation mimicking groove cutting depth changes
      const angle = Math.atan2(dy, dx);
      const sheenMod = Math.sin(angle * 2) * 8 + Math.cos(angle * 6 + dist * 0.05) * 4;

      const bVal = Math.max(0, Math.min(255, Math.round(grooveHeight[rIdx] + sheenMod * 0.5)));
      bImg.data[idx] = bVal;
      bImg.data[idx + 1] = bVal;
      bImg.data[idx + 2] = bVal;
      bImg.data[idx + 3] = 255;

      const rVal = Math.max(38, Math.min(160, Math.round(grooveRough[rIdx] + sheenMod * 0.7)));
      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;

      // Three.js anisotropyMap encodes tangent direction (RG in [-1, 1]) and strength (B in [0, 1])
      // Concentric circular groove tangent is (-sin(theta), cos(theta))
      const invDist = dist > 0.001 ? 1 / dist : 0;
      const tx = -dy * invDist;
      const ty = dx * invDist;
      const nr = dist / half;
      const strength = nr > 0.34 && nr < 0.99 ? 235 : 40;

      aImg.data[idx] = Math.round((tx * 0.5 + 0.5) * 255);
      aImg.data[idx + 1] = Math.round((ty * 0.5 + 0.5) * 255);
      aImg.data[idx + 2] = strength;
      aImg.data[idx + 3] = 255;
    }
  }

  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  aCtx.putImageData(aImg, 0, 0);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 16;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 16;

  const anisotropyMap = new THREE.CanvasTexture(anisoCanvas);
  anisotropyMap.anisotropy = 16;

  return {
    bumpMap,
    roughnessMap,
    anisotropyMap,
    dispose: () => {
      bumpMap.dispose();
      roughnessMap.dispose();
      anisotropyMap.dispose();
    },
  };
}

/**
 * Generates Swiss-industrial center record label texture tailored to each disc finish.
 */
export function createCenterLabelTexture(finish: DiscFinish): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  const bg =
    finish === 'ORANGE' ? '#121315' : finish === 'CHARCOAL' ? '#ECECE9' : '#121315';
  const fg =
    finish === 'CHARCOAL' ? '#121315' : '#ECECE9';
  const accent = '#FF4D1A';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Outer perimeter ring
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(c, c, size * 0.455, 0, Math.PI * 2);
  ctx.stroke();

  // Inner technical hairlines
  ctx.strokeStyle = finish === 'CHARCOAL' ? 'rgba(18,19,21,0.28)' : 'rgba(236,236,233,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(c, c, size * 0.36, 0, Math.PI * 2);
  ctx.stroke();

  // Crosshair registration ticks
  ctx.beginPath();
  ctx.moveTo(c - 175, c);
  ctx.lineTo(c - 78, c);
  ctx.moveTo(c + 78, c);
  ctx.lineTo(c + 175, c);
  ctx.stroke();

  // Bold orange sector block on top
  ctx.fillStyle = accent;
  ctx.fillRect(c - 72, 68, 144, 24);
  ctx.fillStyle = '#121315';
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SIDE A // 01', c, 80);

  // Main label text
  ctx.fillStyle = fg;
  ctx.font = '700 34px "Space Grotesk", sans-serif';
  ctx.fillText('TP-V1', c, 148);

  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText('LABS // TEST PRESSING', c, 344);

  ctx.fillStyle = accent;
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.fillText(`33 / 45 RPM · ${finish}`, c, 376);

  ctx.fillStyle = finish === 'CHARCOAL' ? 'rgba(18,19,21,0.55)' : 'rgba(236,236,233,0.55)';
  ctx.font = '500 11px "JetBrains Mono", monospace';
  ctx.fillText('ZURICH · 47.3769 N 8.5417 E', c, 408);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Crisp silkscreen decal texture for Module A (left main turntable aluminum deck).
 */
export function createDeckSilkscreenTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const ink = '#1B1D20';
  const muted = 'rgba(27, 29, 32, 0.52)';
  const orange = '#FF4D1A';

  // Top-left model engraving
  ctx.fillStyle = ink;
  ctx.font = '700 28px "Space Grotesk", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('TP-V1', 52, 46);

  ctx.fillStyle = muted;
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText('MODULAR DIRECT DRIVE // LAB-09', 52, 82);

  // Orange micro index square
  ctx.fillStyle = orange;
  ctx.fillRect(52, 108, 28, 5);

  // Subtle corner "+" crosshairs
  const drawCrosshair = (x: number, y: number) => {
    ctx.strokeStyle = muted;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 8, y);
    ctx.lineTo(x + 8, y);
    ctx.moveTo(x, y - 8);
    ctx.lineTo(x, y + 8);
    ctx.stroke();
  };
  drawCrosshair(40, 984);
  drawCrosshair(984, 984);
  drawCrosshair(984, 40);

  // Bottom-left power/cue button silkscreen ring label
  ctx.fillStyle = ink;
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('CUE / PWR', 102, 948);

  // Tonearm calibration arc markings near top-right corner
  ctx.fillStyle = muted;
  ctx.font = '500 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('TRACKING 1.8G', 964, 52);
  ctx.fillText('ANTI-SKATE', 964, 72);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

/**
 * Crisp silkscreen decal texture for Module B (right modular control deck).
 * Maps UV (0..1, 0..1) directly across Module B top surface (width 1.255, depth 3.20).
 */
export function createControlSilkscreenTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 1300;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const ink = '#1A1C1F';
  const muted = 'rgba(26, 28, 31, 0.56)';
  const orange = '#FF4D1A';

  // Helper to convert module-local (dx in [-0.6275..+0.6275], dz in [-1.6..+1.6]) to canvas px
  const toX = (dx: number) => ((dx + 0.6275) / 1.255) * w;
  const toY = (dz: number) => ((dz + 1.6) / 3.2) * h;

  // Header above OLED
  ctx.fillStyle = muted;
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('02 // DSP TELEMETRY', toX(-0.5), toY(-1.42));

  ctx.fillStyle = orange;
  ctx.textAlign = 'right';
  ctx.fillText('OLED', toX(0.49), toY(-1.42));

  // Hairline rule below OLED
  ctx.strokeStyle = 'rgba(26, 28, 31, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(toX(-0.52), toY(-0.42));
  ctx.lineTo(toX(0.52), toY(-0.42));
  ctx.stroke();

  // Function matrix silkscreen labels (RECORD, MODE, SCAN, FM)
  ctx.fillStyle = ink;
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('RECORD', toX(-0.37), toY(-0.33));
  ctx.fillText('MODE', toX(-0.12), toY(-0.33));
  ctx.fillText('SCAN', toX(0.13), toY(-0.33));
  ctx.fillText('FM', toX(0.38), toY(-0.33));

  // Subtle divider above transport/fader section
  ctx.strokeStyle = 'rgba(26, 28, 31, 0.22)';
  ctx.beginPath();
  ctx.moveTo(toX(-0.52), toY(0.28));
  ctx.lineTo(toX(0.52), toY(0.28));
  ctx.stroke();

  // Toggle labels (33/45 RPM & CRACKLE)
  ctx.fillStyle = ink;
  ctx.font = '700 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('33 / 45', toX(-0.34), toY(0.41));
  ctx.fillText('CRACKLE', toX(0.02), toY(0.41));

  ctx.fillStyle = muted;
  ctx.font = '600 10px "JetBrains Mono", monospace';
  ctx.fillText('45', toX(-0.34), toY(0.52));
  ctx.fillText('33', toX(-0.34), toY(0.84));
  ctx.fillText('ON', toX(0.02), toY(0.52));
  ctx.fillText('OFF', toX(0.02), toY(0.84));

  // Transport keycap labels
  ctx.fillStyle = ink;
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.fillText('PLAY', toX(-0.34), toY(1.37));
  ctx.fillText('STOP', toX(0.02), toY(1.37));

  // Linear Fader section label & millimeter dB tick marks
  ctx.fillStyle = ink;
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('GAIN', toX(0.35), toY(0.41));

  const faderTopZ = 0.54;
  const faderBottomZ = 1.32;
  const ticks = 11;
  for (let i = 0; i <= ticks; i++) {
    const t = i / ticks;
    const z = faderTopZ + t * (faderBottomZ - faderTopZ);
    const y = toY(z);
    const isMajor = i === 0 || i === 5 || i === ticks;

    ctx.strokeStyle = isMajor ? orange : 'rgba(26, 28, 31, 0.45)';
    ctx.lineWidth = isMajor ? 2.5 : 1.5;

    // Left tick
    ctx.beginPath();
    ctx.moveTo(toX(0.21), y);
    ctx.lineTo(toX(isMajor ? 0.27 : 0.25), y);
    ctx.stroke();

    // Right tick
    ctx.beginPath();
    ctx.moveTo(toX(isMajor ? 0.43 : 0.45), y);
    ctx.lineTo(toX(0.49), y);
    ctx.stroke();
  }

  ctx.fillStyle = muted;
  ctx.font = '600 10px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('0 dB', toX(0.35), toY(1.42));

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

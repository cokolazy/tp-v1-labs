import * as THREE from 'three';

export type DiscFinish3D = 'SILVER' | 'ORANGE' | 'CHARCOAL';
export type OledMode3D = 'AUDIO' | 'FOCUS';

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
 * Generates bead-blasted 6061 anodized aluminum micro-grain PBR maps (deterministic).
 */
export function createAluminumTextures(): AluminumTextureSet {
  const size = 256;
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

  for (let y = 0; y < size; y++) {
    const rowStreak = (rand() - 0.5) * 14;
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const microGrain = (rand() - 0.5) * 28;
      const streak = rowStreak * 0.55 + Math.sin(x * 0.08 + y * 0.4) * 3;

      const bVal = Math.max(0, Math.min(255, Math.round(128 + microGrain + streak)));
      bImg.data[idx] = bVal;
      bImg.data[idx + 1] = bVal;
      bImg.data[idx + 2] = bVal;
      bImg.data[idx + 3] = 255;

      const rVal = Math.max(58, Math.min(112, Math.round(82 + microGrain * 0.45 + streak * 0.35)));
      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;
    }
  }

  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);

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
 * Generates concentric radial micro-grooves + tangent anisotropy map for vinyl disc sheen.
 */
export function createVinylGrooveTextures(): VinylTextureSet {
  const size = 512;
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

  const maxR = Math.ceil(half * 1.42);
  const grooveHeight = new Float32Array(maxR);
  const grooveRough = new Float32Array(maxR);

  for (let r = 0; r < maxR; r++) {
    const nr = r / half;
    const isLabel = nr < 0.34;
    const isDeadWax =
      (nr >= 0.34 && nr < 0.4) ||
      nr > 0.96 ||
      (nr > 0.55 && nr < 0.57) ||
      (nr > 0.72 && nr < 0.74) ||
      (nr > 0.86 && nr < 0.88);

    if (isLabel) {
      grooveHeight[r] = 128;
      grooveRough[r] = 130;
    } else if (isDeadWax) {
      grooveHeight[r] = 128 + Math.sin(r * 0.6) * 10;
      grooveRough[r] = 44;
    } else {
      const carrier = Math.sin(r * 2.8) * 56 + Math.sin(r * 5.6) * 18;
      const density = (rand() - 0.5) * 32;
      grooveHeight[r] = Math.max(0, Math.min(255, 128 + carrier + density));
      grooveRough[r] = Math.max(48, Math.min(138, 76 + Math.abs(carrier) * 0.45 + density * 0.4));
    }
  }

  for (let y = 0; y < size; y++) {
    const dy = y - half;
    for (let x = 0; x < size; x++) {
      const dx = x - half;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const rIdx = Math.min(maxR - 1, Math.round(dist));
      const idx = (y * size + x) * 4;
      const angle = Math.atan2(dy, dx);
      const sheen = Math.sin(angle * 2) * 8;

      const bVal = Math.max(0, Math.min(255, Math.round(grooveHeight[rIdx] + sheen * 0.5)));
      bImg.data[idx] = bVal;
      bImg.data[idx + 1] = bVal;
      bImg.data[idx + 2] = bVal;
      bImg.data[idx + 3] = 255;

      const rVal = Math.max(38, Math.min(160, Math.round(grooveRough[rIdx] + sheen * 0.7)));
      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;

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
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  const anisotropyMap = new THREE.CanvasTexture(anisoCanvas);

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

export function createCenterLabelTexture(finish: DiscFinish3D): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  const bg = finish === 'CHARCOAL' ? '#ECECE9' : '#121315';
  const fg = finish === 'CHARCOAL' ? '#121315' : '#ECECE9';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#FF4D1A';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(c, c, size * 0.455, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#FF4D1A';
  ctx.fillRect(c - 36, 34, 72, 12);
  ctx.fillStyle = '#121315';
  ctx.font = '700 8px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SIDE A // 01', c, 40);

  ctx.fillStyle = fg;
  ctx.font = '700 18px sans-serif';
  ctx.fillText('TP-V1', c, 74);

  ctx.fillStyle = '#FF4D1A';
  ctx.font = '700 8px monospace';
  ctx.fillText(`33 / 45 RPM · ${finish}`, c, 186);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createDeckSilkscreenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  ctx.fillStyle = '#1B1D20';
  ctx.font = '700 16px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('TP-V1', 26, 22);

  ctx.fillStyle = 'rgba(27,29,32,0.55)';
  ctx.font = '600 8px monospace';
  ctx.fillText('MODULAR DIRECT DRIVE // LAB-09', 26, 42);

  ctx.fillStyle = '#FF4D1A';
  ctx.fillRect(26, 56, 16, 3);

  ctx.fillStyle = '#1B1D20';
  ctx.font = '600 8px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('CUE / PWR', 52, 474);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createControlSilkscreenTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 650;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const toX = (dx: number) => ((dx + 0.6275) / 1.255) * w;
  const toY = (dz: number) => ((dz + 1.6) / 3.2) * h;

  ctx.fillStyle = 'rgba(26,28,31,0.58)';
  ctx.font = '700 7px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('02 // DSP', toX(-0.5), toY(-1.42));

  ctx.fillStyle = '#FF4D1A';
  ctx.textAlign = 'right';
  ctx.fillText('OLED', toX(0.49), toY(-1.42));

  ctx.fillStyle = '#1A1C1F';
  ctx.font = '700 7px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('REC', toX(-0.37), toY(-0.33));
  ctx.fillText('MODE', toX(-0.12), toY(-0.33));
  ctx.fillText('SCAN', toX(0.13), toY(-0.33));
  ctx.fillText('FM', toX(0.38), toY(-0.33));
  ctx.fillText('33/45', toX(-0.34), toY(0.41));
  ctx.fillText('CRK', toX(0.02), toY(0.41));
  ctx.fillText('PLAY', toX(-0.34), toY(1.37));
  ctx.fillText('STOP', toX(0.02), toY(1.37));
  ctx.fillText('GAIN', toX(0.35), toY(0.41));

  // Millimeter fader tick marks
  for (let i = 0; i <= 10; i++) {
    const z = 0.54 + (i / 10) * 0.78;
    const y = toY(z);
    const major = i === 0 || i === 5 || i === 10;
    ctx.strokeStyle = major ? '#FF4D1A' : 'rgba(26,28,31,0.45)';
    ctx.lineWidth = major ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(toX(0.21), y);
    ctx.lineTo(toX(0.26), y);
    ctx.moveTo(toX(0.44), y);
    ctx.lineTo(toX(0.49), y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Deterministically draws the 3D OLED CanvasTexture from Remotion frame + mode props.
 */
export function drawOledFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  params: {
    frame: number;
    oledMode: OledMode3D;
    rpm: 33 | 45;
    volume: number;
    crackleOn: boolean;
    focusCountdown: string;
    isPlaying: boolean;
  }
): void {
  ctx.fillStyle = '#08090B';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#25282C';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  ctx.fillStyle = '#FF4D1A';
  ctx.fillRect(20, 22, 10, 10);

  ctx.font = '700 14px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(
    params.oledMode === 'FOCUS'
      ? 'FOCUS // 01'
      : params.isPlaying
        ? 'DSP ACTIVE'
        : 'STANDBY',
    36,
    20
  );

  ctx.fillStyle = '#F5F5F3';
  ctx.textAlign = 'right';
  ctx.fillText(`${params.rpm === 33 ? '33.3' : '45.0'} RPM`, w - 20, 20);

  if (params.oledMode === 'FOCUS') {
    ctx.fillStyle = '#111316';
    ctx.fillRect(20, 50, w - 40, 118);
    ctx.strokeStyle = '#FF4D1A';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(20, 50, w - 40, 118);

    ctx.fillStyle = '#F5F5F3';
    ctx.font = '700 58px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(params.focusCountdown, w / 2, 104);

    ctx.fillStyle = '#FF4D1A';
    ctx.font = '600 11px monospace';
    ctx.fillText('POMODORO OLED · AUTO-STOP ON', w / 2, 148);
  } else {
    const specX = 20;
    const specY = 48;
    const specW = w - 40;
    const specH = 104;
    ctx.fillStyle = '#111316';
    ctx.fillRect(specX, specY, specW, specH);
    ctx.strokeStyle = '#23262A';
    ctx.strokeRect(specX, specY, specW, specH);

    const bars = 16;
    const gap = 4;
    const barW = (specW - 16 - gap * (bars - 1)) / bars;
    for (let i = 0; i < bars; i++) {
      const level = params.isPlaying
        ? 0.2 +
          0.42 * Math.abs(Math.sin(params.frame * 0.16 + i * 0.6)) +
          0.32 * Math.abs(Math.cos(params.frame * 0.11 - i * 0.4))
        : 0.16 + (i % 4) * 0.08;
      const bh = Math.round((specH - 14) * Math.min(1, level));
      const bx = specX + 8 + i * (barW + gap);
      const by = specY + specH - 7 - bh;
      ctx.fillStyle = '#FF4D1A';
      ctx.fillRect(bx, by, barW, bh);
      ctx.fillStyle = '#FFE0D4';
      ctx.fillRect(bx, Math.max(specY + 4, by - 3), barW, 2);
    }

    ctx.fillStyle = '#F5F5F3';
    ctx.font = '700 16px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('Analog Horizon', 20, 166);

    ctx.fillStyle = '#C7C9CC';
    ctx.font = '600 12px monospace';
    const secs = Math.floor(params.frame / 30);
    ctx.fillText(`00:${String(secs).padStart(2, '0')} / 04:12`, 20, 192);

    ctx.fillStyle = params.crackleOn ? '#FF4D1A' : '#666A70';
    ctx.textAlign = 'right';
    ctx.fillText(`GAIN ${Math.round(params.volume * 100)}%`, w - 20, 192);
  }

  // Bottom progress bar
  ctx.fillStyle = '#202327';
  ctx.fillRect(20, h - 26, w - 40, 6);
  ctx.fillStyle = '#FF4D1A';
  const prog = ((params.frame % 300) / 300) * (w - 40);
  ctx.fillRect(20, h - 26, Math.round(prog), 6);
}

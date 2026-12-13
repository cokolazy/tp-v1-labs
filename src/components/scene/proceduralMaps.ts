import * as THREE from 'three';
import type { ChassisColor, DiscFinish } from '../../store/useTurntableStore';

export interface ChassisPbrPreset {
  chassisColor: string;
  chassisMetalness: number;
  chassisRoughness: number;
  chassisEnvMapIntensity: number;
  bumpScale: number;
  trimColor: string;
  trimMetalness: number;
  trimRoughness: number;
  trimEnvMapIntensity: number;
}

/**
 * Single source of truth for 6061-T6 anodized billet chassis & accent trim PBR parity
 * shared identically across GlbTurntableAdapter, TP_V1_Model, and ModularAccessories.
 */
export const CHASSIS_PBR_PRESETS: Record<ChassisColor, ChassisPbrPreset> = {
  SILVER: {
    chassisColor: '#E5E6E4',
    chassisMetalness: 0.36,
    chassisRoughness: 0.96,
    chassisEnvMapIntensity: 0.92,
    bumpScale: 0.0022,
    trimColor: '#FF4D1A',
    trimMetalness: 0.14,
    trimRoughness: 0.36,
    trimEnvMapIntensity: 0.88,
  },
  OBSIDIAN: {
    chassisColor: '#1A1C20',
    chassisMetalness: 0.48,
    chassisRoughness: 1.0,
    chassisEnvMapIntensity: 0.92,
    bumpScale: 0.0022,
    trimColor: '#FF4D1A',
    trimMetalness: 0.14,
    trimRoughness: 0.36,
    trimEnvMapIntensity: 0.88,
  },
  ORANGE: {
    chassisColor: '#FF4D1A',
    chassisMetalness: 0.18,
    chassisRoughness: 0.96,
    chassisEnvMapIntensity: 0.9,
    bumpScale: 0.0022,
    trimColor: '#121315',
    trimMetalness: 0.22,
    trimRoughness: 0.48,
    trimEnvMapIntensity: 0.85,
  },
};

/**
 * Generates uniform world-density triplanar box UVs on a BufferGeometry so procedural
 * bead-blasted aluminum bump/roughness grain matches 1:1 across GLB and R3F meshes.
 */
export function applyUniformBoxUVs(geometry: THREE.BufferGeometry, scale = 0.35): void {
  const pos = geometry.attributes.position;
  if (!pos) return;
  if (!geometry.attributes.normal) {
    geometry.computeVertexNormals();
  }
  const norm = geometry.attributes.normal;
  const count = pos.count;
  const uvs = new Float32Array(count * 2);

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));

    let u: number;
    let v: number;
    if (ny >= nx && ny >= nz) {
      u = x * scale;
      v = z * scale;
    } else if (nx >= ny && nx >= nz) {
      u = z * scale;
      v = y * scale;
    } else {
      u = x * scale;
      v = y * scale;
    }
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }

  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

export function applyChassisPbrMaterial(
  mat: THREE.Material,
  colorway: ChassisColor,
  aluTextures: AluminumTextureSet
): void {
  const preset = CHASSIS_PBR_PRESETS[colorway];
  if (mat instanceof THREE.MeshStandardMaterial) {
    mat.color.set(preset.chassisColor);
    mat.metalness = preset.chassisMetalness;
    mat.roughness = preset.chassisRoughness;
    mat.envMapIntensity = preset.chassisEnvMapIntensity;
    mat.roughnessMap = aluTextures.roughnessMap;
    mat.bumpMap = aluTextures.bumpMap;
    mat.bumpScale = preset.bumpScale;
    if (mat instanceof THREE.MeshPhysicalMaterial) {
      mat.clearcoat = 0;
      mat.clearcoatRoughness = 1;
    }
    mat.needsUpdate = true;
  }
}

export function applyTrimPbrMaterial(mat: THREE.Material, colorway: ChassisColor): void {
  const preset = CHASSIS_PBR_PRESETS[colorway];
  if (mat instanceof THREE.MeshStandardMaterial) {
    mat.color.set(preset.trimColor);
    mat.metalness = preset.trimMetalness;
    mat.roughness = preset.trimRoughness;
    mat.envMapIntensity = preset.trimEnvMapIntensity;
    mat.roughnessMap = null;
    mat.bumpMap = null;
    if (mat instanceof THREE.MeshPhysicalMaterial) {
      mat.clearcoat = 0;
      mat.clearcoatRoughness = 1;
    }
    mat.needsUpdate = true;
  }
}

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

export interface RadialBrushedTextureSet {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  anisotropyMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates bead-blasted 6061-T6 anodized aluminum micro-grain PBR maps with
 * calibrated 0.34–0.44 micro-roughness variation so billets never read as uniform plastic.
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

  // Tileable low-frequency anodized clouding grid (16x16) for subtle tonal patina variation
  const cellN = 16;
  const coarse = new Float32Array(cellN * cellN);
  for (let i = 0; i < coarse.length; i++) {
    coarse[i] = (rand() - 0.5) * 14;
  }
  const sampleCoarse = (x: number, y: number) => {
    const fx = (x / size) * cellN;
    const fy = (y / size) * cellN;
    const x0 = Math.floor(fx) % cellN;
    const y0 = Math.floor(fy) % cellN;
    const x1 = (x0 + 1) % cellN;
    const y1 = (y0 + 1) % cellN;
    const tx = fx - Math.floor(fx);
    const ty = fy - Math.floor(fy);
    const a = coarse[y0 * cellN + x0] * (1 - tx) + coarse[y0 * cellN + x1] * tx;
    const b = coarse[y1 * cellN + x0] * (1 - tx) + coarse[y1 * cellN + x1] * tx;
    return a * (1 - ty) + b * ty;
  };

  // Combine fine isotropic glass-bead grit, subtle anodized patina, and directional CNC pass
  for (let y = 0; y < size; y++) {
    const rowStreak = (rand() - 0.5) * 10;
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const microGrain = (rand() - 0.5) * 30;
      const patina = sampleCoarse(x, y);
      const streak = rowStreak * 0.45 + Math.sin(x * 0.04 + y * 0.35) * 2.5;

      const bumpVal = Math.max(0, Math.min(255, Math.round(128 + microGrain + streak)));
      bImg.data[idx] = bumpVal;
      bImg.data[idx + 1] = bumpVal;
      bImg.data[idx + 2] = bumpVal;
      bImg.data[idx + 3] = 255;

      // Effective micro-roughness variation calibrated strictly inside 0.34..0.44 (canvas 87..113)
      const roughVal = Math.max(
        87,
        Math.min(113, Math.round(99 + microGrain * 0.34 + patina * 0.72 + streak * 0.25))
      );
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
 * Generates radial lathe-turned brushed metal bump, roughness, and tangent-space
 * circular anisotropy maps for machined aluminum/steel components (`sub_platter`,
 * `spindle_pin`, `record_clamp`, `p1_gain_dial`) so circular specular highlights spin authentically.
 */
export function createRadialBrushedMetalTextures(flipY = false): RadialBrushedTextureSet {
  const size = 512;
  const half = size / 2;
  const rand = mulberry32(7075);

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

  const maxR = Math.ceil(half * 1.45);
  const ringBump = new Float32Array(maxR);
  const ringRough = new Float32Array(maxR);

  for (let r = 0; r < maxR; r++) {
    const fineTurn = Math.sin(r * 2.6) * 24 + Math.sin(r * 5.9) * 10 + (rand() - 0.5) * 28;
    ringBump[r] = Math.max(0, Math.min(255, 128 + fineTurn));
    // Machined brushed aluminum/steel roughness sits cleanly around 0.20..0.34 (52..88)
    ringRough[r] = Math.max(50, Math.min(92, 68 + fineTurn * 0.42));
  }

  for (let y = 0; y < size; y++) {
    const dy = y - half;
    for (let x = 0; x < size; x++) {
      const dx = x - half;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const rIdx = Math.min(maxR - 1, Math.round(dist));
      const idx = (y * size + x) * 4;

      const micro = (rand() - 0.5) * 10;
      const bVal = Math.max(0, Math.min(255, Math.round(ringBump[rIdx] + micro)));
      bImg.data[idx] = bVal;
      bImg.data[idx + 1] = bVal;
      bImg.data[idx + 2] = bVal;
      bImg.data[idx + 3] = 255;

      const rVal = Math.max(46, Math.min(96, Math.round(ringRough[rIdx] + micro * 0.5)));
      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;

      // Circular tangent direction (-dy/r, dx/r) with smooth center taper to avoid pinch artifact
      const invDist = dist > 0.001 ? 1 / dist : 0;
      const tx = -dy * invDist;
      const ty = dx * invDist;
      const strength = Math.round(Math.min(1, dist / 14) * 238);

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
  bumpMap.flipY = flipY;
  bumpMap.anisotropy = 16;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.flipY = flipY;
  roughnessMap.anisotropy = 16;

  const anisotropyMap = new THREE.CanvasTexture(anisoCanvas);
  anisotropyMap.flipY = flipY;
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

export interface CenterLabelOptions {
  title?: string;
  artist?: string;
  bpm?: number;
  rpm?: number;
  source?: 'archive' | 'local';
  coverImage?: HTMLImageElement | null;
  catalogId?: string;
}

/**
 * Helper to draw curved monospace text along a circular arc around (cx, cy).
 */
function drawArcText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  centerAngle: number,
  maxSpanRad: number,
  bottomArc = false
): void {
  const chars = Array.from(text);
  if (chars.length === 0) return;
  const charStep = Math.min(0.068, maxSpanRad / Math.max(1, chars.length));
  const totalSpan = charStep * (chars.length - 1);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < chars.length; i++) {
    const angle = bottomArc
      ? centerAngle + totalSpan * 0.5 - i * charStep
      : centerAngle - totalSpan * 0.5 + i * charStep;
    ctx.save();
    ctx.translate(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
    ctx.rotate(angle + (bottomArc ? -Math.PI * 0.5 : Math.PI * 0.5));
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Generates procedural off-white / obsidian collector vinyl with centrifugal #FF4D1A safety-orange splatter.
 */
export function createSplatterVinylTexture(): THREE.CanvasTexture {
  const size = 1024;
  const c = size / 2;
  const rand = mulberry32(4041);

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base off-white architectural vinyl substrate with subtle radial marble gradient
  const baseGrad = ctx.createRadialGradient(c, c, size * 0.12, c, c, size * 0.5);
  baseGrad.addColorStop(0, '#EBEAE5');
  baseGrad.addColorStop(0.55, '#E4E3DD');
  baseGrad.addColorStop(0.88, '#D8D8D2');
  baseGrad.addColorStop(1, '#CECEC7');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Organic obsidian marbling sweeps
  for (let i = 0; i < 42; i++) {
    const angle = rand() * Math.PI * 2;
    const r0 = size * (0.14 + rand() * 0.14);
    const r1 = size * (0.28 + rand() * 0.22);
    const spread = 0.014 + rand() * 0.042;

    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(angle);
    ctx.fillStyle = `rgba(18, 19, 21, ${(0.55 + rand() * 0.4).toFixed(2)})`;
    ctx.beginPath();
    ctx.moveTo(r0, -spread * 38);
    ctx.quadraticCurveTo((r0 + r1) * 0.5, (rand() - 0.5) * 42, r1, -spread * 12);
    ctx.lineTo(r1, spread * 12);
    ctx.quadraticCurveTo((r0 + r1) * 0.5, (rand() - 0.5) * 32, r0, spread * 38);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Signature #FF4D1A centrifugal safety-orange splatter streaks
  for (let i = 0; i < 68; i++) {
    const angle = rand() * Math.PI * 2;
    const rStart = size * (0.13 + rand() * 0.18);
    const rEnd = size * (0.26 + rand() * 0.24);
    const width0 = 2.5 + rand() * 9.5;
    const width1 = 1.0 + rand() * 5.0;

    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(angle);
    ctx.fillStyle = rand() > 0.22 ? '#FF4D1A' : '#E33E0E';
    ctx.globalAlpha = 0.78 + rand() * 0.22;
    ctx.beginPath();
    ctx.moveTo(rStart, -width0 * 0.5);
    ctx.lineTo(rEnd, -width1 * 0.5);
    ctx.arc(rEnd, 0, width1 * 0.5, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.lineTo(rStart, width0 * 0.5);
    ctx.arc(rStart, 0, width0 * 0.5, Math.PI * 0.5, -Math.PI * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Fine high-velocity radial droplets (orange + obsidian)
  for (let i = 0; i < 240; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = size * (0.16 + rand() * 0.33);
    const x = c + Math.cos(angle) * dist;
    const y = c + Math.sin(angle) * dist;
    const rx = 1.5 + rand() * 5.5;
    const ry = 1.0 + rand() * 2.4;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = rand() > 0.35 ? '#FF4D1A' : '#121315';
    ctx.globalAlpha = 0.72 + rand() * 0.28;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

/**
 * Generates Swiss-industrial center record label texture tailored to each disc finish.
 * When embedded ID3 album art or local track metadata is present, renders a bespoke
 * circular pressing label with curved Swiss monospace telemetry ring & #FF4D1A stamp.
 */
export function createCenterLabelTexture(
  finish: DiscFinish,
  options?: CenterLabelOptions
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;
  const accent = '#FF4D1A';

  const hasCustomArt = Boolean(options?.coverImage);
  const isCustomLocal = options?.source === 'local' && Boolean(options?.title);

  if (hasCustomArt || isCustomLocal) {
    // Obsidian outer telemetry ring surrounding circular cover art / custom pressing core
    ctx.fillStyle = '#121315';
    ctx.fillRect(0, 0, size, size);

    // Outer #FF4D1A pressing rim ring
    ctx.strokeStyle = accent;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(c, c, size * 0.468, 0, Math.PI * 2);
    ctx.stroke();

    // Inner circular artwork medallion
    const artRadius = size * 0.345;
    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, artRadius, 0, Math.PI * 2);
    ctx.clip();

    if (options?.coverImage) {
      const img = options.coverImage;
      const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
      const diam = artRadius * 2;
      let drawW = diam;
      let drawH = diam;
      if (aspect > 1) {
        drawW = diam * aspect;
      } else {
        drawH = diam / aspect;
      }
      ctx.drawImage(img, c - drawW * 0.5, c - drawH * 0.5, drawW, drawH);
      // Subtle matte paper-label contrast veil for legibility around spindle
      const veil = ctx.createRadialGradient(c, c, artRadius * 0.15, c, c, artRadius);
      veil.addColorStop(0, 'rgba(18, 19, 21, 0.22)');
      veil.addColorStop(0.75, 'rgba(18, 19, 21, 0.04)');
      veil.addColorStop(1, 'rgba(18, 19, 21, 0.38)');
      ctx.fillStyle = veil;
      ctx.fillRect(c - artRadius, c - artRadius, diam, diam);
    } else {
      // Custom Swiss typographic pressing core for untagged local uploads
      ctx.fillStyle = '#EAE9E4';
      ctx.fillRect(c - artRadius, c - artRadius, artRadius * 2, artRadius * 2);

      ctx.strokeStyle = 'rgba(18,19,21,0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(c, c, artRadius * 0.78, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#121315';
      ctx.font = '700 22px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const shortTitle = (options?.title ?? 'LOCAL PRESSING').toUpperCase().slice(0, 18);
      ctx.fillText(shortTitle, c, c - 68);

      ctx.fillStyle = accent;
      ctx.font = '700 13px "JetBrains Mono", monospace';
      const artistLine = (options?.artist ?? 'CUSTOM DUBPLATE').toUpperCase().slice(0, 22);
      ctx.fillText(artistLine, c, c + 70);
    }
    ctx.restore();

    // Crisp hairline border separating artwork from outer curved Swiss ring
    ctx.strokeStyle = 'rgba(245, 245, 243, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(c, c, artRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Curved Swiss monospace track title + artist along top ring
    const topRingText = `${(options?.title ?? 'CUSTOM PRESSING').toUpperCase()}${
      options?.artist ? ` // ${options.artist.toUpperCase()}` : ''
    }`.slice(0, 38);
    ctx.fillStyle = '#F5F5F3';
    ctx.font = '700 14px "JetBrains Mono", monospace';
    drawArcText(ctx, topRingText, c, c, size * 0.408, -Math.PI * 0.5, Math.PI * 0.88, false);

    // Curved bottom telemetry ring (BPM · RPM · FINISH)
    const bottomRingText = `${options?.bpm ?? 120} BPM · ${options?.rpm ?? 33} RPM · ${finish} · TP-V1`;
    ctx.fillStyle = accent;
    ctx.font = '700 13px "JetBrains Mono", monospace';
    drawArcText(ctx, bottomRingText, c, c, size * 0.408, Math.PI * 0.5, Math.PI * 0.76, true);

    // #FF4D1A catalog stamp badge at right 3 o'clock registration
    ctx.fillStyle = accent;
    ctx.fillRect(c + artRadius + 6, c - 10, 44, 20);
    ctx.fillStyle = '#121315';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(options?.catalogId ?? 'DUB-1', c + artRadius + 28, c);

    // Center spindle knockout bezel ring
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(c, c, 24, 0, Math.PI * 2);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }

  // Built-in Archive Pressings: signature TP-V1 technical Swiss test-pressing label
  const isLightLabel = finish === 'CHARCOAL' || finish === 'CLEAR';
  const bg = isLightLabel ? '#ECECE9' : '#121315';
  const fg = isLightLabel ? '#121315' : '#ECECE9';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Outer perimeter ring
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(c, c, size * 0.455, 0, Math.PI * 2);
  ctx.stroke();

  // Inner technical hairlines
  ctx.strokeStyle = isLightLabel ? 'rgba(18,19,21,0.28)' : 'rgba(236,236,233,0.25)';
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

  const labelTitle = (options?.title ?? 'LABS // TEST PRESSING').toUpperCase().slice(0, 22);
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText(labelTitle, c, 344);

  ctx.fillStyle = accent;
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.fillText(`${options?.rpm ?? 33} RPM · ${finish}`, c, 376);

  ctx.fillStyle = isLightLabel ? 'rgba(18,19,21,0.55)' : 'rgba(236,236,233,0.55)';
  ctx.font = '500 11px "JetBrains Mono", monospace';
  ctx.fillText('ZURICH · 47.3769 N 8.5417 E', c, 408);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

interface SilkscreenPalette {
  ink: string;
  muted: string;
  rule: string;
  accent: string;
}

/**
 * Auto-inverts silkscreen ink contrast for each anodized chassis finish:
 * #141517 dark ink on SILVER / ORANGE, #E5E6E4 crisp light ink on OBSIDIAN.
 */
function getSilkscreenPalette(chassisColor: ChassisColor): SilkscreenPalette {
  if (chassisColor === 'OBSIDIAN') {
    return {
      ink: '#E5E6E4',
      muted: 'rgba(229, 230, 228, 0.62)',
      rule: 'rgba(229, 230, 228, 0.22)',
      accent: '#FF4D1A',
    };
  }
  if (chassisColor === 'ORANGE') {
    return {
      ink: '#141517',
      muted: 'rgba(20, 21, 23, 0.68)',
      rule: 'rgba(20, 21, 23, 0.28)',
      accent: '#141517',
    };
  }
  return {
    ink: '#141517',
    muted: 'rgba(20, 21, 23, 0.56)',
    rule: 'rgba(20, 21, 23, 0.22)',
    accent: '#FF4D1A',
  };
}

function drawCrosshairMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  lineWidth = 3
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(x - size, y);
  ctx.lineTo(x + size, y);
  ctx.moveTo(x, y - size);
  ctx.lineTo(x, y + size);
  ctx.stroke();
}

/**
 * High-resolution (2048px) Swiss-industrial silkscreen legend layer for Module A
 * (left turntable deck: width 3.22, depth 3.20, centered at [-0.69, 0]).
 */
export function createDeckSilkscreenTexture(chassisColor: ChassisColor = 'SILVER'): THREE.CanvasTexture {
  const w = 2048;
  const h = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const { ink, muted, rule, accent } = getSilkscreenPalette(chassisColor);

  // Convert deck world-X [-2.30..+0.92] and world-Z [-1.60..+1.60] to 2048px canvas coords
  const toX = (wx: number) => ((wx + 2.3) / 3.22) * w;
  const toY = (wz: number) => ((wz + 1.6) / 3.2) * h;

  // Top-left Swiss model block (cleanly below M3 corner bolt & outside platter well)
  ctx.fillStyle = ink;
  ctx.font = '700 54px "Space Grotesk", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('TP-V1', toX(-2.16), toY(-1.28));

  ctx.fillStyle = muted;
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText('ZURICH LAB-09', toX(-2.16), toY(-1.16));

  ctx.fillStyle = accent;
  ctx.fillRect(toX(-2.16), toY(-1.09), 72, 9);

  // Top-right tonearm calibration legend (clear of gimbal base & corner bolt)
  ctx.fillStyle = muted;
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TRACKING 1.8G · ANTI-SKATE', toX(0.35), toY(-1.44));

  // Bottom-left CUE / PWR label (cleanly offset beside front-left bolt & below CUE cap)
  ctx.fillStyle = ink;
  ctx.font = '700 24px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('CUE / PWR', toX(-2.02), toY(1.44));

  // Bottom-right direct-drive telemetry print (open flat aluminum area)
  ctx.fillStyle = ink;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('DIRECT DRIVE // 01', toX(0.8), toY(1.24));

  ctx.fillStyle = muted;
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText('QUARTZ 33.3 / 45.0 RPM', toX(0.8), toY(1.31));

  ctx.strokeStyle = rule;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(toX(0.32), toY(1.18));
  ctx.lineTo(toX(0.8), toY(1.18));
  ctx.stroke();

  // Architectural registration "+" crosshairs
  drawCrosshairMark(ctx, toX(-1.54), toY(1.44), 14, muted, 3);
  drawCrosshairMark(ctx, toX(0.18), toY(1.44), 14, muted, 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

/**
 * High-resolution (2048px tall) Swiss-industrial silkscreen legend layer for Module B
 * (right console deck: width 1.255, depth 3.20, centered at [1.6125, 0]).
 */
export function createControlSilkscreenTexture(
  chassisColor: ChassisColor = 'SILVER'
): THREE.CanvasTexture {
  const w = 804;
  const h = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const { ink, muted, rule, accent } = getSilkscreenPalette(chassisColor);

  // Convert console-local (dx in [-0.6275..+0.6275], dz in [-1.6..+1.6]) to canvas px
  const toX = (dx: number) => ((dx + 0.6275) / 1.255) * w;
  const toY = (dz: number) => ((dz + 1.6) / 3.2) * h;

  // Top deck header above OLED (cleanly seated between rear M3 bolts & LED dot)
  ctx.fillStyle = ink;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('TP-V1 // ZURICH LAB-09', toX(-0.42), toY(-1.44));

  ctx.fillStyle = accent;
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('OLED', toX(0.32), toY(-1.44));

  // Hairline rule separating OLED bay and function matrix
  ctx.strokeStyle = rule;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(toX(-0.52), toY(-0.41));
  ctx.lineTo(toX(0.52), toY(-0.41));
  ctx.stroke();

  // Function matrix silkscreen labels (REC, MODE, SCAN, FM) aligned over keycap columns
  ctx.fillStyle = ink;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('REC', toX(-0.37), toY(-0.31));
  ctx.fillText('MODE', toX(-0.12), toY(-0.31));
  ctx.fillText('SCAN', toX(0.13), toY(-0.31));
  ctx.fillText('FM', toX(0.38), toY(-0.31));

  // Divider above toggle / transport / fader control block
  ctx.strokeStyle = rule;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(toX(-0.52), toY(0.24));
  ctx.lineTo(toX(0.52), toY(0.24));
  ctx.stroke();

  // Toggle headers (33 / 45 RPM & CRACKLE)
  ctx.fillStyle = ink;
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('33 / 45 RPM', toX(-0.34), toY(0.35));
  ctx.fillText('CRACKLE', toX(0.02), toY(0.35));

  ctx.fillStyle = muted;
  ctx.font = '700 17px "JetBrains Mono", monospace';
  ctx.fillText('45', toX(-0.34), toY(0.47));
  ctx.fillText('33', toX(-0.34), toY(0.87));
  ctx.fillText('ON', toX(0.02), toY(0.47));
  ctx.fillText('OFF', toX(0.02), toY(0.87));

  // Transport keycap legends (PLAY & STOP)
  ctx.fillStyle = ink;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText('PLAY', toX(-0.34), toY(1.38));
  ctx.fillText('STOP', toX(0.02), toY(1.38));

  // Calibrated pitch/gain fader tick ruler (−8% · 0 · +8%) flanking fader slot at dx = +0.35
  ctx.fillStyle = ink;
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('GAIN', toX(0.35), toY(0.35));

  const faderTopZ = 0.54;
  const faderBottomZ = 1.32;
  const ticks = 16;
  for (let i = 0; i <= ticks; i++) {
    const t = i / ticks;
    const z = faderTopZ + t * (faderBottomZ - faderTopZ);
    const y = toY(z);
    const isMajor = i === 0 || i === 8 || i === ticks;
    const isMid = i % 4 === 0;

    ctx.strokeStyle = isMajor ? accent : muted;
    ctx.lineWidth = isMajor ? 4 : isMid ? 2.5 : 1.8;

    // Right calibrated millimeter ruler ticks (left side already carries 3D recessed bars)
    ctx.beginPath();
    ctx.moveTo(toX(0.45), y);
    ctx.lineTo(toX(isMajor ? 0.535 : isMid ? 0.51 : 0.49), y);
    ctx.stroke();
  }

  // Calibrated −8% · 0 · +8% scale readouts
  ctx.font = '700 16px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillStyle = accent;
  ctx.fillText('+8%', toX(0.56), toY(0.47));
  ctx.fillStyle = ink;
  ctx.fillText('0', toX(0.58), toY(0.93));
  ctx.fillStyle = muted;
  ctx.fillText('−8%', toX(0.56), toY(1.39));

  drawCrosshairMark(ctx, toX(-0.54), toY(0.87), 10, muted, 2.5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

/**
 * High-resolution (2048px tall) Swiss-industrial silkscreen legend layer for docked
 * TP-P1 Tube Preamp (width 1.255, depth 3.20), with radial gain tick scale around p1_gain_dial.
 */
export function createModuleP1SilkscreenTexture(
  chassisColor: ChassisColor = 'SILVER'
): THREE.CanvasTexture {
  const w = 804;
  const h = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const { ink, muted, rule, accent } = getSilkscreenPalette(chassisColor);

  const toX = (dx: number) => ((dx + 0.6275) / 1.255) * w;
  const toY = (dz: number) => ((dz + 1.6) / 3.2) * h;
  const pxPerUnit = w / 1.255;

  // Top header above vacuum tube bay
  ctx.fillStyle = ink;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TP-P1 // TUBE PREAMP', toX(0), toY(-1.44));

  ctx.fillStyle = muted;
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.fillText('12AX7 CLASS-A · HARMONIC STAGE', toX(0), toY(-1.31));

  // Divider between tube bay and rotary gain dial
  ctx.strokeStyle = rule;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(toX(-0.5), toY(0.18));
  ctx.lineTo(toX(0.5), toY(0.18));
  ctx.stroke();

  ctx.fillStyle = ink;
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText('GAIN', toX(0), toY(0.28));

  // Calibrated radial gain tick arc around p1_gain_dial center (0, +0.78)
  const cx = toX(0);
  const cy = toY(0.78);
  const tickCount = 24;
  const startDeg = 135; // bottom-left (min)
  const sweepDeg = 270; // sweeps clockwise through top (12 o'clock) to bottom-right (max)

  for (let i = 0; i <= tickCount; i++) {
    const deg = startDeg + (i / tickCount) * sweepDeg;
    const rad = (deg * Math.PI) / 180;
    const isMajor = i === 0 || i === 12 || i === tickCount;
    const isQuad = i % 6 === 0;
    const r0 = 0.425 * pxPerUnit;
    const r1 = (isMajor ? 0.48 : isQuad ? 0.462 : 0.448) * pxPerUnit;

    ctx.strokeStyle = isMajor ? accent : muted;
    ctx.lineWidth = isMajor ? 4 : isQuad ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * r0, cy + Math.sin(rad) * r0);
    ctx.lineTo(cx + Math.cos(rad) * r1, cy + Math.sin(rad) * r1);
    ctx.stroke();
  }

  // Scale endpoint labels (MIN / 0 dB / +12)
  ctx.font = '700 17px "JetBrains Mono", monospace';
  ctx.fillStyle = muted;
  ctx.textAlign = 'right';
  ctx.fillText('MIN', toX(-0.34), toY(1.2));
  ctx.fillStyle = accent;
  ctx.textAlign = 'left';
  ctx.fillText('+12', toX(0.34), toY(1.2));
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.fillText('0 dB', toX(0), toY(1.29));

  // Footer
  ctx.fillStyle = muted;
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText('MAG-DOCK // 24V BIAS', toX(0), toY(1.44));

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

/**
 * High-resolution (2048px tall) Swiss-industrial silkscreen legend layer for docked
 * TP-S1 Nearfield Monitor (width 1.255, depth 3.20), with radial level scale around micro-knob.
 */
export function createModuleS1SilkscreenTexture(
  chassisColor: ChassisColor = 'SILVER'
): THREE.CanvasTexture {
  const w = 804;
  const h = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const { ink, muted, rule, accent } = getSilkscreenPalette(chassisColor);

  const toX = (dx: number) => ((dx + 0.6275) / 1.255) * w;
  const toY = (dz: number) => ((dz + 1.6) / 3.2) * h;
  const pxPerUnit = w / 1.255;

  // Top header cleanly above rear acoustic grill
  ctx.fillStyle = ink;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TP-S1 // NEARFIELD', toX(0), toY(-1.44));

  // Micro-tweeter caption
  ctx.fillStyle = muted;
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText('HF DOME', toX(-0.14), toY(-0.39));

  // Radial level scale ticks around TP-S1 micro-knob at (+0.34, -0.62)
  const kx = toX(0.34);
  const ky = toY(-0.62);
  const kTicks = 12;
  for (let i = 0; i <= kTicks; i++) {
    const deg = 135 + (i / kTicks) * 270;
    const rad = (deg * Math.PI) / 180;
    const isMajor = i === 0 || i === 6 || i === kTicks;
    const r0 = 0.165 * pxPerUnit;
    const r1 = (isMajor ? 0.205 : 0.188) * pxPerUnit;

    ctx.strokeStyle = isMajor ? accent : muted;
    ctx.lineWidth = isMajor ? 3.5 : 2;
    ctx.beginPath();
    ctx.moveTo(kx + Math.cos(rad) * r0, ky + Math.sin(rad) * r0);
    ctx.lineTo(kx + Math.cos(rad) * r1, ky + Math.sin(rad) * r1);
    ctx.stroke();
  }

  ctx.fillStyle = ink;
  ctx.font = '700 17px "JetBrains Mono", monospace';
  ctx.fillText('LEVEL', toX(0.34), toY(-0.38));

  // Divider above woofer acoustic bay
  ctx.strokeStyle = rule;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(toX(-0.5), toY(-0.27));
  ctx.lineTo(toX(0.5), toY(-0.27));
  ctx.stroke();

  // Footer below bass-reflex slot
  ctx.fillStyle = muted;
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.fillText('85HZ – 22KHZ // REFLEX', toX(0), toY(1.31));

  ctx.fillStyle = accent;
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.fillText('ACTIVE MONO MONITOR', toX(0), toY(1.44));

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

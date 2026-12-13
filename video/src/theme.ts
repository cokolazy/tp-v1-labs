import { loadFont as loadSpaceGrotesk } from '@remotion/google-fonts/SpaceGrotesk';
import { loadFont as loadJetBrainsMono } from '@remotion/google-fonts/JetBrainsMono';
import { loadFont as loadInter } from '@remotion/google-fonts/Inter';

const spaceGrotesk = loadSpaceGrotesk('normal', {
  weights: ['700'],
  subsets: ['latin'],
});

const jetBrainsMono = loadJetBrainsMono('normal', {
  weights: ['500', '600', '700'],
  subsets: ['latin'],
});

const inter = loadInter('normal', {
  weights: ['400', '500', '600'],
  subsets: ['latin'],
});

export const FONTS = {
  display: spaceGrotesk.fontFamily,
  mono: jetBrainsMono.fontFamily,
  body: inter.fontFamily,
} as const;

export const COLORS = {
  primary: '#FF4D1A',
  obsidian: '#121315',
  onObsidian: '#F5F5F3',
  aluminum: '#C7C9CC',
  metadata: '#666A70',
  lightSurface: '#ECECE9',
  lightCard: '#F5F5F3',
  lightMuted: '#E2E3E0',
  lightBorder: '#D2D4D7',
  darkSurface: '#121315',
  darkCard: '#1A1C1E',
  darkMuted: '#242629',
  darkBorder: '#2E3133',
} as const;

export const TOTAL_FRAMES = 1050;
export const FPS = 30;

export const SCENE_RANGES = {
  boot: { from: 0, duration: 120 },
  architecture: { from: 120, duration: 210 },
  anatomy: { from: 330, duration: 210 },
  signal: { from: 540, duration: 210 },
  oled: { from: 750, duration: 150 },
  outro: { from: 900, duration: 150 },
} as const;

export const CHAMFER_CLIP =
  'polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 0 100%)';

export function formatTimecode(frame: number, fps = FPS): string {
  const clamped = Math.max(0, Math.floor(frame));
  const totalSec = Math.floor(clamped / fps);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const remFrames = clamped % fps;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(
    remFrames
  ).padStart(2, '0')}`;
}

import { create } from 'zustand';
import { audioEngine, type GenerativeTrackId } from '../audio/AudioEngine';
import { foleyEngine } from '../audio/FoleyEngine';

export type ThemeMode = 'light' | 'dark';
export type RpmMode = 33 | 45;
export type DiscFinish = 'SILVER' | 'ORANGE' | 'CHARCOAL';
export type CameraPreset = 'HERO' | 'TOP' | 'STYLUS';
export type DeckPhase = 'STANDBY' | 'CUEING' | 'PLAYING' | 'RETURNING';
export type KeycapId = 'PLAY' | 'STOP' | 'RECORD' | 'MODE' | 'SCAN' | 'FM' | 'CUE';

export interface TrackItem {
  id: string;
  title: string;
  bpm: number;
  rpm: RpmMode;
  durationSec: number;
  synthId?: GenerativeTrackId;
  source: 'archive' | 'local';
  file?: File;
  objectUrl?: string;
}

export const ARCHIVE_TRACKS: TrackItem[] = [
  {
    id: 'track-01',
    title: 'Analog Horizon',
    bpm: 92,
    rpm: 33,
    durationSec: 252,
    synthId: 'analog-horizon',
    source: 'archive',
  },
  {
    id: 'track-02',
    title: 'Kyoto Concrete',
    bpm: 116,
    rpm: 45,
    durationSec: 228,
    synthId: 'kyoto-concrete',
    source: 'archive',
  },
  {
    id: 'track-03',
    title: 'Midnight Tape',
    bpm: 84,
    rpm: 33,
    durationSec: 306,
    synthId: 'midnight-tape',
    source: 'archive',
  },
];

export const CAMERA_PRESET_ANGLES: Record<CameraPreset, { azimuth: number; elevation: number }> = {
  HERO: { azimuth: 42, elevation: 18 },
  TOP: { azimuth: 0, elevation: 78 },
  STYLUS: { azimuth: 64, elevation: 12 },
};

const IDLE_SPECTRUM_BINS = [
  0.16, 0.34, 0.52, 0.28, 0.62, 0.42, 0.68, 0.32, 0.48, 0.56, 0.24, 0.46, 0.58, 0.36, 0.2, 0.38,
];

let keyPulseCounter = 0;

export interface TurntableState {
  sceneReady: boolean;
  theme: ThemeMode;
  isPlaying: boolean;
  deckPhase: DeckPhase;
  stylusOnVinyl: boolean;
  stopNonce: number;
  cueNonce: number;
  rpm: RpmMode;
  crackleOn: boolean;
  volume: number;
  finish: DiscFinish;
  cameraPreset: CameraPreset;
  cameraPresetTrigger: number;
  cameraAzimuth: number;
  cameraElevation: number;
  isDraggingHardware: boolean;
  keyPressPulse: { key: KeycapId; seq: number } | null;
  tracks: TrackItem[];
  activeTrackIdx: number;
  elapsedSec: number;
  spectrumBins: number[];
  localFileName: string | null;

  markSceneReady: () => void;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  togglePlay: () => void;
  play: () => void;
  pause: () => void;
  stop: () => void;
  toggleRpm: () => void;
  setRpm: (rpm: RpmMode) => void;
  toggleCrackle: () => void;
  setCrackle: (on: boolean) => void;
  setVolume: (volume: number) => void;
  setFinish: (finish: DiscFinish) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setCameraAngles: (azimuth: number, elevation: number) => void;
  setDraggingHardware: (dragging: boolean) => void;
  triggerKeyPulse: (key: KeycapId, foley?: 'heavy' | 'light' | 'none') => void;
  selectTrack: (idx: number) => void;
  loadLocalFile: (file: File) => void;
  onStylusLanded: () => void;
  onTonearmSeated: () => void;
  setElapsedSec: (sec: number) => void;
  setSpectrumBins: (bins: number[]) => void;
}

export function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const useTurntableStore = create<TurntableState>((set, get) => ({
  sceneReady: false,
  theme: 'light',
  isPlaying: false,
  deckPhase: 'STANDBY',
  stylusOnVinyl: false,
  stopNonce: 0,
  cueNonce: 0,
  rpm: 33,
  crackleOn: true,
  volume: 0.78,
  finish: 'SILVER',
  cameraPreset: 'HERO',
  cameraPresetTrigger: 0,
  cameraAzimuth: 42,
  cameraElevation: 18,
  isDraggingHardware: false,
  keyPressPulse: null,
  tracks: ARCHIVE_TRACKS,
  activeTrackIdx: 0,
  elapsedSec: 0,
  spectrumBins: IDLE_SPECTRUM_BINS,
  localFileName: null,

  markSceneReady: () => {
    if (!get().sceneReady) {
      set({ sceneReady: true });
    }
  },

  toggleTheme: () => {
    audioEngine.unlock();
    foleyEngine.playKeycapClick('light');
    set((state) => ({
      theme: state.theme === 'light' ? 'dark' : 'light',
    }));
  },

  setTheme: (theme) => set({ theme }),

  togglePlay: () => {
    const state = get();
    if (state.isPlaying) {
      state.pause();
    } else {
      state.play();
    }
  },

  play: () => {
    audioEngine.unlock();
    foleyEngine.playKeycapClick('heavy');
    const state = get();
    if (state.isPlaying) return;

    const activeTrack = state.tracks[state.activeTrackIdx] ?? state.tracks[0];
    if (activeTrack.source === 'archive') {
      audioEngine.prewarmTrack(activeTrack.synthId);
    }

    set({
      isPlaying: true,
      deckPhase: 'CUEING',
      keyPressPulse: { key: 'PLAY', seq: ++keyPulseCounter },
    });
  },

  pause: () => {
    audioEngine.unlock();
    foleyEngine.playKeycapClick('heavy');
    const state = get();
    if (state.stylusOnVinyl) {
      foleyEngine.playStylusLift();
    }
    audioEngine.pause();
    foleyEngine.setCrackleState(state.crackleOn, false);

    set({
      isPlaying: false,
      stylusOnVinyl: false,
      deckPhase: 'STANDBY',
      elapsedSec: audioEngine.getElapsedSec(),
      keyPressPulse: { key: 'PLAY', seq: ++keyPulseCounter },
    });
  },

  stop: () => {
    audioEngine.unlock();
    foleyEngine.playKeycapClick('heavy');
    const state = get();
    const wasEngaged = state.stylusOnVinyl || state.isPlaying || state.deckPhase === 'CUEING';
    if (state.stylusOnVinyl) {
      foleyEngine.playStylusLift();
    }
    audioEngine.stop();
    foleyEngine.setCrackleState(state.crackleOn, false);

    set({
      isPlaying: false,
      stylusOnVinyl: false,
      deckPhase: wasEngaged ? 'RETURNING' : 'STANDBY',
      stopNonce: state.stopNonce + 1,
      elapsedSec: 0,
      spectrumBins: IDLE_SPECTRUM_BINS,
      keyPressPulse: { key: 'STOP', seq: ++keyPulseCounter },
    });
  },

  toggleRpm: () => {
    audioEngine.unlock();
    const nextRpm: RpmMode = get().rpm === 33 ? 45 : 33;
    foleyEngine.playToggleSnap(nextRpm === 45);
    audioEngine.setPlaybackRate(nextRpm === 45 ? 1.35 : 1.0, 0.085);
    set({ rpm: nextRpm });
  },

  setRpm: (rpm) => {
    if (get().rpm === rpm) return;
    audioEngine.unlock();
    foleyEngine.playToggleSnap(rpm === 45);
    audioEngine.setPlaybackRate(rpm === 45 ? 1.35 : 1.0, 0.085);
    set({ rpm });
  },

  toggleCrackle: () => {
    audioEngine.unlock();
    const state = get();
    const next = !state.crackleOn;
    foleyEngine.playToggleSnap(next);
    foleyEngine.setCrackleState(next, state.isPlaying && state.stylusOnVinyl);
    set({ crackleOn: next });
  },

  setCrackle: (crackleOn) => {
    audioEngine.unlock();
    const state = get();
    foleyEngine.playToggleSnap(crackleOn);
    foleyEngine.setCrackleState(crackleOn, state.isPlaying && state.stylusOnVinyl);
    set({ crackleOn });
  },

  setVolume: (volume) => {
    const clamped = Math.min(1, Math.max(0, volume));
    audioEngine.setVolume(clamped);
    set({ volume: clamped });
  },

  setFinish: (finish) => {
    audioEngine.unlock();
    foleyEngine.playKeycapClick('light');
    set({
      finish,
      keyPressPulse: { key: 'MODE', seq: ++keyPulseCounter },
    });
  },

  setCameraPreset: (cameraPreset) => {
    audioEngine.unlock();
    foleyEngine.playKeycapClick('light');
    set((state) => {
      const target = CAMERA_PRESET_ANGLES[cameraPreset];
      return {
        cameraPreset,
        cameraPresetTrigger: state.cameraPresetTrigger + 1,
        cameraAzimuth: target.azimuth,
        cameraElevation: target.elevation,
      };
    });
  },

  setCameraAngles: (azimuth, elevation) =>
    set({
      cameraAzimuth: Math.round(azimuth),
      cameraElevation: Math.round(elevation),
    }),

  setDraggingHardware: (isDraggingHardware) => set({ isDraggingHardware }),

  triggerKeyPulse: (key, foley = 'light') => {
    audioEngine.unlock();
    if (foley !== 'none') {
      foleyEngine.playKeycapClick(foley);
    }
    set({
      keyPressPulse: { key, seq: ++keyPulseCounter },
    });
  },

  selectTrack: (idx) => {
    const state = get();
    if (idx < 0 || idx >= state.tracks.length) return;
    audioEngine.unlock();
    foleyEngine.playKeycapClick('light');

    const selected = state.tracks[idx];
    if (selected.source === 'archive') {
      audioEngine.prewarmTrack(selected.synthId);
    }
    if (state.stylusOnVinyl) {
      foleyEngine.playStylusLift();
    }
    audioEngine.stop();
    foleyEngine.setCrackleState(state.crackleOn, false);
    audioEngine.setPlaybackRate(selected.rpm === 45 ? 1.35 : 1.0, 0.06);

    set({
      activeTrackIdx: idx,
      rpm: selected.rpm,
      elapsedSec: 0,
      isPlaying: true,
      stylusOnVinyl: false,
      deckPhase: 'CUEING',
      cueNonce: state.cueNonce + 1,
      keyPressPulse: { key: 'SCAN', seq: ++keyPulseCounter },
    });
  },

  loadLocalFile: (file) => {
    audioEngine.unlock();
    foleyEngine.playKeycapClick('heavy');
    const state = get();
    if (state.stylusOnVinyl) {
      foleyEngine.playStylusLift();
    }
    audioEngine.stop();
    foleyEngine.setCrackleState(state.crackleOn, false);

    const existingLocal = state.tracks.find((t) => t.source === 'local');
    if (existingLocal?.objectUrl) {
      URL.revokeObjectURL(existingLocal.objectUrl);
    }

    const objectUrl = URL.createObjectURL(file);
    const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
    const trackId = `track-local-${Date.now()}`;
    const customTrack: TrackItem = {
      id: trackId,
      title: cleanTitle,
      bpm: 120,
      rpm: 33,
      durationSec: 0,
      source: 'local',
      file,
      objectUrl,
    };

    const archiveOnly = state.tracks.filter((t) => t.source !== 'local');
    const nextTracks = [...archiveOnly, customTrack];

    set({
      tracks: nextTracks,
      activeTrackIdx: nextTracks.length - 1,
      rpm: 33,
      elapsedSec: 0,
      isPlaying: true,
      stylusOnVinyl: false,
      deckPhase: 'CUEING',
      cueNonce: state.cueNonce + 1,
      localFileName: file.name,
      keyPressPulse: { key: 'FM', seq: ++keyPulseCounter },
    });

    // Decode audio asynchronously so real track duration populates the OLED & Archive table
    void audioEngine
      .decodeLocalFile(trackId, file)
      .then((durationSec) => {
        if (!Number.isFinite(durationSec) || durationSec <= 0) return;
        set((curr) => ({
          tracks: curr.tracks.map((t) => (t.id === trackId ? { ...t, durationSec } : t)),
        }));
      })
      .catch(() => {
        // Unsupported audio codec fallback: keep deck safely in standby
        set({
          isPlaying: false,
          stylusOnVinyl: false,
          deckPhase: 'STANDBY',
        });
      });
  },

  onStylusLanded: () => {
    const state = get();
    if (!state.isPlaying || state.stylusOnVinyl) return;

    const activeTrack = state.tracks[state.activeTrackIdx] ?? state.tracks[0];
    set({
      stylusOnVinyl: true,
      deckPhase: 'PLAYING',
    });

    foleyEngine.playStylusDrop();
    foleyEngine.setCrackleState(state.crackleOn, true);

    void audioEngine.startTrack({
      trackId: activeTrack.id,
      source: activeTrack.source,
      synthId: activeTrack.synthId,
      file: activeTrack.file,
      offsetSec: state.elapsedSec,
      durationSec: activeTrack.durationSec,
      rpm: state.rpm,
    });
  },

  onTonearmSeated: () => {
    const state = get();
    if (!state.isPlaying && state.deckPhase === 'RETURNING') {
      set({ deckPhase: 'STANDBY' });
    }
  },

  setElapsedSec: (elapsedSec) => set({ elapsedSec }),

  setSpectrumBins: (spectrumBins) => set({ spectrumBins }),
}));

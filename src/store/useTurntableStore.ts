import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  audioEngine,
  type DockedModuleMode,
  type EqBand,
  type EqSettings,
  type GenerativeTrackId,
} from '../audio/AudioEngine';
import { foleyEngine } from '../audio/FoleyEngine';
import { parseId3Tags } from '../audio/id3Parser';

export type ThemeMode = 'light' | 'dark';
export type RpmMode = 33 | 45;
export type DiscFinish = 'SILVER' | 'ORANGE' | 'CHARCOAL' | 'CLEAR' | 'SPLATTER';
export type ChassisColor = 'SILVER' | 'OBSIDIAN' | 'ORANGE';
export type ActiveModule = DockedModuleMode;
export type CameraPreset = 'HERO' | 'TOP' | 'STYLUS';
export type DeckPhase = 'STANDBY' | 'CUEING' | 'PLAYING' | 'RETURNING';
export type KeycapId = 'PLAY' | 'STOP' | 'RECORD' | 'MODE' | 'SCAN' | 'FM' | 'CUE';
export type OledMode = 'AUDIO' | 'FOCUS';
export type FocusPhase = 'FOCUS' | 'BREAK';

export type { EqBand, EqSettings };

export const FOCUS_DURATION_SEC = 25 * 60;
export const BREAK_DURATION_SEC = 5 * 60;
export const DEFAULT_EQ: EqSettings = { low: 0, mid: 0, high: 0 };

export interface TrackItem {
  id: string;
  title: string;
  artist?: string;
  bpm: number;
  rpm: RpmMode;
  durationSec: number;
  synthId?: GenerativeTrackId;
  source: 'archive' | 'local';
  file?: File;
  objectUrl?: string;
  coverArtUrl?: string;
}

export const ARCHIVE_TRACKS: TrackItem[] = [
  {
    id: 'track-01',
    title: 'Analog Horizon',
    artist: 'TP-V1 LABS // SIDE A',
    bpm: 92,
    rpm: 33,
    durationSec: 252,
    synthId: 'analog-horizon',
    source: 'archive',
  },
  {
    id: 'track-02',
    title: 'Kyoto Concrete',
    artist: 'K. SATO // LAB-09',
    bpm: 116,
    rpm: 45,
    durationSec: 228,
    synthId: 'kyoto-concrete',
    source: 'archive',
  },
  {
    id: 'track-03',
    title: 'Midnight Tape',
    artist: 'ZURICH TAPE COLLECTIVE',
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

const AUDIO_FILE_RE = /\.(mp3|wav|ogg|m4a|flac)$/i;

let keyPulseCounter = 0;
let oledPulseCounter = 0;
let exportToastCounter = 0;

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
  eq: EqSettings;
  finish: DiscFinish;
  isSwappingVinyl: boolean;
  chassisColor: ChassisColor;
  dustCoverInstalled: boolean;
  dustCoverOpen: boolean;
  activeModule: ActiveModule;
  cameraPreset: CameraPreset;
  cameraPresetTrigger: number;
  cameraAzimuth: number;
  cameraElevation: number;
  isDraggingHardware: boolean;
  isStageVisible: boolean;
  shadowSyncNonce: number;
  exploded: boolean;
  filmModalOpen: boolean;
  exportToast: { seq: number; label: string } | null;
  keyPressPulse: { key: KeycapId; seq: number } | null;
  oledPulse: { seq: number; label: string } | null;
  oledMode: OledMode;
  focusPhase: FocusPhase;
  focusSessionCount: number;
  focusTotalSec: number;
  focusRemainingSec: number;
  focusRunning: boolean;
  autoStopOnFocusEnd: boolean;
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
  setEqBand: (band: EqBand, gainDb: number) => void;
  resetEq: () => void;
  setFinish: (finish: DiscFinish) => void;
  setChassisColor: (color: ChassisColor) => void;
  setDustCoverInstalled: (installed: boolean) => void;
  toggleDustCoverInstalled: () => void;
  setDustCoverOpen: (open: boolean) => void;
  toggleDustCoverOpen: () => void;
  setActiveModule: (mod: ActiveModule) => void;
  pauseForVinylSwap: () => void;
  setSwappingVinyl: (swapping: boolean) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setCameraAngles: (azimuth: number, elevation: number) => void;
  setDraggingHardware: (dragging: boolean) => void;
  setStageVisible: (visible: boolean) => void;
  bumpShadowSync: () => void;
  toggleExploded: () => void;
  setExploded: (val: boolean) => void;
  openFilmModal: () => void;
  closeFilmModal: () => void;
  triggerExportToast: (label: string) => void;
  seekToProgress: (progress01: number, withFoley?: boolean) => void;
  triggerKeyPulse: (key: KeycapId, foley?: 'heavy' | 'light' | 'none') => void;
  setOledMode: (mode: OledMode) => void;
  toggleOledMode: () => void;
  setFocusPreset: (phase: FocusPhase) => void;
  toggleFocusTimer: () => void;
  resetFocusTimer: () => void;
  toggleAutoStopOnFocusEnd: () => void;
  tickFocusTimer: (deltaSec: number) => void;
  selectTrack: (idx: number) => void;
  prevTrack: () => void;
  nextTrack: () => void;
  loadLocalFile: (file: File) => void;
  loadLocalFiles: (files: FileList | File[]) => void;
  removeLocalTrack: (trackId: string) => void;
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

export function formatCountdown(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function isSupportedAudioFile(file: File): boolean {
  return file.type.startsWith('audio/') || AUDIO_FILE_RE.test(file.name);
}

export const useTurntableStore = create<TurntableState>()(
  persist(
    (set, get) => ({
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
      eq: { ...DEFAULT_EQ },
      finish: 'SILVER',
      isSwappingVinyl: false,
      chassisColor: 'SILVER',
      dustCoverInstalled: false,
      dustCoverOpen: false,
      activeModule: 'NONE',
      cameraPreset: 'HERO',
      cameraPresetTrigger: 0,
      cameraAzimuth: 42,
      cameraElevation: 18,
      isDraggingHardware: false,
      isStageVisible: true,
      shadowSyncNonce: 0,
      exploded: false,
      filmModalOpen: false,
      exportToast: null,
      keyPressPulse: null,
      oledPulse: null,
      oledMode: 'AUDIO',
      focusPhase: 'FOCUS',
      focusSessionCount: 1,
      focusTotalSec: FOCUS_DURATION_SEC,
      focusRemainingSec: FOCUS_DURATION_SEC,
      focusRunning: false,
      autoStopOnFocusEnd: true,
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
        if (state.exploded) {
          foleyEngine.playExplodeSlide(false);
        }

        set({
          isPlaying: true,
          exploded: false,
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

      setEqBand: (band, gainDb) => {
        const clamped = Math.round(Math.max(-12, Math.min(12, gainDb)) * 2) / 2;
        audioEngine.setEqBand(band, clamped);
        set((state) => ({
          eq: {
            ...state.eq,
            [band]: clamped,
          },
        }));
      },

      resetEq: () => {
        audioEngine.unlock();
        foleyEngine.playKeycapClick('light');
        audioEngine.setEq(DEFAULT_EQ);
        set({
          eq: { ...DEFAULT_EQ },
          oledPulse: { seq: ++oledPulseCounter, label: 'EQ FLAT // 0.0 dB' },
        });
      },

      setFinish: (finish) => {
        if (get().finish === finish) return;
        audioEngine.unlock();
        foleyEngine.playKeycapClick('light');
        set({
          finish,
          keyPressPulse: { key: 'MODE', seq: ++keyPulseCounter },
        });
      },

      setChassisColor: (chassisColor) => {
        if (get().chassisColor === chassisColor) return;
        audioEngine.unlock();
        foleyEngine.playKeycapClick('light');
        set({
          chassisColor,
          oledPulse: { seq: ++oledPulseCounter, label: `CHASSIS // ${chassisColor}` },
        });
      },

      setDustCoverInstalled: (dustCoverInstalled) => {
        const state = get();
        if (state.dustCoverInstalled === dustCoverInstalled) return;
        audioEngine.unlock();
        foleyEngine.playHingeCreak(dustCoverInstalled);
        set({
          dustCoverInstalled,
          dustCoverOpen: dustCoverInstalled ? state.exploded : false,
          oledPulse: {
            seq: ++oledPulseCounter,
            label: dustCoverInstalled ? 'ACRYLIC HOOD // MOUNTED' : 'ACRYLIC HOOD // REMOVED',
          },
        });
      },

      toggleDustCoverInstalled: () => {
        get().setDustCoverInstalled(!get().dustCoverInstalled);
      },

      setDustCoverOpen: (dustCoverOpen) => {
        const state = get();
        if (!state.dustCoverInstalled && !dustCoverOpen) return;
        audioEngine.unlock();
        foleyEngine.playHingeCreak(dustCoverOpen);
        set({
          dustCoverInstalled: true,
          dustCoverOpen,
          oledPulse: {
            seq: ++oledPulseCounter,
            label: dustCoverOpen ? 'DUST COVER // OPEN 58°' : 'DUST COVER // CLOSED',
          },
        });
      },

      toggleDustCoverOpen: () => {
        const state = get();
        if (!state.dustCoverInstalled) {
          state.setDustCoverOpen(true);
          return;
        }
        state.setDustCoverOpen(!state.dustCoverOpen);
      },

      setActiveModule: (activeModule) => {
        const prev = get().activeModule;
        if (prev === activeModule) return;
        audioEngine.unlock();
        foleyEngine.playMagneticSnap(activeModule !== 'NONE');
        audioEngine.setDockedModule(activeModule);
        const label =
          activeModule === 'TP_P1_TUBE'
            ? 'TP-P1 TUBE // DOCKED'
            : activeModule === 'TP_S1_MONITOR'
              ? 'TP-S1 MONITOR // DOCKED'
              : 'SIDE DOCK // BYPASS';
        set({
          activeModule,
          oledPulse: { seq: ++oledPulseCounter, label },
        });
      },

      pauseForVinylSwap: () => {
        const state = get();
        if (state.stylusOnVinyl) {
          foleyEngine.playStylusLift();
        }
        if (audioEngine.getIsPlaying()) {
          audioEngine.pause();
        }
        foleyEngine.setCrackleState(state.crackleOn, false);
        set({
          stylusOnVinyl: false,
          deckPhase: state.isPlaying ? 'CUEING' : 'STANDBY',
          elapsedSec: audioEngine.getElapsedSec(),
          isSwappingVinyl: true,
        });
      },

      setSwappingVinyl: (isSwappingVinyl) => set({ isSwappingVinyl }),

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

      toggleExploded: () => {
        get().setExploded(!get().exploded);
      },

      setExploded: (val) => {
        const state = get();
        if (state.exploded === val) return;
        audioEngine.unlock();
        foleyEngine.playExplodeSlide(val);

        if (val) {
          const needsPark =
            state.isPlaying || state.stylusOnVinyl || state.deckPhase === 'CUEING';
          if (state.stylusOnVinyl) {
            foleyEngine.playStylusLift();
          }
          if (audioEngine.getIsPlaying()) {
            audioEngine.pause();
          }
          foleyEngine.setCrackleState(state.crackleOn, false);
          set({
            exploded: true,
            dustCoverOpen: state.dustCoverInstalled ? true : state.dustCoverOpen,
            isPlaying: false,
            stylusOnVinyl: false,
            deckPhase: needsPark ? 'RETURNING' : 'STANDBY',
            stopNonce: needsPark ? state.stopNonce + 1 : state.stopNonce,
            elapsedSec: audioEngine.getIsPlaying()
              ? audioEngine.getElapsedSec()
              : state.elapsedSec,
            oledPulse: { seq: ++oledPulseCounter, label: 'EXPLODED // 7 LAYERS' },
          });
        } else {
          set({
            exploded: false,
            oledPulse: { seq: ++oledPulseCounter, label: 'CHASSIS LOCKED' },
          });
        }
      },

      openFilmModal: () => {
        audioEngine.unlock();
        foleyEngine.playKeycapClick('light');
        const state = get();
        if (state.isPlaying) {
          state.pause();
        }
        set({ filmModalOpen: true });
      },

      closeFilmModal: () => {
        audioEngine.unlock();
        foleyEngine.playKeycapClick('light');
        set({ filmModalOpen: false });
      },

      triggerExportToast: (label) => {
        set({
          exportToast: { seq: ++exportToastCounter, label },
          oledPulse: { seq: ++oledPulseCounter, label },
        });
      },

      seekToProgress: (progress01, withFoley = true) => {
        const state = get();
        const activeTrack = state.tracks[state.activeTrackIdx] ?? state.tracks[0];
        if (!activeTrack || activeTrack.durationSec <= 0) return;
        const clamped = Math.max(0, Math.min(0.995, progress01));
        const targetSec = clamped * activeTrack.durationSec;

        audioEngine.unlock();
        if (withFoley) {
          foleyEngine.playStylusLift();
          window.setTimeout(() => foleyEngine.playStylusDrop(), 85);
        }

        if (audioEngine.getIsPlaying()) {
          audioEngine.seekTo(targetSec, state.rpm);
        }

        set({
          elapsedSec: targetSec,
          oledPulse: {
            seq: ++oledPulseCounter,
            label: `NEEDLE DROP // ${formatTime(targetSec)}`,
          },
        });
      },

      triggerKeyPulse: (key, foley = 'light') => {
        audioEngine.unlock();
        if (foley !== 'none') {
          foleyEngine.playKeycapClick(foley);
        }
        set({
          keyPressPulse: { key, seq: ++keyPulseCounter },
        });
      },

      setOledMode: (oledMode) => {
        if (get().oledMode === oledMode) return;
        audioEngine.unlock();
        foleyEngine.playKeycapClick('light');
        set({ oledMode });
      },

      toggleOledMode: () => {
        audioEngine.unlock();
        foleyEngine.playKeycapClick('light');
        set((state) => ({
          oledMode: state.oledMode === 'AUDIO' ? 'FOCUS' : 'AUDIO',
        }));
      },

      setFocusPreset: (phase) => {
        audioEngine.unlock();
        foleyEngine.playKeycapClick('light');
        const total = phase === 'FOCUS' ? FOCUS_DURATION_SEC : BREAK_DURATION_SEC;
        set({
          focusPhase: phase,
          focusTotalSec: total,
          focusRemainingSec: total,
          focusRunning: false,
        });
      },

      toggleFocusTimer: () => {
        audioEngine.unlock();
        foleyEngine.playKeycapClick('heavy');
        set((state) => ({
          focusRunning: !state.focusRunning,
        }));
      },

      resetFocusTimer: () => {
        audioEngine.unlock();
        foleyEngine.playKeycapClick('light');
        set((state) => ({
          focusRunning: false,
          focusRemainingSec: state.focusTotalSec,
        }));
      },

      toggleAutoStopOnFocusEnd: () => {
        audioEngine.unlock();
        const next = !get().autoStopOnFocusEnd;
        foleyEngine.playToggleSnap(next);
        set({ autoStopOnFocusEnd: next });
      },

      tickFocusTimer: (deltaSec) => {
        const state = get();
        if (!state.focusRunning) return;

        const nextRemaining = state.focusRemainingSec - deltaSec;
        if (nextRemaining > 0) {
          set({ focusRemainingSec: nextRemaining });
          return;
        }

        // Session completed: warm analog studio chime + OLED pulse + optional auto-stop
        audioEngine.unlock();
        foleyEngine.playFocusChime();

        const completedFocus = state.focusPhase === 'FOCUS';
        const nextPhase: FocusPhase = completedFocus ? 'BREAK' : 'FOCUS';
        const nextTotal = nextPhase === 'FOCUS' ? FOCUS_DURATION_SEC : BREAK_DURATION_SEC;
        const nextSession = completedFocus
          ? state.focusSessionCount
          : state.focusSessionCount + 1;

        set({
          focusRunning: false,
          focusPhase: nextPhase,
          focusTotalSec: nextTotal,
          focusRemainingSec: nextTotal,
          focusSessionCount: nextSession,
          oledPulse: {
            seq: ++oledPulseCounter,
            label: completedFocus ? 'FOCUS COMPLETE' : 'BREAK COMPLETE',
          },
        });

        if (completedFocus && state.autoStopOnFocusEnd && get().isPlaying) {
          get().stop();
        }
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

      prevTrack: () => {
        const { activeTrackIdx, tracks, selectTrack } = get();
        if (tracks.length === 0) return;
        const prevIdx = (activeTrackIdx - 1 + tracks.length) % tracks.length;
        selectTrack(prevIdx);
      },

      nextTrack: () => {
        const { activeTrackIdx, tracks, selectTrack } = get();
        if (tracks.length === 0) return;
        const nextIdx = (activeTrackIdx + 1) % tracks.length;
        selectTrack(nextIdx);
      },

      loadLocalFile: (file) => {
        get().loadLocalFiles([file]);
      },

      loadLocalFiles: (incoming) => {
        const validFiles = Array.from(incoming).filter(isSupportedAudioFile);
        if (validFiles.length === 0) return;

        audioEngine.unlock();
        foleyEngine.playKeycapClick('heavy');
        const state = get();

        if (state.stylusOnVinyl) {
          foleyEngine.playStylusLift();
        }
        audioEngine.stop();
        foleyEngine.setCrackleState(state.crackleOn, false);

        const baseStamp = Date.now();
        const addedTracks: TrackItem[] = validFiles.map((file, i) => ({
          id: `track-local-${baseStamp}-${i}`,
          title: file.name.replace(/\.[^/.]+$/, ''),
          bpm: 120,
          rpm: 33,
          durationSec: 0,
          source: 'local',
          file,
          objectUrl: URL.createObjectURL(file),
        }));

        const firstNewIdx = state.tracks.length;
        const nextTracks = [...state.tracks, ...addedTracks];
        const pulseLabel =
          addedTracks.length === 1
            ? 'LOCAL DISC PRESSED'
            : `+${addedTracks.length} TRACKS QUEUED`;

        set({
          tracks: nextTracks,
          activeTrackIdx: firstNewIdx,
          rpm: 33,
          elapsedSec: 0,
          isPlaying: true,
          stylusOnVinyl: false,
          deckPhase: 'CUEING',
          cueNonce: state.cueNonce + 1,
          localFileName: validFiles[validFiles.length - 1].name,
          keyPressPulse: { key: 'FM', seq: ++keyPulseCounter },
          oledPulse: { seq: ++oledPulseCounter, label: pulseLabel },
        });

        addedTracks.forEach((track) => {
          if (!track.file) return;
          void parseId3Tags(track.file).then((meta) => {
            if (!meta.title && !meta.artist && !meta.coverArtUrl) return;
            set((curr) => ({
              tracks: curr.tracks.map((t) =>
                t.id === track.id
                  ? {
                      ...t,
                      title: meta.title || t.title,
                      artist: meta.artist || t.artist,
                      coverArtUrl: meta.coverArtUrl || t.coverArtUrl,
                    }
                  : t
              ),
              oledPulse: meta.coverArtUrl
                ? { seq: ++oledPulseCounter, label: 'ID3 ART PRESSED' }
                : curr.oledPulse,
            }));
          });
          void audioEngine
            .decodeLocalFile(track.id, track.file)
            .then((durationSec) => {
              if (!Number.isFinite(durationSec) || durationSec <= 0) return;
              set((curr) => ({
                tracks: curr.tracks.map((t) =>
                  t.id === track.id ? { ...t, durationSec } : t
                ),
              }));
            })
            .catch(() => {
              const curr = get();
              const active = curr.tracks[curr.activeTrackIdx];
              if (active && active.id === track.id) {
                set({
                  isPlaying: false,
                  stylusOnVinyl: false,
                  deckPhase: 'STANDBY',
                });
              }
            });
        });
      },

      removeLocalTrack: (trackId) => {
        const state = get();
        const removeIdx = state.tracks.findIndex(
          (t) => t.id === trackId && t.source === 'local'
        );
        if (removeIdx === -1) return;

        audioEngine.unlock();
        foleyEngine.playKeycapClick('light');

        const removed = state.tracks[removeIdx];
        if (removed.objectUrl) {
          URL.revokeObjectURL(removed.objectUrl);
        }
        if (removed.coverArtUrl) {
          URL.revokeObjectURL(removed.coverArtUrl);
        }
        audioEngine.releaseLocalTrack(trackId);

        const nextTracks = state.tracks.filter((t) => t.id !== trackId);
        const remainingLocals = nextTracks.filter((t) => t.source === 'local');
        const nextLocalFileName =
          remainingLocals.length > 0
            ? (remainingLocals[remainingLocals.length - 1].file?.name ??
              remainingLocals[remainingLocals.length - 1].title)
            : null;

        if (removeIdx === state.activeTrackIdx) {
          const wasEngaged = state.stylusOnVinyl || state.isPlaying || state.deckPhase === 'CUEING';
          if (state.stylusOnVinyl) {
            foleyEngine.playStylusLift();
          }
          foleyEngine.setCrackleState(state.crackleOn, false);

          const clampedIdx = Math.max(0, Math.min(removeIdx, nextTracks.length - 1));
          set({
            tracks: nextTracks,
            activeTrackIdx: clampedIdx,
            localFileName: nextLocalFileName,
            isPlaying: false,
            stylusOnVinyl: false,
            deckPhase: wasEngaged ? 'RETURNING' : 'STANDBY',
            stopNonce: state.stopNonce + 1,
            elapsedSec: 0,
            spectrumBins: IDLE_SPECTRUM_BINS,
          });
        } else {
          const nextActiveIdx =
            removeIdx < state.activeTrackIdx
              ? state.activeTrackIdx - 1
              : state.activeTrackIdx;
          set({
            tracks: nextTracks,
            activeTrackIdx: nextActiveIdx,
            localFileName: nextLocalFileName,
          });
        }
      },

      onStylusLanded: () => {
        const state = get();
        if (!state.isPlaying || state.stylusOnVinyl || state.isSwappingVinyl) return;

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

      setStageVisible: (isStageVisible) => {
        if (get().isStageVisible !== isStageVisible) {
          set({ isStageVisible });
        }
      },

      bumpShadowSync: () => set((state) => ({ shadowSyncNonce: state.shadowSyncNonce + 1 })),
    }),
    {
      name: 'tp-v1-labs-prefs',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        theme: state.theme,
        finish: state.finish,
        chassisColor: state.chassisColor,
        dustCoverInstalled: state.dustCoverInstalled,
        dustCoverOpen: state.dustCoverOpen,
        activeModule: state.activeModule,
        rpm: state.rpm,
        crackleOn: state.crackleOn,
        volume: state.volume,
        eq: state.eq,
        cameraPreset: state.cameraPreset,
        autoStopOnFocusEnd: state.autoStopOnFocusEnd,
      }),
      onRehydrateStorage: () => (rehydrated) => {
        if (!rehydrated) return;
        const angles = CAMERA_PRESET_ANGLES[rehydrated.cameraPreset];
        if (angles) {
          rehydrated.setCameraAngles(angles.azimuth, angles.elevation);
        }
        audioEngine.setVolume(rehydrated.volume);
        audioEngine.setEq(rehydrated.eq ?? DEFAULT_EQ);
        audioEngine.setDockedModule(rehydrated.activeModule ?? 'NONE');
        if (typeof document !== 'undefined') {
          document.documentElement.classList.toggle('dark', rehydrated.theme === 'dark');
        }
      },
    }
  )
);

import { useEffect } from 'react';
import { audioEngine } from './AudioEngine';
import { useTurntableStore } from '../store/useTurntableStore';

/**
 * Global Web Audio telemetry bridge.
 * Samples live 16-band FFT data at 60 FPS for the 3D OLED CanvasTexture
 * and pushes throttled (~20Hz) spectrum + tabular timer updates to the HTML HUD.
 */
export function useAudioSync(): void {
  useEffect(() => {
    const initial = useTurntableStore.getState();
    audioEngine.setVolume(initial.volume);
    audioEngine.setEq(initial.eq);
    audioEngine.setOnTrackEnded(() => {
      useTurntableStore.getState().nextTrack();
    });

    let rafId = 0;
    let lastFrameTime = performance.now();
    let lastHudPushTime = 0;
    let focusAccumSec = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
      lastFrameTime = now;

      const current = useTurntableStore.getState();

      // Accumulate wall-clock Focus Timer delta cleanly even while #stage is off-screen
      if (current.focusRunning) {
        focusAccumSec += dt;
        if (focusAccumSec >= 0.25) {
          const step = focusAccumSec;
          focusAccumSec = 0;
          current.tickFocusTimer(step);
        }
      } else {
        focusAccumSec = 0;
      }

      // Skip FFT sampling & 20Hz React HUD reconciliations while #stage is scrolled off-screen
      if (!current.isStageVisible) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      // Update live FFT array at 60 FPS (read zero-copy inside 3D scene useFrame)
      const bins = audioEngine.sampleSpectrum(dt);

      // Push updates to React HUD at ~20Hz for smooth CSS transitions without render spam
      if (now - lastHudPushTime >= 48) {
        lastHudPushTime = now;
        const state = useTurntableStore.getState();

        if (audioEngine.getIsPlaying()) {
          const liveElapsed = audioEngine.getElapsedSec();
          useTurntableStore.setState({
            elapsedSec: liveElapsed,
            spectrumBins: [...bins],
          });
        } else if (state.deckPhase === 'STANDBY' || state.deckPhase === 'RETURNING') {
          let maxDiff = 0;
          for (let i = 0; i < 16; i++) {
            const d = Math.abs(bins[i] - (state.spectrumBins[i] ?? 0));
            if (d > maxDiff) maxDiff = d;
          }
          if (maxDiff > 0.006) {
            useTurntableStore.setState({ spectrumBins: [...bins] });
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      audioEngine.setOnTrackEnded(null);
    };
  }, []);
}

import { useEffect } from 'react';
import { useTurntableStore } from '../store/useTurntableStore';

/**
 * Global keyboard shortcuts for TP-V1 hardware deck:
 * - Space: Play / Stop
 * - ArrowLeft / [ : Previous track
 * - ArrowRight / ] : Next track
 * - 1 / 2 / 3: Camera presets (HERO / TOP / STYLUS)
 * - E: Toggle 3D Exploded View
 * - F: Toggle OLED Audio / Focus mode
 * - R: Toggle 33 / 45 RPM
 * - C: Toggle analog vinyl crackle
 */
export function useKeyboardShortcuts(): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const store = useTurntableStore.getState();

      // Let the Product Film modal own Escape and video Space controls while open
      if (store.filmModalOpen) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (target && target.tagName === 'BUTTON') {
          target.blur();
        }
        if (store.isPlaying) {
          store.stop();
        } else {
          store.play();
        }
        return;
      }

      if (e.key === 'ArrowLeft' || e.key === '[') {
        e.preventDefault();
        store.prevTrack();
      } else if (e.key === 'ArrowRight' || e.key === ']') {
        e.preventDefault();
        store.nextTrack();
      } else if (e.key === '1') {
        store.setCameraPreset('HERO');
      } else if (e.key === '2') {
        store.setCameraPreset('TOP');
      } else if (e.key === '3') {
        store.setCameraPreset('STYLUS');
      } else if (e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        store.toggleExploded();
      } else if (e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        store.toggleDustCoverOpen();
      } else if (e.key === 'f' || e.key === 'F') {
        store.toggleOledMode();
      } else if (e.key === 'r' || e.key === 'R') {
        store.toggleRpm();
      } else if (e.key === 'c' || e.key === 'C') {
        store.toggleCrackle();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}

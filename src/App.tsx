import { useEffect } from 'react';
import { TopNavBar } from './components/ui/TopNavBar';
import { HeroStageHUD } from './components/ui/HeroStageHUD';
import { ControlStrip } from './components/ui/ControlStrip';
import { SpecsBento } from './components/ui/SpecsBento';
import { TracklistTable } from './components/ui/TracklistTable';
import { Preloader } from './components/ui/Preloader';
import { GlobalDropOverlay } from './components/ui/GlobalDropOverlay';
import { TurntableCanvas } from './components/scene/TurntableCanvas';
import { useTurntableStore } from './store/useTurntableStore';
import { useAudioSync } from './audio/useAudioSync';
import { useLenisScroll } from './hooks/useLenisScroll';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { audioEngine } from './audio/AudioEngine';

export function App() {
  const theme = useTurntableStore((s) => s.theme);
  useAudioSync();
  useLenisScroll();
  useKeyboardShortcuts();

  useEffect(() => {
    const onUnload = () => {
      audioEngine.dispose();
    };
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  return (
    <>
      <Preloader />
      <GlobalDropOverlay />
      <div className="min-h-screen w-full flex flex-col bg-light-surface dark:bg-dark-surface">
        <TopNavBar />

        <main className="flex-1 flex flex-col">
          {/* Above-the-fold desktop shell: exact 100vh fit (64px nav + flex-1 stage + docked control rail) */}
          <div className="lg:h-[calc(100vh-64px)] lg:min-h-[600px] flex flex-col">
            <HeroStageHUD>
              <TurntableCanvas />
            </HeroStageHUD>
            <ControlStrip />
          </div>

          <SpecsBento />
          <TracklistTable />
        </main>

        <footer className="px-gutter-md sm:px-gutter-xl py-gutter-md bg-light-surface dark:bg-dark-surface border-t border-light-border dark:border-dark-border flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-xs">
          <span className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted">
            TP-V1 LABS // PRECISION AUDIO HARDWARE
          </span>
          <span className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted tabular-nums">
            47.3769° N, 8.5417° E // ZURICH
          </span>
        </footer>
      </div>
    </>
  );
}

export default App;

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTurntableStore } from '../../store/useTurntableStore';

const VIDEO_SRC = '/video/tp-v1-intro.mp4';

/**
 * Swiss-industrial 1px-bordered Remotion Product Film Modal.
 * Features + corner crosshairs, ESC/backdrop close, 16:9 autoplay player,
 * and a clean technical fallback notice if the rendered MP4 is missing.
 */
export function ProductFilmModal() {
  const filmModalOpen = useTurntableStore((s) => s.filmModalOpen);
  const closeFilmModal = useTurntableStore((s) => s.closeFilmModal);
  const [mediaError, setMediaError] = useState(false);

  useEffect(() => {
    if (!filmModalOpen) return;
    setMediaError(false);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeFilmModal();
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [filmModalOpen, closeFilmModal]);

  return (
    <AnimatePresence>
      {filmModalOpen && (
        <motion.div
          id="product-film-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-film-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={closeFilmModal}
          className="fixed inset-0 z-50 flex items-center justify-center p-gutter-md sm:p-gutter-xl bg-obsidian/85 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-5xl bg-obsidian text-on-obsidian border border-dark-border flex flex-col"
          >
            {/* + Architectural Corner Crosshairs */}
            <span
              className="crosshair-corner -left-[6px] -top-[6px] text-primary"
              aria-hidden="true"
            />
            <span
              className="crosshair-corner -right-[6px] -top-[6px] text-primary"
              aria-hidden="true"
            />
            <span
              className="crosshair-corner -left-[6px] -bottom-[6px] text-primary"
              aria-hidden="true"
            />
            <span
              className="crosshair-corner -right-[6px] -bottom-[6px] text-primary"
              aria-hidden="true"
            />

            {/* Header Telemetry Bar */}
            <header className="px-gutter-md sm:px-gutter-lg py-gutter-sm border-b border-dark-border flex items-center justify-between gap-gutter-sm bg-dark-surface">
              <div className="inline-flex items-center gap-gutter-sm min-w-0">
                <span
                  className="w-2 h-2 bg-primary inline-block status-pulse shrink-0"
                  aria-hidden="true"
                />
                <h2
                  id="product-film-title"
                  className="font-label text-label-sm sm:text-label-md uppercase tracking-[0.14em] text-on-obsidian truncate tabular-nums"
                >
                  TP-V1 // PRODUCT FILM (00:35)
                </h2>
              </div>

              <button
                id="btn-close-film-modal"
                type="button"
                onClick={closeFilmModal}
                aria-label="Close product film modal"
                className="group relative overflow-hidden min-h-[44px] px-3 bg-obsidian text-on-obsidian border border-dark-border inline-flex items-center gap-gutter-xs font-label text-label-sm uppercase shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <span className="kinetic-curtain bg-primary" aria-hidden="true" />
                <span className="relative z-10 hidden sm:inline text-secondary group-hover:text-on-primary transition-colors">
                  [ESC]
                </span>
                <span className="relative z-10 material-symbols-outlined text-[18px] group-hover:text-on-primary transition-colors">
                  close
                </span>
              </button>
            </header>

            {/* 16:9 Studio Film Stage */}
            <div className="relative w-full aspect-video bg-black overflow-hidden">
              {mediaError ? (
                <div className="w-full h-full flex flex-col items-center justify-center p-gutter-xl text-center gap-gutter-md bg-obsidian">
                  <span className="font-label text-label-sm uppercase bg-primary text-on-primary px-2 py-0.5">
                    [ERR // 404 VIDEO STREAM]
                  </span>
                  <p className="font-display text-headline-md uppercase text-on-obsidian">
                    MEDIA NOT FOUND // RUN RENDER IN video/
                  </p>
                  <p className="font-label text-label-sm uppercase text-secondary max-w-md">
                    EXPECTED ASSET AT <span className="text-on-obsidian">{VIDEO_SRC}</span>. RENDER
                    THE REMOTION MASTER IN <span className="text-primary">video/</span> AND COPY TO{' '}
                    <span className="text-on-obsidian">public/video/tp-v1-intro.mp4</span>.
                  </p>
                </div>
              ) : (
                <video
                  key={VIDEO_SRC}
                  src={VIDEO_SRC}
                  controls
                  playsInline
                  autoPlay
                  onError={() => setMediaError(true)}
                  className="w-full h-full object-contain bg-black"
                />
              )}
            </div>

            {/* Footer Spec Strip */}
            <footer className="px-gutter-md sm:px-gutter-lg py-gutter-xs sm:py-gutter-sm border-t border-dark-border bg-dark-surface flex flex-wrap items-center justify-between gap-gutter-sm">
              <span className="font-label text-[10px] tracking-[0.12em] uppercase text-secondary tabular-nums">
                REMOTION MASTER // 16:9 · 1080P · LAB-09 ARCHIVE
              </span>
              <span className="font-label text-[10px] tracking-[0.12em] uppercase text-metadata">
                DECK AUDIO AUTO-PAUSED DURING PLAYBACK
              </span>
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

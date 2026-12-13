import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTurntableStore } from '../../store/useTurntableStore';

/**
 * Full-viewport Swiss-industrial drag-and-drop overlay triggered when dragging
 * audio files (.mp3 / .wav) anywhere over the browser window.
 */
export function GlobalDropOverlay() {
  const loadLocalFiles = useTurntableStore((s) => s.loadLocalFiles);
  const [isDragActive, setIsDragActive] = useState(false);
  const dragDepthRef = useRef(0);

  useEffect(() => {
    const hasFiles = (e: DragEvent) =>
      Array.from(e.dataTransfer?.types ?? []).includes('Files');

    const onDragEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepthRef.current += 1;
      setIsDragActive(true);
    };

    const onDragOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy';
      }
    };

    const onDragLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) {
        setIsDragActive(false);
      }
    };

    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepthRef.current = 0;
      setIsDragActive(false);
      if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
        loadLocalFiles(e.dataTransfer.files);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);

    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [loadLocalFiles]);

  return (
    <AnimatePresence>
      {isDragActive && (
        <motion.div
          id="global-drop-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-50 bg-light-surface/92 dark:bg-dark-surface/92 backdrop-blur-[2px] flex items-center justify-center p-gutter-md sm:p-gutter-xl pointer-events-none"
          aria-live="assertive"
          role="dialog"
          aria-label="Drop audio files to press onto TP-V1"
        >
          {/* Full-bleed background drafting grid */}
          <div
            className="absolute inset-0 w-full grid grid-cols-12 opacity-35"
            aria-hidden="true"
          >
            <div className="col-span-3 border-r border-primary/50 h-full" />
            <div className="col-span-6 border-r border-primary/50 h-full" />
            <div className="col-span-3 h-full" />
          </div>

          <motion.div
            initial={{ scale: 0.97, y: 8 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.98, y: 4 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-[640px] bg-light-surface-card dark:bg-dark-surface-card border border-primary p-gutter-lg sm:p-gutter-xl flex flex-col items-center text-center gap-gutter-md"
          >
            {/* 4-Corner Safety-Orange "+" Crosshairs */}
            <span className="crosshair-corner -left-[6px] -top-[6px] text-primary" aria-hidden="true" />
            <span className="crosshair-corner -right-[6px] -top-[6px] text-primary" aria-hidden="true" />
            <span className="crosshair-corner -left-[6px] -bottom-[6px] text-primary" aria-hidden="true" />
            <span className="crosshair-corner -right-[6px] -bottom-[6px] text-primary" aria-hidden="true" />

            <div className="w-full flex items-center justify-between border-b border-light-border dark:border-dark-border pb-gutter-sm">
              <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm uppercase text-primary">
                <span className="w-2 h-2 bg-primary inline-block status-pulse" aria-hidden="true" />
                [AUDIO // INGEST]
              </span>
              <span className="font-label text-label-sm uppercase bg-obsidian text-on-obsidian px-2 py-0.5">
                TP-V1 DECK
              </span>
            </div>

            <div className="py-gutter-md flex flex-col items-center gap-gutter-sm">
              <span
                className="material-symbols-outlined text-[36px] text-primary"
                aria-hidden="true"
              >
                album
              </span>
              <h2 className="font-display text-display-lg-mobile sm:text-display-lg uppercase text-light-on-surface dark:text-dark-on-surface">
                DROP AUDIO TO PRESS ONTO TP-V1
              </h2>
              <p className="font-label text-label-sm sm:text-label-md uppercase text-metadata dark:text-dark-on-surface-muted">
                SUPPORTS MULTIPLE .MP3 / .WAV FILES · AUTO-QUEUE &amp; CUE
              </p>
            </div>

            <div className="w-full h-[2px] bg-primary" aria-hidden="true" />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

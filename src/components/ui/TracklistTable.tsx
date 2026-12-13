import {
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import { motion } from 'framer-motion';
import { formatTime, useTurntableStore } from '../../store/useTurntableStore';
import { exportPressingCard } from '../../utils/PressingCardExporter';
import { ScrambleText } from './ScrambleText';

export function TracklistTable() {
  const tracks = useTurntableStore((s) => s.tracks);
  const activeTrackIdx = useTurntableStore((s) => s.activeTrackIdx);
  const deckPhase = useTurntableStore((s) => s.deckPhase);
  const selectTrack = useTurntableStore((s) => s.selectTrack);
  const loadLocalFiles = useTurntableStore((s) => s.loadLocalFiles);
  const removeLocalTrack = useTurntableStore((s) => s.removeLocalTrack);

  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const dropInputRef = useRef<HTMLInputElement>(null);

  const localTracksCount = tracks.filter((t) => t.source === 'local').length;
  const archiveCount = tracks.length - localTracksCount;

  const handleRowKeyDown = (e: KeyboardEvent<HTMLTableRowElement>, idx: number) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      selectTrack(idx);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(true);
  };

  const handleDragLeave = () => {
    setIsDraggingFile(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      loadLocalFiles(e.dataTransfer.files);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    loadLocalFiles(files);
    e.target.value = '';
  };

  const handleRemoveClick = (e: MouseEvent<HTMLButtonElement>, trackId: string) => {
    e.stopPropagation();
    removeLocalTrack(trackId);
  };

  const isLivePlaying = deckPhase === 'PLAYING' || deckPhase === 'CUEING';
  const countSummary =
    localTracksCount > 0
      ? `${archiveCount} ARCHIVE + ${localTracksCount} LOCAL // CLICK ROW TO CUE`
      : `${tracks.length} TEST PRESSINGS // CLICK ROW TO CUE`;

  return (
    <section id="archive" className="section-contain scroll-mt-[64px] bg-light-surface dark:bg-dark-surface">
      <div className="px-gutter-md sm:px-gutter-xl py-gutter-lg border-b border-light-border dark:border-dark-border flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex flex-wrap items-center gap-gutter-md">
          <h2 className="font-headline text-headline-md uppercase text-light-on-surface dark:text-dark-on-surface">
            VINYL ARCHIVE
          </h2>
          <span className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted tabular-nums">
            <ScrambleText text={countSummary} trigger="hover-view" durationMs={300} />
          </span>
        </div>

        <button
          id="btn-archive-export-card"
          type="button"
          onClick={() => void exportPressingCard()}
          className="group chamfer-cta relative overflow-hidden min-h-[44px] px-gutter-md bg-obsidian text-on-obsidian inline-flex items-center justify-center gap-1.5 uppercase focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span className="kinetic-curtain bg-primary" aria-hidden="true" />
          <span className="roll-slot relative z-10 h-[16px] font-label text-label-sm whitespace-nowrap">
            <span className="roll-primary">EXPORT CARD ↗</span>
            <span className="roll-secondary text-on-primary" aria-hidden="true">
              EXPORT CARD ↗
            </span>
          </span>
        </button>
      </div>

      <div className="w-full overflow-x-auto bg-light-surface-card dark:bg-dark-surface-card">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface">
              <th
                scope="col"
                className="py-gutter-md px-gutter-md sm:px-gutter-xl font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted w-20 sm:w-28"
              >
                IDX
              </th>
              <th
                scope="col"
                className="py-gutter-md px-gutter-sm sm:px-gutter-lg font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted"
              >
                TRACK TITLE
              </th>
              <th
                scope="col"
                className="hidden sm:table-cell py-gutter-md px-gutter-lg font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted"
              >
                BPM / RPM
              </th>
              <th
                scope="col"
                className="py-gutter-md px-gutter-md sm:px-gutter-xl font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted text-right w-32 sm:w-44"
              >
                DURATION
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-light-border dark:divide-dark-border">
            {tracks.map((track, idx) => {
              const isActive = idx === activeTrackIdx;
              const isLocal = track.source === 'local';
              const idxLabel = isLocal
                ? `L${String(idx - archiveCount + 1).padStart(2, '0')}`
                : String(idx + 1).padStart(2, '0');

              return (
                <motion.tr
                  key={track.id}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{
                    duration: 0.3,
                    delay: Math.min(idx, 5) * 0.05,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  tabIndex={0}
                  role="button"
                  aria-pressed={isActive}
                  onClick={() => selectTrack(idx)}
                  onKeyDown={(e) => handleRowKeyDown(e, idx)}
                  className={`group min-h-[64px] h-[64px] cursor-pointer transition-colors duration-camera-orbit focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary ${
                    isActive
                      ? 'bg-obsidian text-on-obsidian'
                      : 'bg-light-surface-card dark:bg-dark-surface-card text-light-on-surface-card dark:text-dark-on-surface-card hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted'
                  }`}
                >
                  <td
                    className={`relative px-gutter-md sm:px-gutter-xl font-label text-label-md tabular-nums ${
                      isActive ? '' : 'text-metadata dark:text-dark-on-surface-muted'
                    }`}
                  >
                    <span
                      className={`pointer-events-none absolute left-0 top-0 bottom-0 w-[3px] bg-primary transition-transform duration-200 ease-camera-orbit origin-bottom ${
                        isActive ? 'scale-y-100' : 'scale-y-0 group-hover:scale-y-100'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="inline-flex items-center gap-gutter-sm">
                      {isActive ? (
                        <span
                          className="inline-flex items-end gap-[2px] w-3.5 h-3.5 shrink-0"
                          aria-hidden="true"
                        >
                          <span
                            className={`w-[3px] bg-primary ${
                              isLivePlaying ? 'h-full eq-bar-1' : 'h-[4px]'
                            }`}
                          />
                          <span
                            className={`w-[3px] bg-primary ${
                              isLivePlaying ? 'h-full eq-bar-2' : 'h-[7px]'
                            }`}
                          />
                          <span
                            className={`w-[3px] bg-primary ${
                              isLivePlaying ? 'h-full eq-bar-3' : 'h-[5px]'
                            }`}
                          />
                        </span>
                      ) : (
                        <span
                          className="w-3.5 h-2 inline-flex items-center justify-center shrink-0"
                          aria-hidden="true"
                        >
                          <span className="w-1.5 h-1.5 bg-transparent group-hover:bg-primary transition-colors duration-switch-snap" />
                        </span>
                      )}
                      {idxLabel}
                    </span>
                  </td>

                  <td className="px-gutter-sm sm:px-gutter-lg font-body text-body-md">
                    <div className="flex flex-col transition-transform duration-[220ms] ease-camera-orbit group-hover:translate-x-[6px]">
                      <span className="truncate max-w-[165px] sm:max-w-none">{track.title}</span>
                      <span
                        className={`sm:hidden font-label text-label-sm uppercase tabular-nums ${
                          isActive
                            ? 'text-secondary'
                            : 'text-metadata dark:text-dark-on-surface-muted'
                        }`}
                      >
                        {isLocal ? `LOCAL // ${track.rpm} RPM` : `${track.bpm} BPM // ${track.rpm} RPM`}
                      </span>
                    </div>
                  </td>

                  <td
                    className={`hidden sm:table-cell px-gutter-lg font-label text-label-md uppercase tabular-nums ${
                      isActive
                        ? 'text-secondary'
                        : 'text-metadata dark:text-dark-on-surface-muted'
                    }`}
                  >
                    {isLocal
                      ? `LOCAL AUDIO // ${track.rpm} RPM`
                      : `${track.bpm} BPM // ${track.rpm} RPM`}
                  </td>

                  <td
                    className={`px-gutter-md sm:px-gutter-xl font-label text-label-md tabular-nums text-right ${
                      isActive
                        ? 'text-primary'
                        : 'text-metadata dark:text-dark-on-surface-muted group-hover:text-light-on-surface dark:group-hover:text-dark-on-surface transition-colors duration-switch-snap'
                    }`}
                  >
                    <div className="inline-flex items-center justify-end gap-gutter-sm">
                      <span>{track.durationSec > 0 ? formatTime(track.durationSec) : 'LOCAL'}</span>
                      {isLocal && (
                        <button
                          type="button"
                          onClick={(e) => handleRemoveClick(e, track.id)}
                          aria-label={`Remove ${track.title} from queue`}
                          title="Remove local track"
                          className={`min-h-[36px] min-w-[36px] inline-flex items-center justify-center border transition-colors duration-switch-snap focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                            isActive
                              ? 'border-dark-border text-secondary hover:bg-primary hover:text-on-primary hover:border-primary'
                              : 'border-light-border dark:border-dark-border text-metadata dark:text-dark-on-surface-muted hover:bg-primary hover:text-on-primary hover:border-primary'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            close
                          </span>
                        </button>
                      )}
                    </div>
                  </td>
                </motion.tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Multi-File Local Audio Dropzone Bar */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`border-t border-light-border dark:border-dark-border px-gutter-md sm:px-gutter-xl py-gutter-md transition-colors duration-switch-snap flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm ${
          isDraggingFile
            ? 'bg-primary/15 border-primary'
            : 'bg-light-surface dark:bg-dark-surface'
        }`}
      >
        <div className="flex items-center gap-gutter-sm min-w-0">
          <span
            className={`w-2 h-2 inline-block shrink-0 ${
              localTracksCount > 0 || isDraggingFile ? 'bg-primary' : 'bg-metadata'
            }`}
            aria-hidden="true"
          />
          <span className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted truncate">
            {localTracksCount > 0
              ? `${localTracksCount} LOCAL PRESSING${localTracksCount > 1 ? 'S' : ''} IN QUEUE // DROP MORE .MP3 OR .WAV FILES`
              : 'LOCAL DECK EMPTY // DROP ONE OR MORE .MP3 / .WAV FILES TO PRESS QUEUE'}
          </span>
        </div>

        <input
          ref={dropInputRef}
          type="file"
          multiple
          accept="audio/*,.mp3,.wav"
          onChange={handleFileChange}
          className="hidden"
          aria-label="Browse local audio files"
        />
        <button
          type="button"
          onClick={() => dropInputRef.current?.click()}
          className="group relative overflow-hidden min-h-[44px] px-gutter-md bg-light-surface-card dark:bg-dark-surface-card text-light-on-surface-card dark:text-dark-on-surface-card border border-light-border dark:border-dark-border font-label text-label-sm uppercase focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary shrink-0"
        >
          <span className="kinetic-curtain bg-obsidian" aria-hidden="true" />
          <span className="roll-slot relative z-10 h-[16px]">
            <span className="roll-primary">
              {localTracksCount > 0 ? 'ADD AUDIO FILES ↗' : 'BROWSE LOCAL AUDIO ↗'}
            </span>
            <span className="roll-secondary text-on-obsidian" aria-hidden="true">
              {localTracksCount > 0 ? 'ADD AUDIO FILES ↗' : 'BROWSE LOCAL AUDIO ↗'}
            </span>
          </span>
        </button>
      </div>
    </section>
  );
}

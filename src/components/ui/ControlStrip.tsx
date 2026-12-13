import { useTurntableStore, type DiscFinish } from '../../store/useTurntableStore';

const FINISH_OPTIONS: DiscFinish[] = ['SILVER', 'ORANGE', 'CHARCOAL'];

export function ControlStrip() {
  const isPlaying = useTurntableStore((s) => s.isPlaying);
  const rpm = useTurntableStore((s) => s.rpm);
  const crackleOn = useTurntableStore((s) => s.crackleOn);
  const finish = useTurntableStore((s) => s.finish);
  const volume = useTurntableStore((s) => s.volume);

  const togglePlay = useTurntableStore((s) => s.togglePlay);
  const stop = useTurntableStore((s) => s.stop);
  const prevTrack = useTurntableStore((s) => s.prevTrack);
  const nextTrack = useTurntableStore((s) => s.nextTrack);
  const toggleRpm = useTurntableStore((s) => s.toggleRpm);
  const toggleCrackle = useTurntableStore((s) => s.toggleCrackle);
  const setFinish = useTurntableStore((s) => s.setFinish);
  const setVolume = useTurntableStore((s) => s.setVolume);

  const volumePercent = Math.round(volume * 100);

  return (
    <section
      id="audio-strip"
      aria-label="Hardware audio controls"
      className="scroll-mt-[64px] shrink-0 bg-light-surface-card dark:bg-dark-surface-card border-b border-light-border dark:border-dark-border grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12"
    >
      {/* Cell 1: Transport Keycaps (PREV, PLAY/PAUSE, STOP, NEXT) */}
      <div className="xl:col-span-3 p-gutter-md border-b md:border-r xl:border-b-0 border-light-border dark:border-dark-border flex items-center gap-gutter-xs sm:gap-gutter-sm relative">
        <span
          className="crosshair-corner hidden xl:block -right-[6px] -bottom-[6px] text-metadata dark:text-dark-on-surface-muted"
          aria-hidden="true"
        />
        <button
          id="btn-prev"
          type="button"
          onClick={prevTrack}
          aria-label="Previous track"
          title="Previous track (Left Arrow / [)"
          className="group relative overflow-hidden min-h-[44px] min-w-[44px] px-2 bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface border border-light-border dark:border-dark-border inline-flex items-center justify-center shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span className="kinetic-curtain bg-obsidian" aria-hidden="true" />
          <span className="roll-slot relative z-10 h-[20px]">
            <span className="roll-primary material-symbols-outlined text-[18px]" aria-hidden="true">
              skip_previous
            </span>
            <span
              className="roll-secondary material-symbols-outlined text-[18px] text-on-obsidian"
              aria-hidden="true"
            >
              skip_previous
            </span>
          </span>
        </button>

        <button
          id="btn-play"
          type="button"
          onClick={togglePlay}
          aria-pressed={isPlaying}
          className={`group relative overflow-hidden flex-1 min-h-[44px] px-2 sm:px-gutter-sm border inline-flex items-center justify-center uppercase focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
            isPlaying
              ? 'bg-primary text-on-primary border-primary'
              : 'bg-obsidian text-on-obsidian border-obsidian'
          }`}
        >
          <span
            className={`kinetic-curtain ${isPlaying ? 'bg-obsidian' : 'bg-primary'}`}
            aria-hidden="true"
          />
          <span className="roll-slot relative z-10 h-[20px] gap-gutter-xs">
            <span className="roll-primary gap-gutter-xs">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {isPlaying ? 'pause' : 'play_arrow'}
              </span>
              <span className="font-label text-label-md sm:text-label-lg">
                {isPlaying ? 'PAUSE' : 'PLAY'}
              </span>
            </span>
            <span
              className={`roll-secondary gap-gutter-xs ${
                isPlaying ? 'text-on-obsidian' : 'text-on-primary'
              }`}
              aria-hidden="true"
            >
              <span className="material-symbols-outlined text-[18px]">
                {isPlaying ? 'pause' : 'play_arrow'}
              </span>
              <span className="font-label text-label-md sm:text-label-lg">
                {isPlaying ? 'PAUSE' : 'PLAY'}
              </span>
            </span>
          </span>
        </button>

        <button
          id="btn-stop"
          type="button"
          onClick={stop}
          className="group relative overflow-hidden flex-1 min-h-[44px] px-2 sm:px-gutter-sm bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface border border-light-border dark:border-dark-border inline-flex items-center justify-center uppercase focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span className="kinetic-curtain bg-obsidian" aria-hidden="true" />
          <span className="roll-slot relative z-10 h-[20px] gap-gutter-xs">
            <span className="roll-primary gap-gutter-xs">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                stop
              </span>
              <span className="font-label text-label-md sm:text-label-lg">STOP</span>
            </span>
            <span className="roll-secondary gap-gutter-xs text-on-obsidian" aria-hidden="true">
              <span className="material-symbols-outlined text-[18px]">stop</span>
              <span className="font-label text-label-md sm:text-label-lg">STOP</span>
            </span>
          </span>
        </button>

        <button
          id="btn-next"
          type="button"
          onClick={nextTrack}
          aria-label="Next track"
          title="Next track (Right Arrow / ])"
          className="group relative overflow-hidden min-h-[44px] min-w-[44px] px-2 bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface border border-light-border dark:border-dark-border inline-flex items-center justify-center shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span className="kinetic-curtain bg-obsidian" aria-hidden="true" />
          <span className="roll-slot relative z-10 h-[20px]">
            <span className="roll-primary material-symbols-outlined text-[18px]" aria-hidden="true">
              skip_next
            </span>
            <span
              className="roll-secondary material-symbols-outlined text-[18px] text-on-obsidian"
              aria-hidden="true"
            >
              skip_next
            </span>
          </span>
        </button>
      </div>

      {/* Cell 2: Toggle Switches (33/45 RPM, CRACKLE ON/OFF) */}
      <div className="xl:col-span-3 p-gutter-md border-b xl:border-b-0 xl:border-r border-light-border dark:border-dark-border flex items-center justify-between gap-gutter-sm relative">
        <span
          className="crosshair-corner hidden xl:block -right-[6px] -bottom-[6px] text-metadata dark:text-dark-on-surface-muted"
          aria-hidden="true"
        />
        <button
          id="btn-rpm"
          type="button"
          onClick={toggleRpm}
          aria-pressed={rpm === 45}
          className="group relative overflow-hidden flex-1 min-h-[44px] px-gutter-sm bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface border border-light-border dark:border-dark-border inline-flex items-center justify-between gap-gutter-xs uppercase focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span
            className="kinetic-curtain bg-light-surface-muted dark:bg-dark-surface-muted"
            aria-hidden="true"
          />
          <span className="roll-slot relative z-10 h-[16px] font-label text-label-sm text-metadata dark:text-dark-on-surface-muted">
            <span className="roll-primary">RPM</span>
            <span className="roll-secondary text-light-on-surface dark:text-dark-on-surface" aria-hidden="true">
              RPM
            </span>
          </span>
          <span className="relative z-10 font-label text-label-md tabular-nums bg-obsidian text-primary px-2 py-0.5">
            {rpm}
          </span>
        </button>

        <button
          id="btn-crackle"
          type="button"
          onClick={toggleCrackle}
          aria-pressed={crackleOn}
          className="group relative overflow-hidden flex-1 min-h-[44px] px-gutter-sm bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface border border-light-border dark:border-dark-border inline-flex items-center justify-between gap-gutter-xs uppercase focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span
            className="kinetic-curtain bg-light-surface-muted dark:bg-dark-surface-muted"
            aria-hidden="true"
          />
          <span className="roll-slot relative z-10 h-[16px] font-label text-label-sm text-metadata dark:text-dark-on-surface-muted">
            <span className="roll-primary">CRACKLE</span>
            <span className="roll-secondary text-light-on-surface dark:text-dark-on-surface" aria-hidden="true">
              CRACKLE
            </span>
          </span>
          <span
            className={`relative z-10 font-label text-label-md px-2 py-0.5 transition-colors duration-switch-snap ${
              crackleOn
                ? 'bg-obsidian text-primary'
                : 'bg-light-surface-muted dark:bg-dark-surface-muted text-metadata dark:text-dark-on-surface-muted'
            }`}
          >
            {crackleOn ? 'ON' : 'OFF'}
          </span>
        </button>
      </div>

      {/* Cell 3: Vinyl Disc Finish Selector Pills */}
      <div className="xl:col-span-3 p-gutter-md border-b md:border-b-0 md:border-r border-light-border dark:border-dark-border flex items-center justify-between gap-gutter-sm relative">
        <span
          className="crosshair-corner hidden xl:block -right-[6px] -bottom-[6px] text-metadata dark:text-dark-on-surface-muted"
          aria-hidden="true"
        />
        <span className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted hidden xl:inline">
          DISC
        </span>
        <div
          className="flex-1 grid grid-cols-3 border border-light-border dark:border-dark-border divide-x divide-light-border dark:divide-dark-border"
          role="group"
          aria-label="Vinyl disc finish"
        >
          {FINISH_OPTIONS.map((option) => {
            const active = finish === option;
            return (
              <button
                key={option}
                type="button"
                aria-pressed={active}
                onClick={() => setFinish(option)}
                className={`group relative overflow-hidden min-h-[44px] px-gutter-xs inline-flex items-center justify-center font-label text-label-sm uppercase focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                  active
                    ? 'bg-obsidian text-on-obsidian'
                    : 'bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface'
                }`}
              >
                <span
                  className={`kinetic-curtain ${active ? 'bg-primary' : 'bg-obsidian'}`}
                  aria-hidden="true"
                />
                <span className="roll-slot relative z-10 h-[15px]">
                  <span className="roll-primary">{option}</span>
                  <span
                    className={`roll-secondary ${
                      active ? 'text-on-primary' : 'text-on-obsidian'
                    }`}
                    aria-hidden="true"
                  >
                    {option}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Cell 4: Precision Linear Volume Fader */}
      <div className="xl:col-span-3 p-gutter-md flex items-center gap-gutter-md">
        <label
          htmlFor="volume-fader"
          className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted whitespace-nowrap"
        >
          GAIN
        </label>
        <input
          id="volume-fader"
          type="range"
          min={0}
          max={100}
          value={volumePercent}
          onChange={(e) => setVolume(Number(e.target.value) / 100)}
          className="hw-fader flex-1 min-h-[44px] min-w-0"
          aria-label="Master output volume"
        />
        <span
          id="volume-readout"
          className="font-label text-label-md uppercase tabular-nums text-light-on-surface-card dark:text-dark-on-surface-card w-11 text-right shrink-0"
        >
          {volumePercent}%
        </span>
      </div>
    </section>
  );
}

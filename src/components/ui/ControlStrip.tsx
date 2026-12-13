import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  useTurntableStore,
  type DiscFinish,
  type EqBand,
} from '../../store/useTurntableStore';
import { ConfiguratorDrawer } from './ConfiguratorDrawer';

const FINISH_OPTIONS: { id: DiscFinish; label: string }[] = [
  { id: 'SILVER', label: 'SLV' },
  { id: 'ORANGE', label: 'ORG' },
  { id: 'CHARCOAL', label: 'CHR' },
  { id: 'CLEAR', label: 'CLR' },
  { id: 'SPLATTER', label: 'SPLT' },
];

const EQ_BANDS: { key: EqBand; label: string; freq: string }[] = [
  { key: 'low', label: 'LOW', freq: '120 HZ' },
  { key: 'mid', label: 'MID', freq: '1.2 KHZ' },
  { key: 'high', label: 'HIGH', freq: '6.5 KHZ' },
];

function formatDb(val: number): string {
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(1)} dB`;
}

export function ControlStrip() {
  const isPlaying = useTurntableStore((s) => s.isPlaying);
  const rpm = useTurntableStore((s) => s.rpm);
  const crackleOn = useTurntableStore((s) => s.crackleOn);
  const finish = useTurntableStore((s) => s.finish);
  const volume = useTurntableStore((s) => s.volume);
  const eq = useTurntableStore((s) => s.eq);
  const chassisColor = useTurntableStore((s) => s.chassisColor);
  const dustCoverInstalled = useTurntableStore((s) => s.dustCoverInstalled);
  const activeModule = useTurntableStore((s) => s.activeModule);

  const togglePlay = useTurntableStore((s) => s.togglePlay);
  const stop = useTurntableStore((s) => s.stop);
  const prevTrack = useTurntableStore((s) => s.prevTrack);
  const nextTrack = useTurntableStore((s) => s.nextTrack);
  const toggleRpm = useTurntableStore((s) => s.toggleRpm);
  const toggleCrackle = useTurntableStore((s) => s.toggleCrackle);
  const setFinish = useTurntableStore((s) => s.setFinish);
  const setVolume = useTurntableStore((s) => s.setVolume);
  const setEqBand = useTurntableStore((s) => s.setEqBand);
  const resetEq = useTurntableStore((s) => s.resetEq);

  const [eqOpen, setEqOpen] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);

  const volumePercent = Math.round(volume * 100);
  const isEqActive = eq.low !== 0 || eq.mid !== 0 || eq.high !== 0;
  const isConfigActive =
    chassisColor !== 'SILVER' || dustCoverInstalled || activeModule !== 'NONE';

  const handleToggleEq = () => {
    setEqOpen((prev) => {
      if (!prev) setConfigOpen(false);
      return !prev;
    });
  };

  const handleToggleConfig = () => {
    setConfigOpen((prev) => {
      if (!prev) setEqOpen(false);
      return !prev;
    });
  };

  return (
    <section
      id="audio-strip"
      aria-label="Hardware audio controls"
      className="scroll-mt-[64px] shrink-0 bg-light-surface-card dark:bg-dark-surface-card border-b border-light-border dark:border-dark-border flex flex-col"
    >
      {/* Primary Docked Hardware Rail */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12">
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
              <span
                className="roll-secondary text-light-on-surface dark:text-dark-on-surface"
                aria-hidden="true"
              >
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
              <span
                className="roll-secondary text-light-on-surface dark:text-dark-on-surface"
                aria-hidden="true"
              >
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

        {/* Cell 3: Vinyl Disc Finish Selector Pills (triggers Physical Vinyl Swap) */}
        <div className="xl:col-span-3 p-gutter-md border-b md:border-b-0 md:border-r border-light-border dark:border-dark-border flex items-center justify-between gap-gutter-sm relative">
          <span
            className="crosshair-corner hidden xl:block -right-[6px] -bottom-[6px] text-metadata dark:text-dark-on-surface-muted"
            aria-hidden="true"
          />
          <span className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted hidden xl:inline">
            DISC
          </span>
          <div
            className="flex-1 grid grid-cols-5 border border-light-border dark:border-dark-border divide-x divide-light-border dark:divide-dark-border"
            role="group"
            aria-label="Vinyl disc finish"
          >
            {FINISH_OPTIONS.map((option) => {
              const active = finish === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  title={`${option.id} Pressing`}
                  aria-label={`${option.id} pressing finish`}
                  aria-pressed={active}
                  onClick={() => setFinish(option.id)}
                  className={`group relative overflow-hidden min-h-[44px] px-1 inline-flex items-center justify-center font-label text-[10px] sm:text-label-sm uppercase focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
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
                    <span className="roll-primary">{option.label}</span>
                    <span
                      className={`roll-secondary ${
                        active ? 'text-on-primary' : 'text-on-obsidian'
                      }`}
                      aria-hidden="true"
                    >
                      {option.label}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Cell 4: Precision Linear Volume Fader + Collapsible DSP EQ Toggle */}
        <div className="xl:col-span-3 p-gutter-md flex items-center gap-gutter-sm">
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
            className="font-label text-label-md uppercase tabular-nums text-light-on-surface-card dark:text-dark-on-surface-card w-10 text-right shrink-0"
          >
            {volumePercent}%
          </span>

          <button
            id="btn-eq-toggle"
            type="button"
            onClick={handleToggleEq}
            aria-expanded={eqOpen}
            aria-controls="dsp-eq-drawer"
            className={`group relative overflow-hidden min-h-[44px] px-2 border inline-flex items-center justify-center gap-1 uppercase shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
              eqOpen
                ? 'bg-obsidian text-on-obsidian border-obsidian'
                : 'bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface border-light-border dark:border-dark-border'
            }`}
          >
            <span
              className={`kinetic-curtain ${eqOpen ? 'bg-primary' : 'bg-obsidian'}`}
              aria-hidden="true"
            />
            <span
              className={`relative z-10 w-1.5 h-1.5 inline-block shrink-0 ${
                isEqActive || eqOpen ? 'bg-primary group-hover:bg-on-primary' : 'bg-metadata'
              }`}
              aria-hidden="true"
            />
            <span className="roll-slot relative z-10 h-[15px] font-label text-label-sm">
              <span className="roll-primary">EQ</span>
              <span
                className={`roll-secondary ${eqOpen ? 'text-on-primary' : 'text-on-obsidian'}`}
                aria-hidden="true"
              >
                EQ
              </span>
            </span>
          </button>

          <button
            id="btn-config-toggle"
            type="button"
            onClick={handleToggleConfig}
            aria-expanded={configOpen}
            aria-controls="hardware-config-drawer"
            className={`group relative overflow-hidden min-h-[44px] px-2.5 border inline-flex items-center justify-center gap-1.5 uppercase shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
              configOpen
                ? 'bg-primary text-on-primary border-primary'
                : 'bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface border-light-border dark:border-dark-border'
            }`}
          >
            <span
              className={`kinetic-curtain ${configOpen ? 'bg-obsidian' : 'bg-obsidian'}`}
              aria-hidden="true"
            />
            <span
              className={`relative z-10 w-1.5 h-1.5 inline-block shrink-0 ${
                configOpen
                  ? 'bg-on-primary group-hover:bg-primary'
                  : isConfigActive
                    ? 'bg-primary'
                    : 'bg-metadata'
              }`}
              aria-hidden="true"
            />
            <span className="roll-slot relative z-10 h-[15px] font-label text-label-sm">
              <span className="roll-primary">CONFIG</span>
              <span
                className={`roll-secondary ${configOpen ? 'text-primary' : 'text-on-obsidian'}`}
                aria-hidden="true"
              >
                CONFIG
              </span>
            </span>
          </button>
        </div>
      </div>

      {/* Collapsible Swiss-Industrial Modular Hardware Configurator Drawer */}
      <ConfiguratorDrawer open={configOpen} />

      {/* Collapsible 3-Band Analog Equalizer Drawer */}
      <AnimatePresence initial={false}>
        {eqOpen && (
          <motion.div
            id="dsp-eq-drawer"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden border-t border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12">
              {EQ_BANDS.map((band) => {
                const val = eq[band.key];
                const isModified = val !== 0;

                return (
                  <div
                    key={band.key}
                    className="xl:col-span-3 px-gutter-md py-gutter-sm border-b xl:border-b-0 md:border-r border-light-border dark:border-dark-border flex items-center gap-gutter-sm"
                  >
                    <div className="flex flex-col shrink-0 w-14">
                      <label
                        htmlFor={`eq-${band.key}`}
                        className="font-label text-label-sm uppercase text-light-on-surface dark:text-dark-on-surface"
                      >
                        {band.label}
                      </label>
                      <span className="font-label text-[10px] uppercase text-metadata dark:text-dark-on-surface-muted tabular-nums">
                        {band.freq}
                      </span>
                    </div>

                    <div className="relative flex-1 flex items-center min-w-0">
                      {/* Precision 0 dB center notch tick */}
                      <span
                        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[1px] h-3.5 bg-metadata/60 z-0"
                        aria-hidden="true"
                      />
                      <input
                        id={`eq-${band.key}`}
                        type="range"
                        min={-12}
                        max={12}
                        step={0.5}
                        value={val}
                        onChange={(e) => setEqBand(band.key, Number(e.target.value))}
                        className="hw-fader relative z-10 w-full min-h-[44px]"
                        aria-label={`${band.label} equalizer band (${band.freq})`}
                      />
                    </div>

                    <span
                      className={`font-label text-label-sm uppercase tabular-nums w-16 text-right shrink-0 ${
                        isModified
                          ? 'text-primary'
                          : 'text-metadata dark:text-dark-on-surface-muted'
                      }`}
                    >
                      {formatDb(val)}
                    </span>
                  </div>
                );
              })}

              {/* EQ Status & One-Click FLAT Reset */}
              <div className="xl:col-span-3 px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm">
                <div className="flex flex-col min-w-0">
                  <span className="font-label text-label-sm uppercase text-light-on-surface dark:text-dark-on-surface truncate">
                    3-BAND ANALOG EQ
                  </span>
                  <span className="font-label text-[10px] uppercase text-metadata dark:text-dark-on-surface-muted">
                    {isEqActive ? 'CUSTOM CURVE ACTIVE' : 'UNITY // 0.0 dB FLAT'}
                  </span>
                </div>

                <button
                  id="btn-eq-flat"
                  type="button"
                  onClick={resetEq}
                  className="group relative overflow-hidden min-h-[44px] px-gutter-md bg-light-surface-card dark:bg-dark-surface-card text-light-on-surface-card dark:text-dark-on-surface-card border border-light-border dark:border-dark-border font-label text-label-sm uppercase shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <span className="kinetic-curtain bg-obsidian" aria-hidden="true" />
                  <span className="roll-slot relative z-10 h-[15px]">
                    <span className="roll-primary">FLAT</span>
                    <span className="roll-secondary text-on-obsidian" aria-hidden="true">
                      FLAT
                    </span>
                  </span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

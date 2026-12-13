import { AnimatePresence, motion } from 'framer-motion';
import {
  useTurntableStore,
  type ActiveModule,
  type ChassisColor,
} from '../../store/useTurntableStore';

const CHASSIS_OPTIONS: { id: ChassisColor; label: string; swatch: string }[] = [
  { id: 'SILVER', label: 'RAW SILVER', swatch: '#E5E6E4' },
  { id: 'OBSIDIAN', label: 'OBSIDIAN', swatch: '#1A1C20' },
  { id: 'ORANGE', label: 'SAFETY ORANGE', swatch: '#FF4D1A' },
];

const MODULE_OPTIONS: { id: ActiveModule; label: string; shortLabel: string }[] = [
  { id: 'NONE', label: 'NONE', shortLabel: 'NONE' },
  { id: 'TP_P1_TUBE', label: 'TP-P1 TUBE PREAMP', shortLabel: 'TP-P1 TUBE' },
  { id: 'TP_S1_MONITOR', label: 'TP-S1 MONITOR', shortLabel: 'TP-S1 MON' },
];

interface ConfiguratorDrawerProps {
  open: boolean;
}

/**
 * Swiss-industrial 1px-bordered Modular Hardware Configurator Drawer.
 * Live controls for 6061 chassis colorway, hinged acrylic dust cover, and magnetic side dock DSP.
 */
export function ConfiguratorDrawer({ open }: ConfiguratorDrawerProps) {
  const chassisColor = useTurntableStore((s) => s.chassisColor);
  const dustCoverInstalled = useTurntableStore((s) => s.dustCoverInstalled);
  const dustCoverOpen = useTurntableStore((s) => s.dustCoverOpen);
  const activeModule = useTurntableStore((s) => s.activeModule);

  const setChassisColor = useTurntableStore((s) => s.setChassisColor);
  const setDustCoverInstalled = useTurntableStore((s) => s.setDustCoverInstalled);
  const toggleDustCoverOpen = useTurntableStore((s) => s.toggleDustCoverOpen);
  const setActiveModule = useTurntableStore((s) => s.setActiveModule);

  const dspStatusText =
    activeModule === 'TP_P1_TUBE'
      ? 'TUBE HARMONICS ACTIVE // +1.5dB 250HZ'
      : activeModule === 'TP_S1_MONITOR'
        ? 'NEARFIELD DSP ACTIVE // 85HZ HPF +3.2KHZ'
        : 'TRANSPARENT BYPASS // NO SIDE MODULE';

  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          id="hardware-config-drawer"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="overflow-hidden border-t border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-light-border dark:divide-dark-border">
            {/* Column 1: 6061 Billet Chassis Colorway */}
            <div className="lg:col-span-4 px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs relative">
              <span
                className="crosshair-corner hidden lg:block -right-[6px] -top-[6px] text-metadata dark:text-dark-on-surface-muted"
                aria-hidden="true"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-[10px] tracking-[0.12em] uppercase text-metadata dark:text-dark-on-surface-muted">
                  CHASSIS FINISH
                </span>
                <span className="font-label text-[10px] tracking-[0.12em] uppercase text-primary">
                  6061-T6 CNC
                </span>
              </div>

              <div
                className="grid grid-cols-3 border border-light-border dark:border-dark-border divide-x divide-light-border dark:divide-dark-border"
                role="group"
                aria-label="Chassis colorway"
              >
                {CHASSIS_OPTIONS.map((opt) => {
                  const active = chassisColor === opt.id;
                  return (
                    <button
                      key={opt.id}
                      id={`btn-chassis-${opt.id.toLowerCase()}`}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setChassisColor(opt.id)}
                      className={`group relative overflow-hidden min-h-[44px] px-2 inline-flex items-center justify-center gap-1.5 font-label text-[10px] tracking-[0.08em] uppercase focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                        active
                          ? 'bg-obsidian text-on-obsidian'
                          : 'bg-light-surface-card dark:bg-dark-surface-card text-light-on-surface-card dark:text-dark-on-surface-card hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 border border-black/30 dark:border-white/30 shrink-0"
                        style={{ backgroundColor: opt.swatch }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Column 2: Hinged Acrylic Dust Cover */}
            <div className="lg:col-span-3 px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs relative">
              <span
                className="crosshair-corner hidden lg:block -right-[6px] -top-[6px] text-metadata dark:text-dark-on-surface-muted"
                aria-hidden="true"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-[10px] tracking-[0.12em] uppercase text-metadata dark:text-dark-on-surface-muted">
                  DUST COVER
                </span>
                <span className="font-label text-[10px] tracking-[0.12em] uppercase text-metadata dark:text-dark-on-surface-muted tabular-nums">
                  {dustCoverInstalled ? (dustCoverOpen ? 'OPEN 58°' : 'CLOSED 0°') : 'DETACHED'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-gutter-xs">
                <div
                  className="grid grid-cols-2 border border-light-border dark:border-dark-border divide-x divide-light-border dark:divide-dark-border"
                  role="group"
                  aria-label="Dust cover mount state"
                >
                  <button
                    id="btn-cover-off"
                    type="button"
                    aria-pressed={!dustCoverInstalled}
                    onClick={() => setDustCoverInstalled(false)}
                    className={`min-h-[44px] font-label text-[10px] tracking-[0.08em] uppercase transition-colors ${
                      !dustCoverInstalled
                        ? 'bg-obsidian text-on-obsidian'
                        : 'bg-light-surface-card dark:bg-dark-surface-card text-metadata dark:text-dark-on-surface-muted hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    OFF
                  </button>
                  <button
                    id="btn-cover-on"
                    type="button"
                    aria-pressed={dustCoverInstalled}
                    onClick={() => setDustCoverInstalled(true)}
                    className={`min-h-[44px] font-label text-[10px] tracking-[0.08em] uppercase transition-colors ${
                      dustCoverInstalled
                        ? 'bg-obsidian text-primary'
                        : 'bg-light-surface-card dark:bg-dark-surface-card text-metadata dark:text-dark-on-surface-muted hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    ON
                  </button>
                </div>

                <button
                  id="btn-cover-hinge"
                  type="button"
                  aria-pressed={dustCoverInstalled && dustCoverOpen}
                  onClick={toggleDustCoverOpen}
                  className={`min-h-[44px] px-2 border font-label text-[10px] tracking-[0.08em] uppercase transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                    dustCoverInstalled && dustCoverOpen
                      ? 'bg-primary text-on-primary border-primary'
                      : 'bg-light-surface-card dark:bg-dark-surface-card text-light-on-surface-card dark:text-dark-on-surface-card border-light-border dark:border-dark-border hover:bg-obsidian hover:text-on-obsidian'
                  }`}
                >
                  {dustCoverInstalled && dustCoverOpen ? 'CLOSE (D)' : 'OPEN (D)'}
                </button>
              </div>
            </div>

            {/* Column 3: Magnetic Right-Dock Side Extension + Live DSP Status */}
            <div className="lg:col-span-5 px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-label text-[10px] tracking-[0.12em] uppercase text-metadata dark:text-dark-on-surface-muted">
                  MAGNETIC DOCK
                </span>
                <span
                  id="module-dsp-status"
                  className={`font-label text-[10px] tracking-[0.1em] uppercase inline-flex items-center gap-1.5 ${
                    activeModule !== 'NONE'
                      ? 'text-primary'
                      : 'text-metadata dark:text-dark-on-surface-muted'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 inline-block ${
                      activeModule !== 'NONE' ? 'bg-primary status-pulse' : 'bg-metadata'
                    }`}
                    aria-hidden="true"
                  />
                  {dspStatusText}
                </span>
              </div>

              <div
                className="grid grid-cols-3 border border-light-border dark:border-dark-border divide-x divide-light-border dark:divide-dark-border"
                role="group"
                aria-label="Magnetic side module dock"
              >
                {MODULE_OPTIONS.map((mod) => {
                  const active = activeModule === mod.id;
                  return (
                    <button
                      key={mod.id}
                      id={`btn-module-${mod.id.toLowerCase()}`}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setActiveModule(mod.id)}
                      className={`min-h-[44px] px-2 font-label text-[10px] tracking-[0.08em] uppercase transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                        active
                          ? mod.id === 'NONE'
                            ? 'bg-obsidian text-on-obsidian'
                            : 'bg-primary text-on-primary'
                          : 'bg-light-surface-card dark:bg-dark-surface-card text-light-on-surface-card dark:text-dark-on-surface-card hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted'
                      }`}
                    >
                      <span className="hidden xl:inline">{mod.label}</span>
                      <span className="xl:hidden">{mod.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

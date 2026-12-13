import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTurntableStore, type DiscFinish } from '../../store/useTurntableStore';
import { ScrambleText } from './ScrambleText';

type DatasheetTabId = 'audio' | 'chassis' | 'connectivity' | 'box';

interface SpecRow {
  parameter: string;
  value: string;
  notes: string;
}

const DATASHEET_TABS: { id: DatasheetTabId; label: string; rows: SpecRow[] }[] = [
  {
    id: 'audio',
    label: 'AUDIO & DRIVE',
    rows: [
      { parameter: 'DRIVE MOTOR', value: 'Coreless Direct-Drive Brushless', notes: 'Optical phase-locked quartz stator' },
      { parameter: 'ROTATION SPEEDS', value: '33.33 / 45.00 RPM', notes: 'Real 1.00× / 1.35× DSP pitch ramp' },
      { parameter: 'WOW & FLUTTER', value: '0.03% WRMS', notes: 'Measured at 3 kHz test tone' },
      { parameter: 'STARTING TORQUE', value: '4.5 KG·CM', notes: 'Full platter lock in < 0.55 s' },
      { parameter: 'RIAA PRE-AMP STAGE', value: '+3.0 dB @ 150 HZ · LPF 13.8 KHZ', notes: 'Native 32-bit float Web Audio DSP' },
      { parameter: '3-BAND ANALOG EQ', value: '120 HZ / 1.2 KHZ / 6.5 KHZ', notes: '-12.0 dB to +12.0 dB, 25ms zero-pop ramp' },
      { parameter: 'SPECTRUM ANALYSER', value: '16-BAND LOGARITHMIC FFT', notes: '256-pt window, 60 FPS OLED bus' },
      { parameter: 'TRACKING FORCE', value: '1.80 G CALIBRATED', notes: '2-stage hydraulic lift & rest clamp' },
    ],
  },
  {
    id: 'chassis',
    label: 'CHASSIS & MATERIALS',
    rows: [
      { parameter: 'ARCHITECTURE', value: 'Decoupled Two-Part Modular', notes: '6.50 mm air-gap seam + stainless pins' },
      { parameter: 'BILLET ALLOY', value: 'CNC 6061-T6 Aerospace Aluminum', notes: '±0.02 mm machining tolerance' },
      { parameter: 'SURFACE TREATMENT', value: 'Bead-Blasted Clear Anodized', notes: 'Safety-Orange (#FF4D1A) trim rails' },
      { parameter: 'ISOLATION FEET', value: '4× Viscoelastic Sorbothane', notes: 'Sub-20 Hz acoustic floor cutoff' },
      { parameter: 'PLATTER PRESSINGS', value: 'SILVER / ORANGE / CHARCOAL', notes: 'Anisotropic micro-grooved 180g finish' },
      { parameter: 'CONTROL HARDWARE', value: 'Recessed Mechanical Keycaps', notes: '1.3 mm travel + chrome bat toggles' },
      { parameter: 'TOTAL MASS', value: '4.20 KG (9.26 LBS)', notes: 'High-inertia damped assembly' },
      { parameter: 'DIMENSIONS (W×D×H)', value: '460 × 320 × 42 MM', notes: 'Excluding tonearm turret clearance' },
    ],
  },
  {
    id: 'connectivity',
    label: 'CONNECTIVITY & I/O',
    rows: [
      { parameter: 'ANALOG LINE OUT', value: '6.35 MM BALANCED TRS', notes: 'Side-recessed right I/O bay' },
      { parameter: 'DIGITAL / POWER BUS', value: 'USB-C AUDIO + 24V DC', notes: '32-bit / 96 kHz class-compliant DSP' },
      { parameter: 'LOCAL AUDIO INGEST', value: 'MULTI-FILE .MP3 / .WAV QUEUE', notes: 'Global drag-and-drop + auto-advance' },
      { parameter: 'OLED INSTRUMENT', value: '128×64 HIGH-CONTRAST MATRIX', notes: 'Dual AUDIO FFT & FOCUS Pomodoro modes' },
      { parameter: 'STATE MEMORY', value: 'NON-VOLATILE PREFERENCES', notes: 'Theme, finish, EQ, gain & camera preset' },
      { parameter: '3D ASSET PIPELINE', value: 'DRACO .GLB ADAPTER READY', notes: 'Drop-in public/models/tp-v1.glb support' },
    ],
  },
  {
    id: 'box',
    label: 'IN THE BOX',
    rows: [
      { parameter: '01 // MODULE A', value: 'TP-V1 Direct-Drive Platter Deck', notes: 'Pre-calibrated tonearm & #FF4D1A cartridge' },
      { parameter: '02 // MODULE B', value: 'Decoupled OLED Control Console', notes: 'Linear gain fader + tactile switch matrix' },
      { parameter: '03 // RECORD CLAMP', value: 'Machined 6061 Aluminum Puck', notes: 'Safety-orange anodized index ring' },
      { parameter: '04 // TEST PRESSINGS', value: '3× Studio Reference Vinyl Discs', notes: 'Silver, Safety Orange & Charcoal finishes' },
      { parameter: '05 // INTERLOCK KIT', value: 'Stainless Dowel Pins + Hex Key', notes: 'Precision Torx calibration driver' },
      { parameter: '06 // DOCUMENTATION', value: 'Zurich Lab-09 Serialized Certificate', notes: 'Individual wow/flutter calibration chart' },
    ],
  },
];

const FINISH_OPTIONS: DiscFinish[] = ['SILVER', 'ORANGE', 'CHARCOAL'];

function buildDatasheetMarkdown(): string {
  const lines: string[] = [
    '# TP-V1 // LABS — TECHNICAL DATASHEET (REV 2.4 · V3.0)',
    'Modular Direct-Drive Vinyl Turntable & Web Audio DSP Instrument',
    'Engineering Lab: 47.3769° N, 8.5417° E // Zurich (LAB-09)',
    '',
  ];

  DATASHEET_TABS.forEach((tab) => {
    lines.push(`## ${tab.label}`);
    lines.push('| PARAMETER | SPECIFICATION | ENGINEERING NOTES |');
    lines.push('| :--- | :--- | :--- |');
    tab.rows.forEach((row) => {
      lines.push(`| ${row.parameter} | ${row.value} | ${row.notes} |`);
    });
    lines.push('');
  });

  lines.push('---');
  lines.push('Generated client-side by TP-V1 LABS Interactive Showcase.');
  return lines.join('\n');
}

export function DatasheetSection() {
  const currentFinish = useTurntableStore((s) => s.finish);
  const [activeTab, setActiveTab] = useState<DatasheetTabId>('audio');
  const [modalOpen, setModalOpen] = useState(false);
  const [reserveFinish, setReserveFinish] = useState<DiscFinish>(currentFinish);
  const [email, setEmail] = useState('');
  const [studioName, setStudioName] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [copiedSerial, setCopiedSerial] = useState(false);

  const activeData = DATASHEET_TABS.find((t) => t.id === activeTab) ?? DATASHEET_TABS[0];

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  const handleOpenModal = () => {
    setReserveFinish(currentFinish);
    setConfirmed(false);
    setCopiedSerial(false);
    setModalOpen(true);
  };

  const handleDownloadDatasheet = () => {
    const content = buildDatasheetMarkdown();
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'TP-V1_Technical_Datasheet_v3.0.md';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSubmitReservation = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setConfirmed(true);
  };

  const handleCopySerial = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(`TP-V1 // UNIT #0042 (${reserveFinish})`);
      setCopiedSerial(true);
      window.setTimeout(() => setCopiedSerial(false), 1800);
    }
  };

  return (
    <>
      <section
        id="datasheet"
        aria-label="Full technical datasheet and Batch-01 hardware reservation"
        className="section-contain scroll-mt-[64px] border-b border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface"
      >
      {/* Section Header */}
      <div className="px-gutter-md sm:px-gutter-xl py-gutter-lg border-b border-light-border dark:border-dark-border flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <span className="font-label text-label-sm uppercase bg-obsidian text-primary px-1.5 py-0.5">
            [05 // DATASHEET]
          </span>
          <h2 className="font-headline text-headline-md uppercase text-light-on-surface dark:text-dark-on-surface">
            TECHNICAL SPECIFICATIONS
          </h2>
        </div>
        <span className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted tabular-nums">
          <ScrambleText text="FULL SPECIFICATION MATRIX // REV 2.4" trigger="hover-view" durationMs={280} />
        </span>
      </div>

      {/* Tabbed Navigation Bar with Framer Motion layoutId sliding indicator */}
      <div
        role="tablist"
        aria-label="Technical specification categories"
        className="grid grid-cols-2 lg:grid-cols-4 border-b border-light-border dark:border-dark-border bg-light-surface-card dark:bg-dark-surface-card divide-x divide-y lg:divide-y-0 divide-light-border dark:divide-dark-border"
      >
        {DATASHEET_TABS.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={`datasheet-panel-${tab.id}`}
              id={`datasheet-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`relative min-h-[52px] px-gutter-md font-label text-label-sm sm:text-label-md uppercase transition-colors duration-switch-snap focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary ${
                isActive
                  ? 'bg-obsidian text-on-obsidian'
                  : 'text-metadata dark:text-dark-on-surface-muted hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              <span>{tab.label}</span>
              {isActive && (
                <motion.span
                  layoutId="datasheet-active-tab"
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute bottom-0 left-0 right-0 h-[3px] bg-primary"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Specification Matrix Table */}
      <div
        id={`datasheet-panel-${activeData.id}`}
        role="tabpanel"
        aria-labelledby={`datasheet-tab-${activeData.id}`}
        className="w-full overflow-x-auto bg-light-surface-card dark:bg-dark-surface-card border-b border-light-border dark:border-dark-border"
      >
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface">
              <th
                scope="col"
                className="py-gutter-sm px-gutter-md sm:px-gutter-xl font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted w-1/3"
              >
                PARAMETER
              </th>
              <th
                scope="col"
                className="py-gutter-sm px-gutter-md sm:px-gutter-lg font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted"
              >
                SPECIFICATION
              </th>
              <th
                scope="col"
                className="hidden md:table-cell py-gutter-sm px-gutter-xl font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted text-right"
              >
                ENGINEERING NOTES
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-border dark:divide-dark-border">
            {activeData.rows.map((row) => (
              <tr
                key={row.parameter}
                className="transition-colors duration-switch-snap hover:bg-light-surface-muted/60 dark:hover:bg-dark-surface-muted/50"
              >
                <td className="py-gutter-md px-gutter-md sm:px-gutter-xl font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted">
                  {row.parameter}
                </td>
                <td className="py-gutter-md px-gutter-md sm:px-gutter-lg font-label text-label-sm sm:text-label-md uppercase tabular-nums text-light-on-surface-card dark:text-dark-on-surface-card">
                  <div className="flex flex-col gap-0.5">
                    <span>{row.value}</span>
                    <span className="md:hidden font-body text-[12px] normal-case tracking-normal text-metadata dark:text-dark-on-surface-muted">
                      {row.notes}
                    </span>
                  </div>
                </td>
                <td className="hidden md:table-cell py-gutter-md px-gutter-xl font-body text-body-md text-light-on-surface-muted dark:text-dark-on-surface-muted text-right">
                  {row.notes}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Batch-01 Hardware Showcase Banner */}
      <div className="relative bg-obsidian text-on-obsidian p-gutter-lg sm:p-gutter-xl lg:py-section flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-lg">
        <span className="crosshair-corner left-3 top-3 text-primary" aria-hidden="true" />
        <span className="crosshair-corner right-3 bottom-3 text-primary" aria-hidden="true" />

        <div className="flex flex-col gap-gutter-sm max-w-[680px]">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="inline-flex items-center gap-1.5 font-label text-label-sm uppercase text-primary">
              <span className="w-2 h-2 bg-primary inline-block status-pulse" aria-hidden="true" />
              BATCH-01 // ALLOCATION OPEN
            </span>
            <span className="font-label text-label-sm uppercase text-secondary tabular-nums border border-dark-border px-2 py-0.5">
              NEXT SERIAL: TP-V1 // #0042
            </span>
          </div>

          <h3 className="font-display text-display-lg-mobile sm:text-display-lg uppercase text-on-obsidian">
            RESERVE ZURICH LAB-09 EDITION
          </h3>

          <p className="font-body text-body-md sm:text-body-lg text-secondary">
            Serialized CNC 6061-T6 billet run limited to 100 units worldwide. Lock your serialized
            chassis allocation or download the complete technical specification sheet.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm shrink-0">
          <button
            id="btn-reserve-batch"
            type="button"
            onClick={handleOpenModal}
            className="group chamfer-cta relative overflow-hidden min-h-[48px] px-gutter-lg bg-primary text-on-primary inline-flex items-center justify-center uppercase focus-visible:outline focus-visible:outline-2 focus-visible:outline-on-obsidian"
          >
            <span className="kinetic-curtain bg-on-obsidian" aria-hidden="true" />
            <span className="roll-slot relative z-10 h-[18px] font-label text-label-lg whitespace-nowrap">
              <span className="roll-primary">RESERVE BATCH-01 ↗</span>
              <span className="roll-secondary text-obsidian" aria-hidden="true">
                RESERVE BATCH-01 ↗
              </span>
            </span>
          </button>

          <button
            id="btn-download-spec"
            type="button"
            onClick={handleDownloadDatasheet}
            className="group relative overflow-hidden min-h-[48px] px-gutter-lg bg-dark-surface-card text-on-obsidian border border-dark-border inline-flex items-center justify-center uppercase focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span className="kinetic-curtain bg-primary" aria-hidden="true" />
            <span className="roll-slot relative z-10 h-[18px] font-label text-label-md whitespace-nowrap">
              <span className="roll-primary">DOWNLOAD SPEC SHEET</span>
              <span className="roll-secondary text-on-primary" aria-hidden="true">
                DOWNLOAD SPEC SHEET
              </span>
            </span>
          </button>
        </div>
      </div>
      </section>

      {/* Batch-01 Serialized Hardware Reservation Modal (outside contained section so fixed covers viewport) */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setModalOpen(false)}
            className="fixed inset-0 z-50 bg-obsidian/85 flex items-center justify-center p-gutter-md"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reserve-modal-title"
          >
            <motion.div
              initial={{ opacity: 0, y: 14, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-[520px] bg-light-surface-card dark:bg-dark-surface-card border border-primary p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-md text-light-on-surface-card dark:text-dark-on-surface-card"
            >
              <span className="crosshair-corner -left-[6px] -top-[6px] text-primary" aria-hidden="true" />
              <span className="crosshair-corner -right-[6px] -top-[6px] text-primary" aria-hidden="true" />
              <span className="crosshair-corner -left-[6px] -bottom-[6px] text-primary" aria-hidden="true" />
              <span className="crosshair-corner -right-[6px] -bottom-[6px] text-primary" aria-hidden="true" />

              <header className="flex items-center justify-between gap-gutter-sm border-b border-light-border dark:border-dark-border pb-gutter-sm">
                <span className="font-label text-label-sm uppercase bg-obsidian text-primary px-2 py-0.5 tabular-nums">
                  TP-V1 // UNIT #0042
                </span>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close reservation dialog"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center border border-light-border dark:border-dark-border hover:bg-obsidian hover:text-on-obsidian transition-colors duration-switch-snap"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    close
                  </span>
                </button>
              </header>

              {!confirmed ? (
                <form onSubmit={handleSubmitReservation} className="flex flex-col gap-gutter-md">
                  <div className="flex flex-col gap-1">
                    <h3 id="reserve-modal-title" className="font-display text-headline-md uppercase">
                      BATCH-01 HARDWARE WAITLIST
                    </h3>
                    <p className="font-body text-body-md text-light-on-surface-muted dark:text-dark-on-surface-muted">
                      Simulate your serialized TP-V1 reservation. No payment or external account required.
                    </p>
                  </div>

                  {/* Finish Selector */}
                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted">
                      PLATTER PRESSING FINISH
                    </span>
                    <div className="grid grid-cols-3 border border-light-border dark:border-dark-border divide-x divide-light-border dark:divide-dark-border">
                      {FINISH_OPTIONS.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setReserveFinish(opt)}
                          aria-pressed={reserveFinish === opt}
                          className={`min-h-[44px] font-label text-label-sm uppercase transition-colors duration-switch-snap ${
                            reserveFinish === opt
                              ? 'bg-obsidian text-primary'
                              : 'bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-gutter-xs">
                    <label
                      htmlFor="reserve-email"
                      className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted"
                    >
                      DISPATCH EMAIL *
                    </label>
                    <input
                      id="reserve-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="engineer@studio.ch"
                      className="min-h-[44px] px-gutter-md bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border font-label text-label-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-primary"
                    />
                  </div>

                  <div className="flex flex-col gap-gutter-xs">
                    <label
                      htmlFor="reserve-studio"
                      className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted"
                    >
                      ENGRAVING TAG (OPTIONAL)
                    </label>
                    <input
                      id="reserve-studio"
                      type="text"
                      maxLength={24}
                      value={studioName}
                      onChange={(e) => setStudioName(e.target.value)}
                      placeholder="STUDIO ZURICH"
                      className="min-h-[44px] px-gutter-md bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border font-label text-label-md uppercase text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-primary"
                    />
                  </div>

                  <button
                    type="submit"
                    className="chamfer-cta min-h-[48px] bg-primary text-on-primary font-label text-label-lg uppercase transition-colors duration-switch-snap hover:bg-obsidian hover:text-on-obsidian"
                  >
                    LOCK UNIT #0042 ALLOCATION ↗
                  </button>
                </form>
              ) : (
                <div className="flex flex-col gap-gutter-md py-gutter-sm">
                  <div className="bg-obsidian text-on-obsidian border border-dark-border p-gutter-md flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm uppercase text-primary">
                      [ALLOCATION LOCKED // CONFIRMED]
                    </span>
                    <p className="font-metric text-headline-md tabular-nums">
                      TP-V1 // UNIT #0042
                    </p>
                    <span className="font-label text-label-sm uppercase text-secondary">
                      FINISH: {reserveFinish}
                      {studioName.trim() ? ` · ENGRAVING: ${studioName.trim().toUpperCase()}` : ''}
                    </span>
                    <span className="font-label text-[11px] text-metadata truncate">
                      DISPATCH: {email}
                    </span>
                  </div>

                  <div className="flex items-center gap-gutter-sm">
                    <button
                      type="button"
                      onClick={handleCopySerial}
                      className="flex-1 min-h-[44px] border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface font-label text-label-sm uppercase hover:bg-obsidian hover:text-on-obsidian transition-colors duration-switch-snap"
                    >
                      {copiedSerial ? 'SERIAL COPIED ✓' : 'COPY SERIAL'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="flex-1 min-h-[44px] bg-primary text-on-primary font-label text-label-sm uppercase hover:bg-obsidian hover:text-on-obsidian transition-colors duration-switch-snap"
                    >
                      DONE
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

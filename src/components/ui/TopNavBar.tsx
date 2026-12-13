import { useRef, useState, type ChangeEvent, type MouseEvent } from 'react';
import { motion } from 'framer-motion';
import { useTurntableStore } from '../../store/useTurntableStore';
import { useScrollSpy, type NavSectionHash } from '../../hooks/useScrollSpy';
import { scrollToSection } from '../../hooks/useLenisScroll';
import { ScrambleText } from './ScrambleText';

const NAV_LINKS: { href: NavSectionHash; label: string }[] = [
  { href: '#stage', label: '01 STAGE' },
  { href: '#anatomy', label: '02 ANATOMY' },
  { href: '#specs', label: '03 SPECS' },
  { href: '#archive', label: '04 ARCHIVE' },
  { href: '#datasheet', label: '05 DATASHEET' },
];

export function TopNavBar() {
  const theme = useTurntableStore((s) => s.theme);
  const toggleTheme = useTurntableStore((s) => s.toggleTheme);
  const loadLocalFiles = useTurntableStore((s) => s.loadLocalFiles);

  const { activeHash, notifyNavClick } = useScrollSpy();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    loadLocalFiles(files);
    e.target.value = '';
  };

  const handleNavClick = (e: MouseEvent<HTMLAnchorElement>, href: NavSectionHash) => {
    e.preventDefault();
    notifyNavClick(href);
    scrollToSection(href);
    setMobileMenuOpen(false);
  };

  return (
    <header className="section-contain-style sticky top-0 z-40 w-full bg-light-surface dark:bg-dark-surface border-b border-light-border dark:border-dark-border">
      <div className="min-h-[64px] lg:h-[64px] flex items-stretch justify-between lg:grid lg:grid-cols-12">
        {/* Left Cell: Brand Wordmark + Glowing #FF4D1A Status Dot */}
        <div className="lg:col-span-3 px-gutter-md lg:px-gutter-lg lg:border-r border-light-border dark:border-dark-border flex items-center justify-between gap-gutter-sm relative min-w-0">
          <a
            href="#stage"
            onClick={(e) => handleNavClick(e, '#stage')}
            className="group min-h-[44px] inline-flex items-center gap-gutter-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary shrink-0"
          >
            <span
              id="nav-status-dot"
              className="w-2.5 h-2.5 bg-primary inline-block status-pulse shrink-0"
              aria-hidden="true"
            />
            <span className="font-display text-title-sm uppercase tracking-tight text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
              <ScrambleText text="TP-V1 // LABS" trigger="hover" durationMs={260} />
            </span>
          </a>
          <span className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted hidden xl:inline whitespace-nowrap">
            LAB-09
          </span>
          <span
            className="crosshair-corner hidden lg:block -right-[6px] -bottom-[6px] text-metadata dark:text-dark-on-surface-muted"
            aria-hidden="true"
          />
        </div>

        {/* Center Cell: Indexed Navigation Links with ScrollSpy Indicator + Vertical Roll */}
        <nav
          aria-label="Primary sections"
          className="hidden lg:flex lg:col-span-6 px-gutter-sm xl:px-gutter-lg border-r border-light-border dark:border-dark-border items-stretch justify-center gap-0.5 xl:gap-gutter-sm relative"
        >
          {NAV_LINKS.map((link) => {
            const isActive = activeHash === link.href;
            return (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => handleNavClick(e, link.href)}
                aria-current={isActive ? 'page' : undefined}
                className={`group relative min-h-[44px] px-2 xl:px-3 inline-flex items-center overflow-hidden font-label text-label-sm xl:text-label-md uppercase whitespace-nowrap transition-colors duration-switch-snap focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                  isActive
                    ? 'text-light-on-surface dark:text-dark-on-surface'
                    : 'text-metadata dark:text-dark-on-surface-muted hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                <span
                  className="kinetic-curtain bg-light-surface-muted/80 dark:bg-dark-surface-muted/80"
                  aria-hidden="true"
                />
                <span className="roll-slot relative z-10 h-[18px]">
                  <span className="roll-primary">
                    <ScrambleText text={link.label} trigger="hover" durationMs={220} />
                  </span>
                  <span className="roll-secondary text-primary" aria-hidden="true">
                    {link.label}
                  </span>
                </span>
                {isActive && (
                  <motion.span
                    layoutId="active-nav-indicator"
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-primary z-20"
                  />
                )}
              </a>
            );
          })}
          <span
            className="crosshair-corner -right-[6px] -bottom-[6px] text-metadata dark:text-dark-on-surface-muted"
            aria-hidden="true"
          />
        </nav>

        {/* Right Cell: Theme Toggle + Chamfered Kinetic Upload MP3 CTA + Mobile Drawer Trigger */}
        <div className="lg:col-span-3 px-gutter-md lg:px-gutter-lg flex items-center justify-end gap-gutter-xs sm:gap-gutter-sm shrink-0">
          <button
            id="theme-toggle-btn"
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle light or dark mode"
            className="group relative overflow-hidden min-h-[44px] min-w-[44px] bg-light-surface-card dark:bg-dark-surface-card text-light-on-surface-card dark:text-dark-on-surface-card border border-light-border dark:border-dark-border inline-flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span
              className="kinetic-curtain bg-obsidian dark:bg-light-surface"
              aria-hidden="true"
            />
            <span className="roll-slot relative z-10 h-[20px]">
              <span className="roll-primary material-symbols-outlined text-[18px]" aria-hidden="true">
                {theme === 'dark' ? 'light_mode' : 'dark_mode'}
              </span>
              <span
                className="roll-secondary material-symbols-outlined text-[18px] text-on-obsidian dark:text-obsidian"
                aria-hidden="true"
              >
                {theme === 'dark' ? 'light_mode' : 'dark_mode'}
              </span>
            </span>
          </button>

          <input
            ref={fileInputRef}
            id="mp3-file-input"
            type="file"
            multiple
            accept="audio/*,.mp3,.wav"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Upload local audio files"
          />
          <button
            id="upload-mp3-btn"
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="group chamfer-cta relative overflow-hidden min-h-[44px] px-3 sm:px-gutter-md bg-primary text-on-primary inline-flex items-center justify-center gap-gutter-xs uppercase focus-visible:outline focus-visible:outline-2 focus-visible:outline-obsidian"
          >
            <span className="kinetic-curtain bg-obsidian" aria-hidden="true" />
            <span className="roll-slot relative z-10 h-[18px] font-label text-label-md sm:text-label-lg whitespace-nowrap">
              <span className="roll-primary">
                UPLOAD<span className="hidden sm:inline"> MP3</span> ↗
              </span>
              <span className="roll-secondary text-on-obsidian" aria-hidden="true">
                UPLOAD<span className="hidden sm:inline"> MP3</span> ↗
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label="Toggle navigation menu"
            className="lg:hidden min-h-[44px] min-w-[44px] bg-light-surface-card dark:bg-dark-surface-card text-light-on-surface-card dark:text-dark-on-surface-card border border-light-border dark:border-dark-border inline-flex items-center justify-center transition-colors duration-switch-snap hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {mobileMenuOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          id="mobile-nav-drawer"
          aria-label="Mobile sections"
          className="lg:hidden border-t border-light-border dark:border-dark-border bg-light-surface-card dark:bg-dark-surface-card divide-y divide-light-border dark:divide-dark-border"
        >
          {NAV_LINKS.map((link) => {
            const isActive = activeHash === link.href;
            return (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => handleNavClick(e, link.href)}
                className={`min-h-[44px] px-gutter-md flex items-center justify-between font-label text-label-md uppercase transition-colors duration-switch-snap ${
                  isActive
                    ? 'bg-obsidian text-on-obsidian'
                    : 'text-light-on-surface-card dark:text-dark-on-surface-card hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted'
                }`}
              >
                <span className="inline-flex items-center gap-gutter-sm">
                  {isActive && <span className="w-2 h-2 bg-primary inline-block" aria-hidden="true" />}
                  {link.label}
                </span>
                <span className={isActive ? 'text-primary' : 'text-metadata dark:text-dark-on-surface-muted'}>
                  →
                </span>
              </a>
            );
          })}
          <div className="min-h-[44px] px-gutter-md flex items-center justify-between bg-light-surface dark:bg-dark-surface">
            <span className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted">
              UNIT DESIGNATION
            </span>
            <span className="font-label text-label-sm uppercase text-primary">LAB-09</span>
          </div>
        </nav>
      )}
    </header>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';

export type NavSectionHash =
  | '#stage'
  | '#anatomy'
  | '#specs'
  | '#archive'
  | '#datasheet';

const TRACKED_IDS: NavSectionHash[] = [
  '#stage',
  '#anatomy',
  '#specs',
  '#archive',
  '#datasheet',
];

/**
 * Tracks the currently active landing page section relative to the 64px sticky TopNavBar.
 */
export function useScrollSpy(): {
  activeHash: NavSectionHash;
  notifyNavClick: (hash: NavSectionHash) => void;
} {
  const [activeHash, setActiveHash] = useState<NavSectionHash>('#stage');
  const lockUntilRef = useRef(0);

  const notifyNavClick = useCallback((hash: NavSectionHash) => {
    setActiveHash(hash);
    lockUntilRef.current = performance.now() + 950;
  }, []);

  useEffect(() => {
    let rafId = 0;

    const evaluate = () => {
      rafId = 0;
      if (performance.now() < lockUntilRef.current) return;

      const scrollY = window.scrollY;
      const docHeight = document.documentElement.scrollHeight;
      const viewHeight = window.innerHeight;

      if (scrollY < 48) {
        setActiveHash('#stage');
        return;
      }

      if (scrollY + viewHeight >= docHeight - 64) {
        setActiveHash('#datasheet');
        return;
      }

      const threshold = 160;
      let current: NavSectionHash = '#stage';

      for (const hash of TRACKED_IDS) {
        const el = document.getElementById(hash.slice(1));
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= threshold) {
          current = hash;
        }
      }

      setActiveHash(current);
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(evaluate);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    evaluate();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return { activeHash, notifyNavClick };
}

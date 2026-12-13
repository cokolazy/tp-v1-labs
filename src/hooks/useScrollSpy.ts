import { useCallback, useEffect, useRef, useState } from 'react';

export type NavSectionHash = '#stage' | '#specs' | '#archive' | '#audio-strip';

const TRACKED_IDS: NavSectionHash[] = ['#stage', '#audio-strip', '#specs', '#archive'];

/**
 * Tracks the currently active page section based on scroll position relative
 * to the 64px sticky TopNavBar, plus explicit click priority for the docked audio rail.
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

      // Top of page always highlights 01 STAGE
      if (scrollY < 48) {
        setActiveHash('#stage');
        return;
      }

      // Bottom of page cleanly highlights 03 ARCHIVE
      if (scrollY + viewHeight >= docHeight - 64) {
        setActiveHash('#archive');
        return;
      }

      const threshold = 136; // 64px header + breathing band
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

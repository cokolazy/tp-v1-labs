import { useCallback, useEffect, useRef, useState } from 'react';

const GLYPHS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ//-_+';

interface ScrambleTextProps {
  text: string;
  className?: string;
  trigger?: 'hover' | 'view' | 'change' | 'hover-view';
  durationMs?: number;
  externalSignal?: number;
}

/**
 * Lightweight monospace character scramble-decode effect for Swiss-industrial telemetry.
 */
export function ScrambleText({
  text,
  className = '',
  trigger = 'view',
  durationMs = 300,
  externalSignal,
}: ScrambleTextProps) {
  const [display, setDisplay] = useState(text);
  const elRef = useRef<HTMLSpanElement>(null);
  const rafRef = useRef<number>(0);
  const prevTextRef = useRef(text);
  const hasViewedRef = useRef(false);

  const runScramble = useCallback(
    (targetText: string) => {
      if (
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        setDisplay(targetText);
        return;
      }

      cancelAnimationFrame(rafRef.current);
      const start = performance.now();
      const len = targetText.length;

      const step = (now: number) => {
        const progress = Math.min(1, (now - start) / durationMs);
        const lockedCount = Math.floor(progress * len);

        let out = '';
        for (let i = 0; i < len; i++) {
          const ch = targetText[i];
          if (ch === ' ' || ch === '/' || ch === ':' || ch === '·' || ch === '°') {
            out += ch;
          } else if (i < lockedCount) {
            out += ch;
          } else {
            out += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
          }
        }

        setDisplay(out);
        if (progress < 1) {
          rafRef.current = requestAnimationFrame(step);
        } else {
          setDisplay(targetText);
        }
      };

      rafRef.current = requestAnimationFrame(step);
    },
    [durationMs]
  );

  // Cleanup active rAF on unmount
  useEffect(() => {
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  // Scramble whenever text changes (for live telemetry / status labels)
  useEffect(() => {
    if (prevTextRef.current !== text) {
      prevTextRef.current = text;
      if (trigger === 'change') {
        runScramble(text);
      } else {
        setDisplay(text);
      }
    }
  }, [text, trigger, runScramble]);

  // Allow parent hover cards to trigger decode cleanly via counter signal
  useEffect(() => {
    if (externalSignal && externalSignal > 0) {
      runScramble(text);
    }
  }, [externalSignal, text, runScramble]);

  // Scroll-into-view decode once
  useEffect(() => {
    if (trigger !== 'view' && trigger !== 'hover-view') return;
    const node = elRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting && !hasViewedRef.current) {
          hasViewedRef.current = true;
          runScramble(text);
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [trigger, text, runScramble]);

  const handleMouseEnter = () => {
    if (trigger === 'hover' || trigger === 'hover-view') {
      runScramble(text);
    }
  };

  return (
    <span ref={elRef} onMouseEnter={handleMouseEnter} className={className}>
      {display}
    </span>
  );
}

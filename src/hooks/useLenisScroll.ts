import { useEffect } from 'react';
import Lenis from 'lenis';

let activeLenis: Lenis | null = null;

/**
 * Smoothly scrolls to a section hash using Lenis with exact 64px sticky navbar clearance.
 */
export function scrollToSection(hash: string): void {
  const id = hash.startsWith('#') ? hash.slice(1) : hash;
  const el = document.getElementById(id);
  if (!el) return;

  const offset = id === 'stage' ? -64 : -64;

  if (activeLenis) {
    activeLenis.scrollTo(el, {
      offset,
      duration: 0.9,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    });
  } else {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

/**
 * Initializes Lenis inertia scrolling across the document while keeping
 * Three.js OrbitControls wheel & pointer drag inside #turntable-canvas-slot conflict-free.
 */
export function useLenisScroll(): void {
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.4,
      prevent: (node) => {
        if (!(node instanceof Element)) return false;
        return Boolean(node.closest('#turntable-canvas-slot'));
      },
    });

    activeLenis = lenis;
    document.documentElement.classList.add('lenis');

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      document.documentElement.classList.remove('lenis');
      lenis.destroy();
      if (activeLenis === lenis) {
        activeLenis = null;
      }
    };
  }, []);
}

import { useEffect, useRef, useState } from 'react';

/** Animate a number toward its target (instant when motion is reduced). */
export function useTween(target: number, ms = 400): number {
  const [value, setValue] = useState(target);
  const from = useRef(target);
  const start = useRef(0);
  const current = useRef(target);
  useEffect(() => {
    if (document.documentElement.classList.contains('reduce-motion') || typeof requestAnimationFrame === 'undefined') {
      current.current = target;
      setValue(target);
      return;
    }
    from.current = current.current;
    start.current = performance.now();
    let raf = 0;
    const step = () => {
      const t = Math.min(1, (performance.now() - start.current) / ms);
      const eased = 1 - (1 - t) ** 3;
      current.current = from.current + (target - from.current) * eased;
      setValue(current.current);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return value;
}

export function useSystemReducedMotion(): boolean {
  const query = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const [reduced, setReduced] = useState(query?.matches ?? false);
  useEffect(() => {
    if (!query) return;
    const fn = () => setReduced(query.matches);
    query.addEventListener?.('change', fn);
    return () => query.removeEventListener?.('change', fn);
  }, [query]);
  return reduced;
}

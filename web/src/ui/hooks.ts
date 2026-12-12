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

/**
 * Track the visual viewport (the part not covered by an on-screen keyboard). Sets --vvh on the root
 * element and toggles `kb-open` when the visible height is short on a phone or tablet: either a
 * keyboard has taken a large share of the tallest height seen at this width (works whether the
 * browser resizes the layout viewport or only the visual one), or the screen itself is short
 * (landscape phones). The play screen then fits the input and the diagram into what is visible.
 * Also toggles `phone-landscape` for a short screen held sideways: wider than the tallest height seen
 * at this width. Media orientation cannot tell this apart from a portrait phone whose keyboard has
 * shrunk the layout viewport (interactive-widget=resizes-content), but the tallest height can.
 */
export function useVisualViewport(): void {
  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : undefined;
    if (!vv) return;
    const root = document.documentElement;
    let width = window.innerWidth;
    let tallest = Math.max(window.innerHeight, vv.height);
    const update = () => {
      if (window.innerWidth !== width) {
        // rotation or a resized window: start measuring again
        width = window.innerWidth;
        tallest = 0;
      }
      tallest = Math.max(tallest, window.innerHeight, vv.height);
      root.style.setProperty('--vvh', `${Math.round(vv.height)}px`);
      const keyboard = tallest - vv.height > 140;
      const open = window.innerWidth <= 980 && (keyboard || vv.height <= 520);
      root.classList.toggle('kb-open', open);
      root.classList.toggle('phone-landscape', window.innerWidth > tallest && tallest <= 520);
      if (open && keyboard && window.scrollY > 0 && vv.offsetTop === 0) window.scrollTo(0, 0);
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      root.classList.remove('kb-open');
      root.classList.remove('phone-landscape');
    };
  }, []);
}

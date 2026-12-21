import { useEffect, useRef, useState } from 'react';

/** Counts up from 0 to `to` with an ease-out curve. */
export function useCountUp(to: number, ms = 1400, delay = 200): number {
  const [v, setV] = useState(0);
  const raf = useRef(0);
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setV(to);
      return;
    }
    let start = 0;
    const tick = (t: number) => {
      if (!start) start = t;
      const p = Math.min(1, (t - start - delay) / ms);
      if (p >= 0) setV(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [to, ms, delay]);
  return v;
}

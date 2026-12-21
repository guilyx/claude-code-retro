import type { CSSProperties, ReactNode } from 'react';
import { useCountUp } from '../../lib/hooks';
import { int } from '../../lib/format';

export const d = (s: number): CSSProperties => ({ ['--d' as string]: `${s}s` });

export function Card({ theme, children, className = '', style }: { theme: string; children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <section className={`card t-${theme} ${className}`} style={style}>
      {children}
    </section>
  );
}

export function Count({ value, format = int, ms, delay }: { value: number; format?: (n: number) => string; ms?: number; delay?: number }) {
  const v = useCountUp(value, ms, delay);
  return <>{format(v)}</>;
}

export function Marquee({ text, top, bottom, rev = false }: { text: string; top?: string; bottom?: string; rev?: boolean }) {
  const s = (text + ' ').repeat(8);
  return (
    <div className={`marquee ${rev ? 'rev' : ''}`} style={{ top, bottom }} aria-hidden="true">
      <div>
        {s}
        {s}
      </div>
    </div>
  );
}

export const FAMILY_COLOR: Record<string, string> = {
  Opus: '#d97757',
  Sonnet: '#c9b8ff',
  Haiku: '#d6f25c',
  Fable: '#ffc94d',
  Mythos: '#8fd3ff',
  Chat: '#ff8fb1',
  Other: '#8a8178',
};

export const THEME_COLOR: Record<string, string> = {
  clay: '#d97757',
  ink: '#3a2e26',
  lilac: '#c9b8ff',
  lime: '#d6f25c',
  sky: '#8fd3ff',
  rose: '#ff8fb1',
  sun: '#ffc94d',
  cobalt: '#2f43e6',
  forest: '#2f6b4f',
  paper: '#f6f1e8',
};

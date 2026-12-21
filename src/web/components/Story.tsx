import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { Retro } from '../../core';
import { buildCards, cardAura } from './cards';
import { Wordmark } from './Logo';
import { PosterPanel } from './Poster';

const Icon = {
  pause: (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <rect x="6" y="5" width="4" height="14" rx="1" />
      <rect x="14" y="5" width="4" height="14" rx="1" />
    </svg>
  ),
  play: (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M7 5v14l12-7z" />
    </svg>
  ),
  close: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  ),
  left: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" width="22" height="22">
      <path d="M15 5l-7 7 7 7" />
    </svg>
  ),
  right: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" width="22" height="22">
      <path d="M9 5l7 7-7 7" />
    </svg>
  ),
};

export function Story({ r, onExit, startAt = 0 }: { r: Retro; onExit: () => void; startAt?: number }) {
  const [raw, setI] = useState(startAt < 0 ? Number.MAX_SAFE_INTEGER : startAt);
  const [paused, setPaused] = useState(false);
  const [round, setRound] = useState(0);
  const press = useRef<{ x: number; y: number; t: number; timer: number; held: boolean } | null>(null);
  const suppress = useRef(false);

  const replay = useCallback(() => {
    setI(0);
    setRound((n) => n + 1);
  }, []);
  const cards = useMemo(() => buildCards(r, <PosterPanel r={r} onDashboard={onExit} onReplay={replay} />), [r, onExit, replay]);
  const last = cards.length - 1;
  const i = Math.min(raw, last);
  const card = cards[i];

  const next = useCallback(() => setI((x) => Math.min(last, Math.min(x, last) + 1)), [last]);
  const prev = useCallback(() => setI((x) => Math.max(0, Math.min(x, last) - 1)), [last]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || (e.key === ' ' && card.id !== 'summary')) {
        e.preventDefault();
        next();
      } else if (e.key === 'ArrowLeft') prev();
      else if (e.key === 'Escape') onExit();
      else if (e.key === 'p' || e.key === 'k') setPaused((p) => !p);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev, onExit, card.id]);

  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button:not(.tap), a, img')) return;
    const timer = window.setTimeout(() => {
      if (press.current) {
        press.current.held = true;
        setPaused(true);
      }
    }, 220);
    press.current = { x: e.clientX, y: e.clientY, t: Date.now(), timer, held: false };
  };
  const onUp = (e: React.PointerEvent) => {
    const p = press.current;
    press.current = null;
    if (!p) return;
    clearTimeout(p.timer);
    if (p.held) {
      setPaused(false);
      suppress.current = true;
      return;
    }
    const dx = e.clientX - p.x;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(e.clientY - p.y)) {
      suppress.current = true;
      if (dx < 0) next();
      else prev();
    }
  };
  const tap = (fn: () => void) => () => {
    if (suppress.current) {
      suppress.current = false;
      return;
    }
    fn();
  };

  const [a1, a2, a3] = cardAura(r, card.theme);
  const bgStyle = { '--a1': a1, '--a2': a2, '--a3': a3 } as CSSProperties;

  return (
    <div className={`story ${paused ? 'paused' : ''}`} style={bgStyle} onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => (press.current = null)}>
      <div className="story-bg" />
      <button className="side-nav l" onClick={prev} aria-label="Previous card" disabled={i === 0}>
        {Icon.left}
      </button>
      <div className="frame" role="region" aria-roledescription="story" aria-label={`Card ${i + 1} of ${cards.length}`}>
        <div className="bars" aria-hidden="true">
          {cards.map((c, n) => (
            <span key={c.id} className={n < i ? 'done' : n === i ? `now ${c.dur ? '' : 'hold'}` : ''} style={{ '--dur': `${c.dur || 1}s` } as CSSProperties}>
              <i key={n === i ? `${i}-${round}` : undefined} onAnimationEnd={n === i && c.dur ? next : undefined} />
            </span>
          ))}
        </div>
        <div className="story-top">
          <Wordmark year={r.year} />
          <div className="icon-btns">
            <button className="icon-btn" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Play' : 'Pause'}>
              {paused ? Icon.play : Icon.pause}
            </button>
            <button className="icon-btn" onClick={onExit} aria-label="Close story and open the dashboard">
              {Icon.close}
            </button>
          </div>
        </div>
        <div key={`${card.id}-${round}`} style={{ position: 'absolute', inset: 0 }}>
          {card.render()}
        </div>
        {card.id !== 'summary' && (
          <>
            <button className="tap prev" onClick={tap(prev)} aria-label="Previous" />
            <button className="tap next" onClick={tap(next)} aria-label="Next" />
          </>
        )}
      </div>
      <button className="side-nav r" onClick={next} aria-label="Next card" disabled={i === last}>
        {Icon.right}
      </button>
      <p className="hint">Tap or ← → to move · hold or P to pause · Esc for the dashboard</p>
    </div>
  );
}

export type Device = 'phone' | 'computer';

/** Phones and tablets can't open folders or run Claude Code, so they get their own steps. */
export function detectDevice(): Device {
  if (typeof navigator === 'undefined') return 'computer';
  const ua = navigator.userAgent;
  const ipadOS = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua) || ipadOS) return 'phone';
  const coarseOnly = window.matchMedia?.('(pointer: coarse)').matches && !window.matchMedia?.('(pointer: fine)').matches;
  return coarseOnly ? 'phone' : 'computer';
}

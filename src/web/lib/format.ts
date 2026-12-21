const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const int = (n: number) => Math.round(n).toLocaleString('en-US');

export function compact(n: number): string {
  if (n >= 1e9) return (n / 1e9).toFixed(n >= 1e10 ? 0 : 1) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M';
  if (n >= 1e4) return Math.round(n / 1e3) + 'k';
  return int(n);
}

export function usd(n: number, cents = false): string {
  if (!cents || n >= 1000) return '$' + Math.round(n).toLocaleString('en-US');
  return '$' + n.toFixed(2);
}

export const monthShort = (m: number) => MONTHS[m];
export const monthLong = (m: number) => MONTHS_LONG[m];

/** "2026-03-14" -> "Mar 14" */
export function day(key: string, long = false): string {
  if (!key) return '';
  const [, m, d] = key.split('-').map(Number);
  return `${long ? MONTHS_LONG[m - 1] : MONTHS[m - 1]} ${d}`;
}

export function range(a: string, b: string): string {
  if (a === b) return day(a);
  return a.slice(0, 7) === b.slice(0, 7) ? `${day(a)}–${Number(b.slice(8))}` : `${day(a)} – ${day(b)}`;
}

export function monthRange(from: number, to: number): string {
  return from === to ? MONTHS[from] : `${MONTHS[from]}–${MONTHS[to]}`;
}

export function pct(x: number, digits = 0): string {
  return (x * 100).toFixed(digits) + '%';
}

export function times(x: number): string {
  return x >= 10 ? int(x) + '×' : x.toFixed(1).replace(/\.0$/, '') + '×';
}

export function plural(n: number, word: string, many = word + 's'): string {
  return `${int(n)} ${n === 1 ? word : many}`;
}

export function clip(s: string, max = 48): string {
  return s.length > max ? s.slice(0, max - 1).trimEnd() + '…' : s;
}

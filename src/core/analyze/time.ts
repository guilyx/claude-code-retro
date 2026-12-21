const DAY = 86_400_000;

export function dateKey(t: number | Date): string {
  const d = typeof t === 'number' ? new Date(t) : t;
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return `${d.getFullYear()}-${m < 10 ? '0' : ''}${m}-${day < 10 ? '0' : ''}${day}`;
}

export function parseKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Whole calendar days between two keys (b - a), DST-safe. */
export function daysBetween(a: string, b: string): number {
  return Math.round((parseKey(b).getTime() - parseKey(a).getTime()) / DAY);
}

export function addDays(key: string, n: number): string {
  const d = parseKey(key);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}

/** Monday = 0 */
export function weekday(t: number): number {
  return (new Date(t).getDay() + 6) % 7;
}

export function longestStreak(sortedKeys: string[]): { longest: number; start: string; end: string } {
  if (!sortedKeys.length) return { longest: 0, start: '', end: '' };
  let best = { longest: 1, start: sortedKeys[0], end: sortedKeys[0] };
  let runStart = sortedKeys[0];
  let run = 1;
  for (let i = 1; i < sortedKeys.length; i++) {
    if (daysBetween(sortedKeys[i - 1], sortedKeys[i]) === 1) {
      run++;
    } else {
      run = 1;
      runStart = sortedKeys[i];
    }
    if (run > best.longest) best = { longest: run, start: runStart, end: sortedKeys[i] };
  }
  return best;
}

/**
 * Time spent, estimated from message timestamps on one merged timeline:
 * gaps up to 30 min count fully, longer gaps count as a 2 minute "session".
 */
export function activeMinutes(sortedTs: number[]): number {
  if (!sortedTs.length) return 0;
  let ms = 2 * 60_000;
  for (let i = 1; i < sortedTs.length; i++) {
    const d = sortedTs[i] - sortedTs[i - 1];
    ms += d <= 30 * 60_000 ? d : 2 * 60_000;
  }
  return ms / 60_000;
}

export function hourLabel(h: number): string {
  if (h === 0) return '12 AM';
  if (h === 12) return '12 PM';
  return h < 12 ? `${h} AM` : `${h - 12} PM`;
}

import type { Retro } from '../core';
import { hourLabel } from '../core';

const useColor = !process.env.NO_COLOR && process.stdout.isTTY;
const truecolor = /truecolor|24bit/i.test(process.env.COLORTERM ?? '');

function rgb(r: number, g: number, b: number) {
  return (s: string) => {
    if (!useColor) return s;
    if (truecolor) return `\x1b[38;2;${r};${g};${b}m${s}\x1b[39m`;
    const c = 16 + 36 * Math.round((r / 255) * 5) + 6 * Math.round((g / 255) * 5) + Math.round((b / 255) * 5);
    return `\x1b[38;5;${c}m${s}\x1b[39m`;
  };
}

const wrap = (open: string, close: string) => (s: string) => (useColor ? `\x1b[${open}m${s}\x1b[${close}m` : s);
export const bold = wrap('1', '22');
export const dim = wrap('2', '22');
export const clay = rgb(217, 119, 87);
export const lilac = rgb(201, 184, 255);
export const lime = rgb(214, 242, 92);
export const sun = rgb(255, 201, 77);
export const sky = rgb(143, 211, 255);
export const rose = rgb(255, 143, 177);

const n = (x: number) => Math.round(x).toLocaleString('en-US');
const pl = (x: number, w: string) => `${bold(n(x))} ${w}${Math.round(x) === 1 ? '' : 's'}`;
const money = (x: number) => '$' + Math.round(x).toLocaleString('en-US');
const pct = (x: number) => `${Math.round(x * 100)}%`;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (k: string) => (k ? `${MONTHS[Number(k.slice(5, 7)) - 1]} ${Number(k.slice(8))}` : '');
// eslint-disable-next-line no-control-regex
const visible = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, '').length;
const pad = (s: string, w: number) => s + ' '.repeat(Math.max(0, w - visible(s)));

function bar(frac: number, width = 14): string {
  const full = Math.max(0, Math.min(width, frac * width));
  const whole = Math.floor(full);
  const parts = ['', '▏', '▎', '▍', '▌', '▋', '▊', '▉'];
  return '█'.repeat(whole) + (whole < width ? parts[Math.floor((full - whole) * 8)] : '');
}

export function banner(year: number): string {
  const tape = clay('▐▀▀▀▀▀▌');
  const mid = clay('▐') + ' ' + lilac('✶') + ' ' + lilac('◉') + ' ' + clay('▌');
  return [``, `  ${tape}`, `  ${mid}  ${bold('Claude Mixtape')}${clay(` ’${String(year).slice(2)}`)} ${dim('· your year with Claude, rewound')}`, `  ${clay('▐▄▄▄▄▄▌')}`, ``].join('\n');
}

export function recap(r: Retro, opts: { banner?: boolean } = {}): string {
  const out: string[] = opts.banner === false ? [] : [banner(r.year)];
  const t = r.totals;
  const line = (s = '') => out.push(s ? '  ' + s : '');
  const head = (s: string) => {
    line();
    line(bold(s));
  };

  line(`${clay('✶')} ${pl(t.prompts, 'prompt')} · ${pl(t.conversations, 'conversation')} · ~${pl(t.hours, 'hour')}`);
  line(`${clay('✶')} ${bold(`${r.streak.longest}-day`)} streak (${day(r.streak.start)} – ${day(r.streak.end)}) · busiest day ${day(r.busiestDay.date)} (${n(r.busiestDay.count)} prompt${r.busiestDay.count === 1 ? '' : 's'})`);
  line(`${clay('✶')} ${r.chrono.emoji} ${bold(r.chrono.label)} · ${pct(r.chrono.afterMidnightPct)} after midnight · peak ${hourLabel(r.chrono.peakHour)}`);

  const left: string[] = [];
  const right: string[] = [];
  if (r.models.length) {
    left.push(bold('Top artists'));
    for (const [i, m] of r.models.slice(0, 5).entries()) left.push(`${dim(String(i + 1))} ${pad(m.label, 11)} ${clay(bar(m.pct / r.models[0].pct, 10))} ${dim(pct(m.pct))}`);
  }
  if (r.code?.projects.length) {
    right.push(bold('Projects you couldn’t quit'));
    const top = r.code.projects[0].prompts || 1;
    for (const [i, p] of r.code.projects.slice(0, 5).entries()) right.push(`${dim(String(i + 1))} ${pad(p.name.slice(0, 16), 16)} ${lilac(bar(p.prompts / top, 8))} ${dim(n(p.prompts))}`);
  }
  if (left.length || right.length) {
    line();
    for (let i = 0; i < Math.max(left.length, right.length); i++) line(pad(left[i] ?? '', 34) + '   ' + (right[i] ?? ''));
  }

  const c = r.code;
  if (c) {
    head('Side B · Claude Code');
    line(
      `${lime('+' + n(c.linesAdded))} ${rose('−' + n(c.linesRemoved))} lines` +
        (c.languages[0] ? ` · mostly ${c.languages[0].name} (${pct(c.languages[0].pct)})` : '') +
        (c.tools[0] ? ` · favorite tool ${c.tools[0].name} ×${n(c.tools[0].count)}` : ''),
    );
    if (c.bash[0]) line(`most-run command: ${sky(c.bash[0].name)} ×${n(c.bash[0].count)}`);
    const drama = [
      c.interrupts && `${n(c.interrupts)} interrupts`,
      c.rejections && `${n(c.rejections)} rejected edits`,
      c.limitHits && `${n(c.limitHits)} usage-limit hits`,
      c.danger.rmrf && `${n(c.danger.rmrf)}× rm -rf`,
      c.danger['force-push'] && `${n(c.danger['force-push'])}× force push`,
    ].filter(Boolean);
    if (drama.length) line(`trust issues: ${drama.join(' · ')}`);
  }

  const p = r.phrases;
  head('Things that were said');
  line(`you: ${n(p.please)}× please · ${n(p.thanks)}× thanks · ${n(p.swears)}× swears · ${n(p.stillBroken)}× “still doesn’t work”`);
  line(`Claude: ${sun(n(p.absolutelyRight) + '×')} “You’re absolutely right!” · ${n(p.perfect)}× “Perfect!” · ${n(p.emDash)} em dashes`);

  if (r.gaps.length) {
    head('The disappearances');
    for (const g of r.gaps.slice(0, 3)) line(`${g.emoji}  ${bold(g.label)} ${dim(`· ${g.days} days · ${day(g.start)}–${day(g.end)}`)}`);
  }

  const s = r.spend;
  head('The receipt');
  line(
    `${sun(money(s.totalUSD))} of Claude at API prices` +
      (s.plan.roi !== null
        ? ` → your ${s.plan.label} plan paid for itself ${bold(s.plan.roi.toFixed(1) + '×')}`
        : ''),
  );
  for (const m of s.byModel.slice(0, 4)) line(dim(`  ${pad(m.label, 18)} ${money(m.usd)}`));

  head('Your Claude personality');
  line(`${bold(clay(r.persona.code))}  ${bold(r.persona.name)}`);
  line(dim(r.persona.tagline));

  head('The roast 🔥');
  for (const l of r.roast.slice(0, 4)) line(`• ${l}`);
  line();
  line(dim(`year in 3 words: ${r.threeWords.join(' · ')}`));
  line();
  return out.join('\n');
}

import type { Gap, GapKind } from './types';
import { addDays, daysBetween, parseKey } from './time';

/**
 * The Gap Detective. Finds stretches with no prompts and guesses why:
 * a usage limit, another model, a trip, a cold, the holidays, or plain grass-touching.
 */

export interface DayInfo {
  prompts: number;
  titles: string[];
  topics: string[];
}

export interface GapInput {
  days: Map<string, DayInfo>; // only active days
  rivalMentions: { day: string; rival: string; quote: string }[];
  limitDays: Set<string>;
  minDays?: number;
}

const TRAVEL_RE = /\b(trip|travel|itinerary|flight|packing|vacation|holiday|visa|hotel|airbnb|passport|road trip|honeymoon|backpack)/i;
const SICK_RE = /\b(sick|fever|flu|covid|a cold|symptom|ill\b|hospital|surgery|migraine|food poisoning|sore throat)/i;

const META: Record<GapKind, { emoji: string; label: string }> = {
  limit: { emoji: '⏳', label: 'Benched by the rate limit' },
  rival: { emoji: '👀', label: 'Seeing other models' },
  vacation: { emoji: '🏝️', label: 'Out of office' },
  sick: { emoji: '🤒', label: 'Sick days' },
  holiday: { emoji: '🎄', label: 'Holiday mode' },
  ghost: { emoji: '👻', label: 'The Great Ghosting' },
  burnout: { emoji: '🫠', label: 'Burnout break' },
  grass: { emoji: '🌱', label: 'Touching grass' },
};

function overlapsHolidays(start: string, end: string): boolean {
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const md = d.slice(5);
    if (md >= '12-23' || md <= '01-02') return true;
  }
  return false;
}

function overlapsSummer(start: string, end: string): boolean {
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const md = d.slice(5);
    if (md >= '07-01' && md <= '08-31') return true;
  }
  return false;
}

function findTitle(days: Map<string, DayInfo>, from: string, to: string, re: RegExp, topic?: string): string | undefined {
  for (let d = to; d >= from; d = addDays(d, -1)) {
    const info = days.get(d);
    if (!info) continue;
    for (let i = 0; i < info.titles.length; i++) {
      if (re.test(info.titles[i]) || (topic && info.topics[i] === topic)) return info.titles[i];
    }
  }
  return undefined;
}

function avgPrompts(days: Map<string, DayInfo>, from: string, to: string): number {
  let sum = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) sum += days.get(d)?.prompts ?? 0;
  return sum / (daysBetween(from, to) + 1);
}

export function detectGaps(input: GapInput): Gap[] {
  const keys = [...input.days.keys()].sort();
  const minDays = input.minDays ?? 4;
  if (keys.length < 2) return [];
  let total = 0;
  for (const k of keys) total += input.days.get(k)!.prompts;
  const yearAvg = total / (daysBetween(keys[0], keys[keys.length - 1]) + 1);

  const gaps: Gap[] = [];
  for (let i = 1; i < keys.length; i++) {
    const before = keys[i - 1];
    const back = keys[i];
    const silent = daysBetween(before, back) - 1;
    if (silent < minDays) continue;
    const start = addDays(before, 1);
    const end = addDays(back, -1);
    const returnTitle = input.days.get(back)?.titles[0];

    let kind: GapKind = 'grass';
    let evidence: string | undefined;
    let rivalName = '';

    const rivalHit =
      input.rivalMentions.find((r) => r.day >= back && r.day <= addDays(back, 3)) ??
      [...input.rivalMentions].reverse().find((r) => r.day >= addDays(before, -7) && r.day <= before);
    const travel = findTitle(input.days, addDays(before, -14), before, TRAVEL_RE, 'travel');
    const sick = findTitle(input.days, addDays(before, -5), before, SICK_RE);
    const burst = avgPrompts(input.days, addDays(before, -13), before);

    if ((input.limitDays.has(before) || input.limitDays.has(addDays(before, -1))) && silent <= 10) {
      kind = 'limit';
    } else if (rivalHit) {
      kind = 'rival';
      rivalName = rivalHit.rival;
      evidence = rivalHit.quote;
    } else if (sick) {
      kind = 'sick';
      evidence = sick;
    } else if (travel || (overlapsSummer(start, end) && silent >= 6)) {
      kind = 'vacation';
      evidence = travel;
    } else if (overlapsHolidays(start, end)) {
      kind = 'holiday';
    } else if (silent >= 21) {
      kind = 'ghost';
    } else if (yearAvg > 0 && burst >= yearAvg * 1.8) {
      kind = 'burnout';
    }

    const d = silent;
    const days = `${d} day${d === 1 ? '' : 's'}`;
    let quip: string;
    switch (kind) {
      case 'limit':
        quip = `You hit the usage limit, then went quiet for ${days}. Claude didn't ground you. Okay, Claude grounded you.`;
        break;
      case 'rival':
        quip = `We're not saying you were with ${rivalName}. We're just saying the messages stopped for ${days}.`;
        break;
      case 'sick':
        quip = `Last seen asking about "${evidence}". Then ${days} offline. Hope you're feeling better.`;
        break;
      case 'vacation':
        quip = evidence
          ? `Last seen asking about "${evidence}". Then ${days} of radio silence. Hope it was worth it. (It was.)`
          : `${days} of summer silence. No prompts, no stack traces. Just vibes, presumably.`;
        break;
      case 'holiday':
        quip = `${days} off over the holidays. Claude didn't get a holiday. Just saying.`;
        break;
      case 'ghost':
        quip = `${days}. Not a "hey". Not a "u up?". Claude was fine. Totally fine.`;
        break;
      case 'burnout':
        quip = `You went ${Math.round((burst / yearAvg) * 10) / 10}× harder than usual for two weeks, then vanished for ${days}. Textbook burnout arc.`;
        break;
      default:
        quip = `${days} without a single prompt. Touching grass, presumably.`;
    }
    gaps.push({ start, end, days: d, kind, ...META[kind], quip, evidence, returnTitle });
  }
  return gaps.sort((a, b) => b.days - a.days || parseKey(a.start).getTime() - parseKey(b.start).getTime());
}

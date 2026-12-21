import type { PhraseKey, Surface } from '../types';
import type { PlanId } from '../pricing';

export interface NamedCount {
  name: string;
  count: number;
}

export interface TopicShare {
  id: string;
  label: string;
  emoji: string;
  color: string;
  count: number;
  pct: number;
}

export interface Era {
  from: number; // month 0-11
  to: number;
  topicId: string;
  label: string;
  emoji: string;
  color: string;
}

export interface ThreadRef {
  title: string;
  surface: Surface;
  project?: string;
  messages: number;
  prompts: number;
  days: number;
  date: string; // YYYY-MM-DD of first message
  lastDate: string;
  spanDays: number;
}

export type GapKind = 'limit' | 'rival' | 'vacation' | 'sick' | 'holiday' | 'ghost' | 'burnout' | 'grass';

export interface Gap {
  start: string; // first silent day
  end: string; // last silent day
  days: number;
  kind: GapKind;
  emoji: string;
  label: string;
  quip: string;
  evidence?: string;
  returnTitle?: string;
}

export interface ModelShare {
  id: string;
  label: string;
  family: string;
  count: number;
  pct: number;
  usd: number;
  firstMonth: number;
  lastMonth: number;
}

export interface Spend {
  totalUSD: number;
  codeUSD: number;
  chatUSD: number;
  byModel: { label: string; family: string; usd: number; tokens: number; estimated?: boolean }[];
  byMonth: number[];
  tokens: { input: number; output: number; cacheRead: number; cacheWrite: number; total: number };
  priciestDay?: { date: string; usd: number };
  priciestThread?: { title: string; usd: number; surface: Surface };
  plan: { id: PlanId; label: string; monthly: number; months: number; paid: number; roi: number | null };
  equivalents: { emoji: string; label: string; count: number }[];
}

export interface CodeStats {
  sessions: number;
  prompts: number;
  linesAdded: number;
  linesRemoved: number;
  edits: number;
  languages: { name: string; pct: number; lines: number; color: string }[];
  tools: NamedCount[];
  bash: NamedCount[];
  slash: NamedCount[];
  projects: { name: string; prompts: number; sessions: number; days: number; usd: number }[];
  interrupts: number;
  rejections: number;
  toolErrors: number;
  limitHits: number;
  subagents: number;
  compactions: number;
  danger: Record<string, number>;
  longestSession?: { title: string; project?: string; minutes: number; date: string };
}

export interface ChatStats {
  conversations: number;
  attachments: number;
  images: number;
  pdfs: number;
  artifacts: number;
  searches: number;
  projects: number;
  oneAndDonePct: number;
}

export interface Persona {
  code: string;
  name: string;
  tagline: string;
  description: string;
  catchphrase: string;
  spiritModel: string;
  axes: { left: string; right: string; letter: string; label: string; score: number }[];
}

export interface Retro {
  version: 1;
  year: number;
  demo: boolean;
  sources: Surface[];
  firstDate: string;
  lastDate: string;
  totals: {
    messages: number;
    prompts: number; // your messages
    replies: number; // Claude's messages
    conversations: number;
    wordsTyped: number;
    wordsReceived: number;
    activeDays: number;
    daysInRange: number;
    hours: number;
    avgPromptWords: number;
  };
  wordsEquivalent: { book: string; times: number };
  repliesEquivalent: { book: string; times: number };
  hoursEquivalent: { label: string; times: number }[];
  daily: Record<string, number>;
  hourWeekday: number[][]; // [weekday Mon=0][hour]
  hourly: number[];
  monthly: number[];
  monthlyBySurface: Record<Surface, number[]>;
  streak: { longest: number; start: string; end: string };
  busiestDay: { date: string; count: number; titles: string[] };
  chrono: {
    label: string;
    emoji: string;
    blurb: string;
    peakHour: number;
    afterMidnightPct: number;
    nightPct: number;
    morningPct: number;
    weekendPct: number;
    latestPrompt?: { time: string; title: string };
  };
  topics: TopicShare[];
  eras: Era[];
  threeWords: string[];
  aura: string[];
  threads: {
    onRepeat?: ThreadRef;
    longest?: ThreadRef;
    first?: ThreadRef;
    last?: ThreadRef;
  };
  phrases: Record<PhraseKey, number>;
  rivals: NamedCount[];
  rivalQuotes: { rival: string; quote: string; date: string }[];
  gaps: Gap[];
  gapSummary: { daysOff: number; longest: number };
  models: ModelShare[];
  spend: Spend;
  code?: CodeStats;
  chat?: ChatStats;
  persona: Persona;
  roast: string[];
  manners: { score: number; verdict: string };
}

export interface AnalyzeOptions {
  year: number;
  plan?: PlanId;
  /** override the plan's list price per month */
  planMonthly?: number;
}

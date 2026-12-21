/**
 * The normalized dataset. Parsers turn raw exports/logs into this shape.
 * It never holds full message text: only titles, a short opening snippet per
 * conversation, and pre-computed phrase counts. That keeps it small and safe
 * to save to disk or pass around.
 */

export type Surface = 'chat' | 'code';

export const PHRASE_KEYS = [
  // what you said
  'please',
  'thanks',
  'sorry',
  'quickQuestion',
  'stillBroken',
  'swears',
  'lol',
  'areYouSure',
  'shorter',
  'ultrathink',
  'rival',
  // what Claude said
  'absolutelyRight',
  'emDash',
  'perfect',
  'apology',
  'greatQuestion',
  'delve',
] as const;

export type PhraseKey = (typeof PHRASE_KEYS)[number];
export type Hits = Partial<Record<PhraseKey, number>>;

/** [input, output, cacheWrite5m, cacheWrite1h, cacheRead] tokens */
export type UsageTuple = [number, number, number, number, number];

export interface Conv {
  id: string;
  surface: Surface;
  title: string;
  /** claude.ai project name or Claude Code project (folder) name */
  project?: string;
  /** first ~240 chars of the first user message, used for topic tagging */
  snippet?: string;
  /** set by the optional AI enrichment pass */
  topic?: string;
}

export interface Msg {
  /** epoch ms */
  t: number;
  /** index into Dataset.conversations */
  c: number;
  /** 0 = you, 1 = Claude */
  r: 0 | 1;
  /** characters */
  n: number;
  /** words */
  w: number;
  /** index into Dataset.models */
  m?: number;
  /** token usage, Claude Code only (de-duplicated per API request) */
  u?: UsageTuple;
  h?: Hits;
  /** which rival a user message mentioned (for the gap detective) */
  rv?: string;
  /** short quote around the rival mention */
  q?: string;
  /** 1 = sub-agent traffic: counts toward spend, not toward your messages */
  s?: 1;
}

export type EventKind =
  | 'tool' // v = tool name
  | 'bash' // v = command head, e.g. "git push"
  | 'edit' // n = lines added, n2 = lines removed, v = file extension
  | 'interrupt'
  | 'reject'
  | 'toolError'
  | 'limit' // usage limit reached
  | 'slash' // v = /command
  | 'danger' // v = rmrf | force-push | sudo | drop-table | no-verify
  | 'subagent'
  | 'attachment' // chat: v = file type
  | 'artifact' // chat
  | 'search'; // chat web search

export interface Ev {
  t: number;
  k: EventKind;
  v?: string;
  n?: number;
  n2?: number;
  /** conversation index */
  c?: number;
}

export interface Dataset {
  v: 1;
  sources: Surface[];
  conversations: Conv[];
  messages: Msg[];
  models: string[];
  events: Ev[];
  meta?: {
    generator?: string;
    createdAt?: number;
    demo?: boolean;
    /** number of claude.ai projects in the export */
    chatProjects?: number;
  };
}

export function emptyDataset(): Dataset {
  return { v: 1, sources: [], conversations: [], messages: [], models: [], events: [] };
}

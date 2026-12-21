import { DatasetBuilder } from '../dataset';
import { isSyntheticModel } from '../models';
import { countWords, scanPhrases } from '../phrases';
import type { Dataset, Hits, UsageTuple } from '../types';

/**
 * Parser for Claude Code session transcripts: ~/.claude/projects/<project>/<session>.jsonl
 * One JSON object per line. Feed lines with addLine(), then call finish().
 *
 * Gotchas handled here:
 * - one API response is split over several lines (one per content block), each
 *   repeating the same usage: we keep one message + one usage per message.id
 * - resumed sessions copy earlier lines into the new file: we de-dupe by uuid
 * - sub-agent ("sidechain") traffic counts toward spend, not toward your messages
 */

interface Block {
  type?: string;
  text?: string;
  name?: string;
  id?: string;
  tool_use_id?: string;
  is_error?: boolean;
  content?: unknown;
  input?: Record<string, unknown>;
}

interface Entry {
  type?: string;
  uuid?: string;
  sessionId?: string;
  timestamp?: string;
  cwd?: string;
  isMeta?: boolean;
  isSidechain?: boolean;
  isApiErrorMessage?: boolean;
  requestId?: string;
  summary?: string;
  leafUuid?: string;
  customTitle?: string;
  subtype?: string;
  toolUseResult?: { filePath?: string; structuredPatch?: { lines?: string[] }[]; type?: string; content?: string } | string;
  message?: {
    id?: string;
    role?: string;
    model?: string;
    content?: string | Block[];
    usage?: {
      input_tokens?: number;
      output_tokens?: number;
      cache_creation_input_tokens?: number;
      cache_read_input_tokens?: number;
      cache_creation?: { ephemeral_5m_input_tokens?: number; ephemeral_1h_input_tokens?: number };
    };
  };
}

interface PendingEdit {
  added: number;
  removed: number;
  ext: string;
  c: number;
}

const LIMIT_RE = /(usage limit|limit reached|hit your limit|limit will reset|rate.?limit)/i;
const REJECT_RE = /(doesn't want to proceed|was rejected|user rejected|user denied|permission denied by user)/i;

function lines(s: unknown): number {
  if (typeof s !== 'string' || !s) return 0;
  let n = 1;
  for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) === 10) n++;
  return s.endsWith('\n') ? n - 1 : n;
}

function extOf(path: unknown): string {
  const m = /\.([a-z0-9]{1,8})$/i.exec(typeof path === 'string' ? path : '');
  return m ? m[1].toLowerCase() : 'other';
}

/** "-Users-alex-code-api-gateway" -> "code-api-gateway" (folder names encode the path with dashes) */
export function prettyProject(folder: string | undefined): string | undefined {
  if (!folder) return undefined;
  return folder.replace(/^-(Users|home)-[^-]+-/, '').replace(/^-/, '') || folder;
}

function basename(p: string): string {
  const parts = p.replace(/[\\/]+$/, '').split(/[\\/]/);
  return parts[parts.length - 1] || p;
}

const MULTI_WORD = new Set([
  'git', 'npm', 'pnpm', 'yarn', 'bun', 'cargo', 'docker', 'kubectl', 'go', 'pip', 'uv', 'npx', 'make',
  'gh', 'poetry', 'brew', 'apt', 'terraform', 'helm', 'dotnet', 'mvn', 'gradle', 'python', 'python3',
]);

/** "cd app && FOO=1 npm run test -- --watch" -> "npm run test" */
export function commandHead(cmd: string): string {
  const segments = cmd.split(/&&|\|\||;|\n/).map((s) => s.trim()).filter(Boolean);
  const seg = segments.find((s) => !/^(cd|export|source|set|echo)\b/.test(s)) ?? segments[0] ?? '';
  const tokens = seg.split(/\s+/).filter((t) => !/^[A-Z_][A-Z0-9_]*=/.test(t));
  if (!tokens.length) return '';
  let head = basename(tokens[0].replace(/^["']|["']$/g, ''));
  if ((head === 'python' || head === 'python3') && tokens[1] === '-m' && tokens[2]) {
    head += ' -m ' + tokens[2];
  } else if (MULTI_WORD.has(head) && tokens[1] && !tokens[1].startsWith('-')) {
    head += ' ' + tokens[1];
    if (tokens[1] === 'run' && tokens[2] && !tokens[2].startsWith('-')) head += ' ' + tokens[2];
  }
  return head.slice(0, 32);
}

export function dangerOf(cmd: string): string[] {
  const out: string[] = [];
  if (/\brm\s+(-[a-z]*r[a-z]*f|-[a-z]*f[a-z]*r|-r\s+-f|-f\s+-r|--recursive\s+--force)/i.test(cmd)) out.push('rmrf');
  if (/\bgit\s+push\b[^\n]*(--force\b|--force-with-lease|\s-f\b)/.test(cmd)) out.push('force-push');
  if (/(^|&&|;|\|)\s*sudo\b/.test(cmd)) out.push('sudo');
  if (/\bdrop\s+(table|database)\b/i.test(cmd)) out.push('drop-table');
  if (/--no-verify\b/.test(cmd)) out.push('no-verify');
  if (/\bgit\s+reset\s+--hard\b/.test(cmd)) out.push('reset-hard');
  return out;
}

function stripNoise(text: string): string {
  return text
    .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '')
    .replace(/<local-command-std(out|err)>[\s\S]*?<\/local-command-std(out|err)>/g, '')
    .trim();
}

export class ClaudeCodeParser {
  readonly b: DatasetBuilder;
  private seenUuid = new Set<string>();
  private assistantByMsgId = new Map<string, number>();
  private usageSeen = new Set<string>();
  private pending = new Map<string, PendingEdit>();
  private summaries = new Map<string, string>();
  private customTitles = new Map<string, string>();
  private uuidToConv = new Map<string, number>();
  private convHasTitle = new Set<number>();
  lineCount = 0;
  badLines = 0;

  constructor(builder?: DatasetBuilder) {
    this.b = builder ?? new DatasetBuilder();
    this.b.source('code');
  }

  addLine(line: string, hint: { project?: string; session?: string } = {}): void {
    if (!line || line.charCodeAt(0) !== 123 /* { */) return;
    this.lineCount++;
    let e: Entry;
    try {
      e = JSON.parse(line);
    } catch {
      this.badLines++;
      return;
    }
    this.addEntry(e, hint);
  }

  addEntry(e: Entry, hint: { project?: string; session?: string } = {}): void {
    if (e.type === 'summary' && e.summary && e.leafUuid) {
      this.summaries.set(e.leafUuid, e.summary);
      return;
    }
    if (e.type === 'custom-title' && e.customTitle && e.sessionId) {
      this.customTitles.set(e.sessionId, e.customTitle);
      return;
    }
    const t = Date.parse(e.timestamp ?? '');
    if (!Number.isFinite(t)) return;

    const session = e.sessionId ?? hint.session ?? 'unknown';
    const ci = this.b.conv(`code:${session}`, () => ({ surface: 'code', title: '', project: prettyProject(hint.project) }));
    const conv = this.b.ds.conversations[ci];
    conv.id = session;
    // the real working directory beats the guess from the folder name
    if (e.cwd) conv.project = basename(e.cwd);

    if (e.type === 'system') {
      if (e.subtype === 'compact_boundary') this.b.event({ t, k: 'slash', v: '/compact (auto)', c: ci });
      return;
    }
    if (e.type === 'user') this.onUser(e, t, ci);
    else if (e.type === 'assistant') this.onAssistant(e, t, ci);
  }

  private onUser(e: Entry, t: number, ci: number) {
    if (e.uuid) {
      if (this.seenUuid.has(e.uuid)) return;
      this.seenUuid.add(e.uuid);
      this.uuidToConv.set(e.uuid, ci);
    }
    const content = e.message?.content;
    const blocks: Block[] = typeof content === 'string' ? [{ type: 'text', text: content }] : Array.isArray(content) ? content : [];

    for (const block of blocks) {
      if (block.type === 'tool_result') {
        this.onToolResult(block, e, t);
        continue;
      }
      if (block.type !== 'text' || typeof block.text !== 'string') continue;
      if (e.isMeta) continue;
      const raw = block.text;
      if (raw.startsWith('[Request interrupted by user')) {
        this.b.event({ t, k: 'interrupt', c: ci });
        continue;
      }
      const slash = /<command-name>\/?([^<]+)<\/command-name>/.exec(raw);
      if (slash) {
        this.b.event({ t, k: 'slash', v: '/' + slash[1].trim(), c: ci });
        const args = /<command-args>([\s\S]*?)<\/command-args>/.exec(raw)?.[1]?.trim();
        if (!args) continue;
      }
      if (raw.startsWith('Caveat:') || raw.startsWith('<local-command')) continue;
      const text = stripNoise(raw.replace(/<command-(name|message)>[\s\S]*?<\/command-(name|message)>/g, '').replace(/<\/?command-args>/g, ''));
      if (!text) continue;
      if (e.isSidechain) continue; // the main agent talking to a sub-agent, not you
      const scan = scanPhrases(text, 0);
      this.b.msg({
        t,
        c: ci,
        r: 0,
        n: text.length,
        w: countWords(text),
        ...(scan.hits ? { h: scan.hits } : {}),
        ...(scan.rival ? { rv: scan.rival, q: scan.quote } : {}),
      });
      const conv = this.b.ds.conversations[ci];
      if (!conv.snippet) conv.snippet = text.slice(0, 240);
    }
  }

  private onToolResult(block: Block, e: Entry, t: number) {
    const id = block.tool_use_id ?? '';
    const pend = this.pending.get(id);
    this.pending.delete(id);
    const resultText =
      typeof block.content === 'string'
        ? block.content
        : Array.isArray(block.content)
          ? (block.content as Block[]).map((b) => b.text ?? '').join(' ')
          : '';
    if (block.is_error) {
      const ci = pend?.c;
      if (REJECT_RE.test(resultText)) this.b.event({ t, k: 'reject', c: ci });
      else this.b.event({ t, k: 'toolError', c: ci });
      return;
    }
    if (!pend) return;
    let { added, removed } = pend;
    const r = e.toolUseResult;
    if (r && typeof r === 'object' && Array.isArray(r.structuredPatch) && r.structuredPatch.length) {
      added = 0;
      removed = 0;
      for (const hunk of r.structuredPatch) {
        for (const l of hunk.lines ?? []) {
          if (l.startsWith('+')) added++;
          else if (l.startsWith('-')) removed++;
        }
      }
    }
    this.b.event({ t, k: 'edit', v: pend.ext, n: added, n2: removed, c: pend.c });
  }

  private onAssistant(e: Entry, t: number, ci: number) {
    const msg = e.message;
    if (!msg) return;
    const model = msg.model;
    const blocks: Block[] = typeof msg.content === 'string' ? [{ type: 'text', text: msg.content }] : Array.isArray(msg.content) ? msg.content : [];

    if (isSyntheticModel(model) || e.isApiErrorMessage) {
      const text = blocks.map((b) => b.text ?? '').join(' ');
      if (LIMIT_RE.test(text)) this.b.event({ t, k: 'limit', c: ci });
      return;
    }

    const key = msg.id ?? e.uuid ?? `${t}`;
    let mi = this.assistantByMsgId.get(key);
    const fresh = mi === undefined;
    if (fresh) {
      if (e.uuid && this.seenUuid.has(e.uuid)) return;
      mi = this.b.msg({ t, c: ci, r: 1, n: 0, w: 0, m: this.b.model(model), ...(e.isSidechain ? { s: 1 as const } : {}) });
      this.assistantByMsgId.set(key, mi);
    } else if (e.uuid && this.seenUuid.has(e.uuid)) {
      return; // same block copied into a resumed session
    }
    if (e.uuid) {
      this.seenUuid.add(e.uuid);
      this.uuidToConv.set(e.uuid, ci);
    }
    const m = this.b.ds.messages[mi!];

    const usageKey = `${msg.id ?? ''}:${e.requestId ?? ''}`;
    if (msg.usage && !this.usageSeen.has(usageKey)) {
      this.usageSeen.add(usageKey);
      const u = msg.usage;
      const c1h = u.cache_creation?.ephemeral_1h_input_tokens ?? 0;
      const c5m = u.cache_creation?.ephemeral_5m_input_tokens ?? Math.max(0, (u.cache_creation_input_tokens ?? 0) - c1h);
      const tuple: UsageTuple = [u.input_tokens ?? 0, u.output_tokens ?? 0, c5m, c1h, u.cache_read_input_tokens ?? 0];
      m.u = m.u ? (m.u.map((v, i) => Math.max(v, tuple[i])) as UsageTuple) : tuple;
    }

    for (const block of blocks) {
      if (block.type === 'text' && typeof block.text === 'string') {
        const text = block.text;
        m.n += text.length;
        m.w += countWords(text);
        if (!e.isSidechain) {
          const scan = scanPhrases(text, 1);
          if (scan.hits) m.h = mergeHits(m.h, scan.hits);
        }
      } else if (block.type === 'tool_use' && block.name) {
        this.onToolUse(block, t, ci, !!e.isSidechain);
      }
    }
  }

  private onToolUse(block: Block, t: number, ci: number, sidechain: boolean) {
    const name = block.name!;
    const input = block.input ?? {};
    this.b.event({ t, k: 'tool', v: name, c: ci });
    if (name === 'Bash' && typeof input.command === 'string') {
      const head = commandHead(input.command);
      if (head) this.b.event({ t, k: 'bash', v: head, c: ci });
      for (const d of dangerOf(input.command)) this.b.event({ t, k: 'danger', v: d, c: ci });
    } else if (name === 'Task' || name === 'Agent') {
      if (!sidechain) this.b.event({ t, k: 'subagent', c: ci });
    } else if (block.id && (name === 'Edit' || name === 'Write' || name === 'MultiEdit' || name === 'NotebookEdit')) {
      let added = 0;
      let removed = 0;
      if (name === 'Write') added = lines(input.content);
      else if (name === 'Edit') {
        added = lines(input.new_string);
        removed = lines(input.old_string);
      } else if (name === 'MultiEdit' && Array.isArray(input.edits)) {
        for (const ed of input.edits as Record<string, unknown>[]) {
          added += lines(ed.new_string);
          removed += lines(ed.old_string);
        }
      } else if (name === 'NotebookEdit') added = lines(input.new_source);
      this.pending.set(block.id, { added, removed, ext: extOf(input.file_path ?? input.notebook_path), c: ci });
    }
  }

  finish(): Dataset {
    // name sessions: custom title > summary > first prompt
    for (const [leaf, summary] of this.summaries) {
      const ci = this.uuidToConv.get(leaf);
      if (ci === undefined || this.convHasTitle.has(ci)) continue;
      this.b.ds.conversations[ci].title = summary;
      this.convHasTitle.add(ci);
    }
    for (const conv of this.b.ds.conversations) {
      if (conv.surface !== 'code') continue;
      const custom = this.customTitles.get(conv.id);
      if (custom) conv.title = custom;
      if (!conv.title) {
        const s = (conv.snippet ?? '').replace(/\s+/g, ' ').trim();
        conv.title = s ? (s.length > 60 ? s.slice(0, 57) + '…' : s) : `Session in ${conv.project ?? 'a mystery folder'}`;
      }
    }
    this.seenUuid.clear();
    this.uuidToConv.clear();
    this.assistantByMsgId.clear();
    return this.b.finish();
  }
}

function mergeHits(a: Hits | undefined, b: Hits): Hits {
  if (!a) return { ...b };
  for (const [k, v] of Object.entries(b)) a[k as keyof Hits] = (a[k as keyof Hits] ?? 0) + (v ?? 0);
  return a;
}

/** Convenience: parse whole JSONL strings (tests, small inputs). */
export function parseClaudeCodeJsonl(files: { text: string; project?: string; session?: string }[]): Dataset {
  const p = new ClaudeCodeParser();
  for (const f of files) {
    for (const line of f.text.split('\n')) p.addLine(line.trim(), f);
  }
  return p.finish();
}

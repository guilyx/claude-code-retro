import { DatasetBuilder } from '../dataset';
import { countWords, scanPhrases } from '../phrases';
import type { Dataset } from '../types';

/**
 * Parser for the claude.ai data export (Settings > Privacy > Export data).
 * The ZIP holds conversations.json: an array of conversations, each with
 * chat_messages. Field names have shifted over time, so read defensively.
 */

interface RawBlock {
  type?: string;
  text?: string;
  name?: string;
  input?: { command?: string; [k: string]: unknown };
}

interface RawMessage {
  uuid?: string;
  sender?: string;
  role?: string;
  text?: string;
  content?: RawBlock[] | string;
  created_at?: string;
  model?: string;
  attachments?: { file_name?: string; file_type?: string }[];
  files?: { file_name?: string; file_kind?: string }[];
}

interface RawConversation {
  uuid?: string;
  name?: string;
  title?: string;
  created_at?: string;
  model?: string;
  project?: { name?: string } | null;
  chat_messages?: RawMessage[];
  messages?: RawMessage[];
}

function textOf(m: RawMessage): string {
  if (Array.isArray(m.content) && m.content.length) {
    const parts: string[] = [];
    for (const b of m.content) if (b?.type === 'text' && typeof b.text === 'string') parts.push(b.text);
    if (parts.length) return parts.join('\n');
  }
  if (typeof m.content === 'string') return m.content;
  return typeof m.text === 'string' ? m.text : '';
}

function extOf(name: string | undefined): string {
  const m = /\.([a-z0-9]{1,6})$/i.exec(name ?? '');
  return m ? m[1].toLowerCase() : 'file';
}

function untitled(text: string): string {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').slice(0, 7).join(' ');
  return words ? (words.length > 60 ? words.slice(0, 57) + '…' : words) : 'Untitled chat';
}

export function parseClaudeAiExport(
  raw: unknown,
  opts: { projects?: unknown; builder?: DatasetBuilder } = {},
): Dataset {
  const b = opts.builder ?? new DatasetBuilder();
  const list: RawConversation[] = Array.isArray(raw)
    ? raw
    : Array.isArray((raw as { conversations?: unknown })?.conversations)
      ? (raw as { conversations: RawConversation[] }).conversations
      : [];

  b.source('chat');

  for (const conv of list) {
    const msgs = conv.chat_messages ?? conv.messages ?? [];
    if (!msgs.length) continue;
    const id = conv.uuid ?? `chat-${b.ds.conversations.length}`;
    const firstUser = msgs.find((m) => (m.sender ?? m.role) === 'human' || (m.sender ?? m.role) === 'user');
    const firstText = firstUser ? textOf(firstUser) : '';
    const title = (conv.name ?? conv.title ?? '').trim() || untitled(firstText);
    const ci = b.conv(`chat:${id}`, () => ({
      surface: 'chat',
      title,
      project: conv.project?.name || undefined,
      snippet: firstText.slice(0, 240),
    }));
    b.ds.conversations[ci].id = id;

    let lastT = Date.parse(conv.created_at ?? '') || 0;
    for (const m of msgs) {
      const sender = m.sender ?? m.role;
      const role: 0 | 1 = sender === 'human' || sender === 'user' ? 0 : 1;
      let t = Date.parse(m.created_at ?? '');
      if (!Number.isFinite(t)) t = lastT;
      if (!t) continue;
      lastT = t;
      const text = textOf(m);
      const scan = scanPhrases(text, role);
      b.msg({
        t,
        c: ci,
        r: role,
        n: text.length,
        w: countWords(text),
        m: role === 1 ? b.model(m.model ?? conv.model) : undefined,
        ...(scan.hits ? { h: scan.hits } : {}),
        ...(scan.rival ? { rv: scan.rival, q: scan.quote } : {}),
      });

      for (const a of m.attachments ?? []) b.event({ t, k: 'attachment', v: extOf(a.file_name), c: ci });
      for (const f of m.files ?? []) b.event({ t, k: 'attachment', v: f.file_kind === 'image' ? 'image' : extOf(f.file_name), c: ci });
      if (Array.isArray(m.content)) {
        for (const block of m.content) {
          if (block?.type !== 'tool_use') continue;
          const name = (block.name ?? '').toLowerCase();
          if (name.includes('artifact') || name === 'create_file') {
            const cmd = block.input?.command;
            if (!cmd || cmd === 'create') b.event({ t, k: 'artifact', c: ci });
          } else if (name.includes('search') || name.includes('fetch')) {
            b.event({ t, k: 'search', c: ci });
          }
        }
      }
    }
  }

  if (Array.isArray(opts.projects)) {
    b.ds.meta = { ...b.ds.meta, chatProjects: opts.projects.length };
  }
  return opts.builder ? b.ds : b.finish();
}

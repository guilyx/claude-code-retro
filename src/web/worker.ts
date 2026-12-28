/// <reference lib="webworker" />
import { unzipSync } from 'fflate';
import { ClaudeCodeParser } from '../core/parse/claudecode';
import { parseClaudeAiExport } from '../core/parse/claudeai';
import { isDataset, mergeDatasets } from '../core/dataset';
import type { Dataset } from '../core/types';

/**
 * Parses everything off the main thread. Files never leave this browser tab.
 * In: { files: File[] }  Out: progress messages, then { type: 'done', dataset }
 */

type Out =
  | { type: 'progress'; label: string; pct: number }
  | { type: 'done'; dataset: Dataset; notes: string[] }
  | { type: 'error'; message: string };

const post = (m: Out) => (self as unknown as Worker).postMessage(m);
const dec = new TextDecoder();

function looksLikeChatExport(x: unknown): boolean {
  if (!Array.isArray(x)) return false;
  const first = x[0] as Record<string, unknown> | undefined;
  return !!first && ('chat_messages' in first || ('uuid' in first && 'name' in first));
}

/** NotReadableError and friends: the file changed, vanished or got locked after it was picked. */
function isReadError(err: unknown): boolean {
  const name = (err as Error)?.name ?? '';
  return name === 'NotReadableError' || name === 'NotFoundError' || name === 'SecurityError' || /could not be read/i.test(String((err as Error)?.message));
}

function projectHint(path: string): { project?: string; session?: string } {
  const parts = path.split('/');
  const file = parts.pop() ?? '';
  return { session: file.replace(/\.jsonl$/, ''), project: parts.pop() };
}

self.onmessage = async (e: MessageEvent<{ files: File[] }>) => {
  try {
    const files = e.data.files;
    const total = files.reduce((a, f) => a + f.size, 0) || 1;
    let done = 0;
    const parts: Dataset[] = [];
    const notes: string[] = [];
    let code: ClaudeCodeParser | null = null;
    const codeParser = () => (code ??= new ClaudeCodeParser());
    let chatRaw: unknown = null;
    let projectsRaw: unknown = null;

    const handleJson = (name: string, text: string) => {
      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch {
        notes.push(`Skipped ${name}: not valid JSON.`);
        return;
      }
      if (isDataset(json)) parts.push(json);
      else if (/projects\.json$/i.test(name)) projectsRaw = json;
      else if (looksLikeChatExport(json)) chatRaw = json;
    };

    const handleJsonl = (path: string, text: string) => {
      const p = codeParser();
      const hint = projectHint(path);
      let start = 0;
      for (;;) {
        const nl = text.indexOf('\n', start);
        const line = (nl === -1 ? text.slice(start) : text.slice(start, nl)).trim();
        if (line) p.addLine(line, hint);
        if (nl === -1) break;
        start = nl + 1;
      }
    };

    // A file can become unreadable after it was picked: a Claude Code session that is still
    // open keeps writing to its log, a ZIP may still be downloading, the OS may lock it.
    // Skip those instead of failing the whole run.
    const skipped: string[] = [];
    for (const file of files) {
      const path = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
      const label = file.name.length > 40 ? '…' + file.name.slice(-38) : file.name;
      try {
        if (/\.zip$/i.test(file.name)) {
          post({ type: 'progress', label: `Unzipping ${label}`, pct: done / total });
          const buf = new Uint8Array(await file.arrayBuffer());
          const entries = unzipSync(buf, {
            filter: (f) => /(^|\/)(conversations|projects)\.json$/i.test(f.name) || /\.jsonl$/i.test(f.name) || /claude-(retro|mixtape).*\.json$/i.test(f.name),
          });
          const names = Object.keys(entries);
          names.forEach((name, i) => {
            post({ type: 'progress', label: `Reading ${name.split('/').pop()}`, pct: (done + (file.size * i) / names.length) / total });
            const text = dec.decode(entries[name]);
            if (/\.jsonl$/i.test(name)) handleJsonl(name, text);
            else handleJson(name, text);
          });
          if (!names.length) notes.push(`${file.name} had nothing we recognise in it.`);
        } else if (/\.jsonl$/i.test(file.name)) {
          post({ type: 'progress', label: `Reading ${label}`, pct: done / total });
          handleJsonl(path, await file.text());
        } else if (/\.json$/i.test(file.name)) {
          post({ type: 'progress', label: `Reading ${label}`, pct: done / total });
          handleJson(file.name, await file.text());
        }
      } catch (err) {
        if (!isReadError(err)) throw err;
        skipped.push(file.name);
      }
      done += file.size;
    }
    if (skipped.length) {
      const zips = skipped.filter((n) => /\.zip$/i.test(n));
      notes.push(
        zips.length
          ? `Couldn’t read ${zips.join(', ')}. If it’s still downloading, let it finish and try again.`
          : `Skipped ${skipped.length === 1 ? 'one file' : `${skipped.length} files`} that changed while we were reading. That’s usually the Claude Code session you have open right now. Everything else is in.`,
      );
    }

    post({ type: 'progress', label: 'Crunching the numbers', pct: 0.98 });
    if (chatRaw) parts.push(parseClaudeAiExport(chatRaw, { projects: projectsRaw ?? undefined }));
    const c = code as ClaudeCodeParser | null;
    if (c) parts.push(c.finish());
    if (!parts.length) {
      post({
        type: 'error',
        message: skipped.length
          ? `Your browser couldn’t read ${skipped.length === 1 ? skipped[0] : `${skipped.length} of the files`}. If a download is still running, let it finish. If Claude Code is open, close it. Then try again.`
          : 'We couldn’t find any conversations in those files. Try the claude.ai export ZIP or your .claude folder.',
      });
      return;
    }
    post({ type: 'done', dataset: parts.length === 1 ? parts[0] : mergeDatasets(...parts), notes });
  } catch (err) {
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};

import { zipHasConversationsJson } from '../../core/zip';
/**
 * "Find my files for me": the visitor picks one folder (Downloads, ~/.claude, or their
 * home folder) and we look inside it, in this tab, for:
 *   - the newest claude.ai export ZIP (any ZIP holding conversations.json)
 *   - Claude Code transcripts (*.jsonl under a projects/ folder)
 *   - claude-mixtape JSON files saved by the CLI
 * Uses the File System Access API (Chrome, Edge, Opera). Read-only, nothing leaves the tab.
 */

interface FsHandle {
  kind: 'file' | 'directory';
  name: string;
}
interface FsFileHandle extends FsHandle {
  kind: 'file';
  getFile(): Promise<File>;
}
interface FsDirHandle extends FsHandle {
  kind: 'directory';
  entries(): AsyncIterable<[string, FsFileHandle | FsDirHandle]>;
}
type Picker = (opts?: { id?: string; mode?: 'read'; startIn?: string }) => Promise<FsDirHandle>;

export function canPickFolder(): boolean {
  return typeof window !== 'undefined' && typeof (window as unknown as { showDirectoryPicker?: Picker }).showDirectoryPicker === 'function';
}

export interface Found {
  files: File[];
  folder: string;
  exportName?: string;
  transcripts: number;
}

const SKIP = new Set(['node_modules', 'Library', 'AppData', 'Applications', 'Pictures', 'Movies', 'Music', 'Photos', 'venv', '.venv', 'target', 'build', 'dist']);
const KEEP_HIDDEN = new Set(['.claude', '.config', 'claude']);
const MAX_ENTRIES = 60_000;
const MAX_DEPTH = 6;

/** Look in a ZIP's central directory for conversations.json without unzipping it. */
export function zipHasConversations(file: File): Promise<boolean> {
  return zipHasConversationsJson(file.size, async (start, end) => new Uint8Array(await file.slice(start, end).arrayBuffer()), file.name);
}

/**
 * Opens the folder picker (must be called from a click) and scans what the visitor allowed.
 * Returns null if they cancelled.
 */
export async function findInFolder(
  onStatus: (label: string) => void,
  opts: { kind?: 'chat' | 'code' | 'any'; startIn?: string } = {},
): Promise<Found | null> {
  const kind = opts.kind ?? 'any';
  const pick = (window as unknown as { showDirectoryPicker?: Picker }).showDirectoryPicker;
  if (!pick) throw new Error('This browser can’t open folders. Use “Add your files” instead.');
  let root: FsDirHandle;
  try {
    root = await pick({ id: `claude-retro-${kind}`, mode: 'read', ...(opts.startIn ? { startIn: opts.startIn } : {}) });
  } catch (e) {
    if ((e as Error).name === 'AbortError') return null;
    throw new Error('Folder access is blocked on this page. Use “Add your files” instead.');
  }

  const zips: File[] = [];
  const jsonl: File[] = [];
  const json: File[] = [];
  let seen = 0;

  const walk = async (dir: FsDirHandle, path: string, depth: number): Promise<void> => {
    for await (const [name, h] of dir.entries()) {
      if (++seen > MAX_ENTRIES) return;
      if (seen % 250 === 0) onStatus(`Looking in ${root.name}… ${seen.toLocaleString('en-US')} items checked`);
      if (h.kind === 'directory') {
        if (depth >= MAX_DEPTH || SKIP.has(name) || (name.startsWith('.') && !KEEP_HIDDEN.has(name))) continue;
        await walk(h, `${path}${name}/`, depth + 1);
        continue;
      }
      const full = `${root.name}/${path}${name}`;
      if (/\.zip$/i.test(name) && depth <= 2 && kind !== 'code') {
        const f = await h.getFile().catch(() => null);
        if (f) zips.push(f);
      }
      else if (/\.jsonl$/i.test(name) && kind !== 'chat' && /(^|\/)projects\//.test(full)) {
        const f = await h.getFile().catch(() => null);
        if (!f) continue;
        try {
          Object.defineProperty(f, 'webkitRelativePath', { value: full });
        } catch {
          /* read-only in some browsers */
        }
        jsonl.push(f);
      } else if (kind !== 'code' && (/^claude-(retro|mixtape).*\.json$/i.test(name) || name === 'conversations.json')) {
        const f = await h.getFile().catch(() => null);
        if (f) json.push(f);
      }
    }
  };
  onStatus(`Looking in ${root.name}…`);
  await walk(root, '', 0);

  const exportZip = kind === 'code' ? undefined : await newestExport(zips, onStatus);
  return {
    files: [...(exportZip ? [exportZip] : []), ...jsonl, ...json],
    folder: root.name,
    exportName: exportZip?.name,
    transcripts: jsonl.length,
  };
}

/** Exports are cumulative: the newest ZIP that holds conversations.json is all you need. */
async function newestExport(zips: File[], onStatus: (label: string) => void): Promise<File | undefined> {
  const newest = [...zips].sort((a, b) => b.lastModified - a.lastModified).slice(0, 25);
  for (const z of newest) {
    onStatus(`Checking ${z.name}`);
    try {
      if (await zipHasConversations(z)) return z;
    } catch {
      /* still downloading, locked or gone: try the next one */
    }
  }
  return undefined;
}

/** Browsers without the folder picker (Brave, Firefox, Safari) can still hand us a whole folder. */
export function canChooseFolder(): boolean {
  if (typeof document === 'undefined') return false;
  return 'webkitdirectory' in document.createElement('input');
}

/** Same scan as findInFolder, for the flat file list a <input webkitdirectory> returns. */
export async function scanFileList(all: File[], onStatus: (label: string) => void, kind: 'chat' | 'code' | 'any' = 'any'): Promise<Found> {
  const zips: File[] = [];
  const jsonl: File[] = [];
  const json: File[] = [];
  const path = (f: File) => (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
  for (const f of all) {
    const p = path(f);
    if (/(^|\/)(node_modules|\.git)\//.test(p)) continue;
    if (kind !== 'code' && /\.zip$/i.test(f.name) && p.split('/').length <= 4) zips.push(f);
    else if (kind !== 'chat' && /\.jsonl$/i.test(f.name) && /(^|\/)projects\//.test(p)) jsonl.push(f);
    else if (kind !== 'code' && (/^claude-(retro|mixtape).*\.json$/i.test(f.name) || f.name === 'conversations.json')) json.push(f);
  }
  const exportZip = kind === 'code' ? undefined : await newestExport(zips, onStatus);
  const root = all[0] ? path(all[0]).split('/')[0] : 'that folder';
  return {
    files: [...(exportZip ? [exportZip] : []), ...jsonl, ...json],
    folder: root,
    exportName: exportZip?.name,
    transcripts: jsonl.length,
  };
}

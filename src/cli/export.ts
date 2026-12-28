import { promises as fs } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { unzipSync } from 'fflate';
import { parseClaudeAiExport } from '../core/parse/claudeai';
import { zipHasConversationsJson } from '../core/zip';
import type { Dataset } from '../core/types';

/** Folders where an emailed claude.ai export usually ends up. */
export function exportSearchDirs(): string[] {
  const home = homedir();
  return ['Downloads', 'Desktop', 'Documents'].map((d) => join(home, d));
}

async function isExport(path: string): Promise<boolean> {
  const fh = await fs.open(path, 'r');
  try {
    const { size } = await fh.stat();
    return await zipHasConversationsJson(
      size,
      async (start, end) => {
        const buf = new Uint8Array(end - start);
        await fh.read(buf, 0, buf.length, start);
        return buf;
      },
      path.split(/[\\/]/).pop(),
    );
  } finally {
    await fh.close();
  }
}

/** The newest ZIP holding conversations.json in Downloads, Desktop or Documents (one level deep). */
export async function findExport(dirs = exportSearchDirs()): Promise<string | undefined> {
  const zips: { path: string; mtime: number }[] = [];
  const scan = async (dir: string, depth: number) => {
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const p = join(dir, e.name);
      if (e.isFile() && /\.zip$/i.test(e.name)) {
        try {
          zips.push({ path: p, mtime: (await fs.stat(p)).mtimeMs });
        } catch {
          /* unreadable */
        }
      } else if (e.isDirectory() && depth < 1 && !e.name.startsWith('.') && e.name !== 'node_modules') await scan(p, depth + 1);
    }
  };
  for (const d of dirs) await scan(d, 0);
  zips.sort((a, b) => b.mtime - a.mtime);
  for (const z of zips.slice(0, 40)) {
    try {
      if (await isExport(z.path)) return z.path;
    } catch {
      /* not a zip we can read */
    }
  }
  return undefined;
}

export async function readExport(path: string): Promise<Dataset> {
  const entries = unzipSync(new Uint8Array(await fs.readFile(path)), {
    filter: (f) => /(^|\/)(conversations|projects)\.json$/i.test(f.name),
  });
  const dec = new TextDecoder();
  const get = (name: string) => {
    const key = Object.keys(entries).find((k) => k === name || k.endsWith('/' + name));
    return key ? JSON.parse(dec.decode(entries[key])) : undefined;
  };
  return parseClaudeAiExport(get('conversations.json') ?? [], { projects: get('projects.json') });
}

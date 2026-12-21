import type { Dataset } from '../../core';

export interface Progress {
  label: string;
  pct: number;
}

const RELEVANT = /\.(zip|json|jsonl)$/i;

/** Parse files in a worker. Nothing is uploaded anywhere. */
export function ingest(files: File[], onProgress: (p: Progress) => void): Promise<{ dataset: Dataset; notes: string[] }> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('../worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'progress') onProgress({ label: m.label, pct: m.pct });
      else {
        worker.terminate();
        if (m.type === 'done') resolve({ dataset: m.dataset, notes: m.notes });
        else reject(new Error(m.message));
      }
    };
    worker.onerror = (e) => {
      worker.terminate();
      reject(new Error(e.message || 'The parser crashed. Is the file a claude.ai export or a Claude Code log?'));
    };
    worker.postMessage({ files: files.filter((f) => RELEVANT.test(f.name)) });
  });
}

/** Collect files from a drop, walking into dropped folders. */
export async function filesFromDrop(dt: DataTransfer): Promise<File[]> {
  const entries = [...dt.items].map((i) => i.webkitGetAsEntry?.()).filter((x): x is FileSystemEntry => !!x);
  if (!entries.length) return [...dt.files].filter((f) => RELEVANT.test(f.name));
  const out: File[] = [];
  const walk = async (entry: FileSystemEntry, path: string): Promise<void> => {
    if (entry.isFile) {
      if (!RELEVANT.test(entry.name)) return;
      const f = await new Promise<File>((res, rej) => (entry as FileSystemFileEntry).file(res, rej));
      try {
        Object.defineProperty(f, 'webkitRelativePath', { value: path + entry.name });
      } catch {
        /* read-only in some browsers */
      }
      out.push(f);
    } else if (entry.isDirectory) {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      for (;;) {
        const batch = await new Promise<FileSystemEntry[]>((res, rej) => reader.readEntries(res, rej));
        if (!batch.length) break;
        for (const child of batch) await walk(child, `${path}${entry.name}/`);
      }
    }
  };
  for (const e of entries) await walk(e, '');
  return out;
}

import { mkdtempSync, mkdirSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { findExport, readExport } from '../src/cli/export';

const zip = (entries: Record<string, string>) => zipSync(Object.fromEntries(Object.entries(entries).map(([k, v]) => [k, strToU8(v)])));
const convs = JSON.stringify([
  { uuid: 'c1', name: 'Lisbon trip', created_at: '2026-06-01T08:00:00Z', chat_messages: [{ sender: 'human', text: 'hi', created_at: '2026-06-01T08:00:00Z' }] },
]);

describe('CLI export finder', () => {
  const root = mkdtempSync(join(tmpdir(), 'mixtape-'));
  const downloads = join(root, 'Downloads');
  const documents = join(root, 'Documents', 'old');
  mkdirSync(downloads, { recursive: true });
  mkdirSync(documents, { recursive: true });
  writeFileSync(join(downloads, 'photos.zip'), zip({ 'a.jpg': 'x' }));
  writeFileSync(join(documents, 'data-old.zip'), zip({ 'conversations.json': '[]' }));
  writeFileSync(join(downloads, 'data-new.zip'), zip({ 'conversations.json': convs, 'projects.json': '[{}]' }));
  const past = new Date('2025-01-01');
  utimesSync(join(documents, 'data-old.zip'), past, past);

  it('picks the newest ZIP that is really an export', async () => {
    expect(await findExport([downloads, join(root, 'Documents')])).toBe(join(downloads, 'data-new.zip'));
  });
  it('finds nothing in folders without an export', async () => {
    const empty = mkdtempSync(join(tmpdir(), 'mixtape-empty-'));
    writeFileSync(join(empty, 'photos.zip'), zip({ 'a.jpg': 'x' }));
    expect(await findExport([empty, join(empty, 'missing')])).toBeUndefined();
  });
  it('reads the export into a dataset', async () => {
    const ds = await readExport(join(downloads, 'data-new.zip'));
    expect(ds.conversations[0].title).toBe('Lisbon trip');
    expect(ds.meta?.chatProjects).toBe(1);
  });
});

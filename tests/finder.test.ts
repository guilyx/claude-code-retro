import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { zipHasConversations } from '../src/web/lib/finder';

const zip = (entries: Record<string, string>) =>
  new File([zipSync(Object.fromEntries(Object.entries(entries).map(([k, v]) => [k, strToU8(v)])))], 'x.zip');

describe('zipHasConversations', () => {
  it('spots a claude.ai export from its central directory', async () => {
    expect(await zipHasConversations(zip({ 'conversations.json': '[]', 'users.json': '[]' }))).toBe(true);
    expect(await zipHasConversations(zip({ 'export/conversations.json': '[]' }))).toBe(true);
  });
  it('ignores other zips and non-zips', async () => {
    expect(await zipHasConversations(zip({ 'photo.jpg': 'x', 'notes.txt': 'y' }))).toBe(false);
    expect(await zipHasConversations(new File(['not a zip at all'], 'a.zip'))).toBe(false);
  });
});

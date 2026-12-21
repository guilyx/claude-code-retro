export type Family = 'Opus' | 'Sonnet' | 'Haiku' | 'Fable' | 'Mythos' | 'Other';

export interface ModelName {
  id: string;
  family: Family;
  version: string;
  label: string;
}

const FAMILIES: Family[] = ['Opus', 'Sonnet', 'Haiku', 'Fable', 'Mythos'];

/** "claude-opus-4-5-20251101" -> Opus 4.5, "claude-3-5-sonnet-20241022" -> Sonnet 3.5 */
export function modelName(id: string): ModelName {
  const clean = id
    .toLowerCase()
    .replace(/^(anthropic\.|us\.anthropic\.|global\.anthropic\.)/, '')
    .replace(/^claude-/, '')
    .replace(/\[.*\]$/, '')
    .replace(/[-@]\d{8}$/, '')
    .replace(/-v\d+(:\d+)?$/, '');
  const parts = clean.split('-');
  let family: Family = 'Other';
  const nums: string[] = [];
  const extra: string[] = [];
  for (const p of parts) {
    const fam = FAMILIES.find((f) => f.toLowerCase() === p);
    if (fam) family = fam;
    else if (/^\d+$/.test(p)) nums.push(p);
    else if (p) extra.push(p[0].toUpperCase() + p.slice(1));
  }
  const version = nums.join('.');
  const label =
    family === 'Other'
      ? id
      : [family, version, ...extra].filter(Boolean).join(' ');
  return { id, family, version, label };
}

/** Models that aren't real model calls (errors, local notices). */
export function isSyntheticModel(id: string | undefined): boolean {
  return !id || id.startsWith('<') || id === 'synthetic';
}

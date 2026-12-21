import type { Conv, Dataset, Ev, Msg, Surface } from './types';
import { emptyDataset } from './types';

/** Helper for parsers: interns models and conversations. */
export class DatasetBuilder {
  readonly ds: Dataset = emptyDataset();
  private modelIdx = new Map<string, number>();
  private convIdx = new Map<string, number>();

  model(id: string | undefined): number | undefined {
    if (!id) return undefined;
    let i = this.modelIdx.get(id);
    if (i === undefined) {
      i = this.ds.models.length;
      this.ds.models.push(id);
      this.modelIdx.set(id, i);
    }
    return i;
  }

  conv(key: string, init: () => Omit<Conv, 'id'>): number {
    let i = this.convIdx.get(key);
    if (i === undefined) {
      i = this.ds.conversations.length;
      this.ds.conversations.push({ id: key, ...init() });
      this.convIdx.set(key, i);
    }
    return i;
  }

  hasConv(key: string): number | undefined {
    return this.convIdx.get(key);
  }

  msg(m: Msg): number {
    this.ds.messages.push(m);
    return this.ds.messages.length - 1;
  }

  event(e: Ev): void {
    this.ds.events.push(e);
  }

  source(s: Surface): void {
    if (!this.ds.sources.includes(s)) this.ds.sources.push(s);
  }

  finish(): Dataset {
    this.ds.messages.sort((a, b) => a.t - b.t);
    this.ds.events.sort((a, b) => a.t - b.t);
    return this.ds;
  }
}

/** Combine datasets (e.g. a claude.ai export + Claude Code logs). */
export function mergeDatasets(...sets: Dataset[]): Dataset {
  const b = new DatasetBuilder();
  for (const ds of sets) {
    for (const s of ds.sources) b.source(s);
    const convMap = ds.conversations.map((c) => b.conv(`${c.surface}:${c.id}`, () => ({ ...c, id: undefined as never })));
    // keep the original id, not the namespaced key
    ds.conversations.forEach((c, i) => {
      b.ds.conversations[convMap[i]].id = c.id;
    });
    const modelMap = ds.models.map((m) => b.model(m)!);
    for (const m of ds.messages) {
      b.msg({ ...m, c: convMap[m.c], m: m.m === undefined ? undefined : modelMap[m.m] });
    }
    for (const e of ds.events) {
      b.event({ ...e, c: e.c === undefined ? undefined : convMap[e.c] });
    }
    if (ds.meta?.demo) b.ds.meta = { ...b.ds.meta, demo: true };
  }
  return b.finish();
}

/** Calendar years that have at least one message from you. */
export function yearsIn(ds: Dataset): number[] {
  const years = new Set<number>();
  for (const m of ds.messages) if (m.r === 0) years.add(new Date(m.t).getFullYear());
  return [...years].sort((a, b) => b - a);
}

export function isDataset(x: unknown): x is Dataset {
  const d = x as Dataset;
  return !!d && d.v === 1 && Array.isArray(d.messages) && Array.isArray(d.conversations);
}

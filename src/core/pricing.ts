import type { UsageTuple } from './types';

/**
 * Anthropic API list prices, USD per million tokens.
 * Cache writes default to 1.25x input (5 min) and 2x input (1 hour).
 * Cache reads default to 0.1x input unless the model says otherwise.
 * Sources: Anthropic pricing as of Dec 2026. Long-context tiers are ignored,
 * so treat every figure as an estimate.
 */
export interface Price {
  input: number;
  output: number;
  cacheRead?: number;
}

const TABLE: [RegExp, Price][] = [
  [/fable-5-2|mythos-5-2/, { input: 8, output: 40, cacheRead: 0.2 }],
  [/fable-5-1|mythos-5-1/, { input: 10, output: 50, cacheRead: 0.25 }],
  [/fable-5|mythos/, { input: 10, output: 50, cacheRead: 1 }],
  [/opus-5-5/, { input: 4, output: 20, cacheRead: 0.2 }],
  [/opus-5/, { input: 5, output: 25 }],
  [/opus-4-[5-9]/, { input: 5, output: 25 }],
  [/opus-4|3-opus/, { input: 15, output: 75 }],
  [/sonnet-5-5/, { input: 2, output: 10, cacheRead: 0.1 }],
  [/sonnet-5/, { input: 2, output: 10 }],
  [/sonnet/, { input: 3, output: 15 }],
  [/haiku-5-5/, { input: 0.1, output: 0.5 }],
  [/haiku-4-5/, { input: 1, output: 5 }],
  [/3-5-haiku/, { input: 0.8, output: 4 }],
  [/3-haiku/, { input: 0.25, output: 1.25 }],
  [/fable/, { input: 8, output: 40, cacheRead: 0.2 }],
  [/opus/, { input: 4, output: 20, cacheRead: 0.2 }],
  [/haiku/, { input: 1, output: 5 }],
];

/** Sonnet-class default used when we can't tell (and for claude.ai estimates). */
export const DEFAULT_PRICE: Price = { input: 3, output: 15 };

export function priceFor(model: string | undefined): Price {
  if (!model) return DEFAULT_PRICE;
  const id = model.toLowerCase();
  for (const [re, price] of TABLE) if (re.test(id)) return price;
  return DEFAULT_PRICE;
}

export function costOf(model: string | undefined, u: UsageTuple): number {
  const p = priceFor(model);
  const [input, output, cw5, cw1, cr] = u;
  const read = p.cacheRead ?? p.input * 0.1;
  return (
    (input * p.input + output * p.output + cw5 * p.input * 1.25 + cw1 * p.input * 2 + cr * read) /
    1_000_000
  );
}

/** Subscription plans, list price per month in USD. Editable in the UI. */
export const PLANS = [
  { id: 'free', label: 'Free', monthly: 0 },
  { id: 'pro', label: 'Pro', monthly: 20 },
  { id: 'max5', label: 'Max 5×', monthly: 100 },
  { id: 'max20', label: 'Max 20×', monthly: 200 },
  { id: 'api', label: 'API (pay as you go)', monthly: 0 },
] as const;

export type PlanId = (typeof PLANS)[number]['id'];

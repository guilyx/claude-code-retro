import type { Dataset, Retro } from '../../core';

/**
 * Optional: a personal roast written by Claude Haiku, using the visitor's own API key.
 * Sends only conversation titles (no message text) and a few counts, straight from
 * this tab to the Anthropic API. The key is kept in memory only.
 */

export interface AiTake {
  headline: string;
  threeWords: string[];
  topics: string[];
  roast: string[];
}

const SCHEMA = {
  type: 'object',
  properties: {
    headline: { type: 'string', description: 'One punchy sentence summing up their year, under 90 characters' },
    threeWords: { type: 'array', items: { type: 'string' }, description: 'Exactly 3 single words' },
    topics: { type: 'array', items: { type: 'string' }, description: 'Their 5 main themes, 1-3 words each' },
    roast: { type: 'array', items: { type: 'string' }, description: '4 short roast lines, each under 160 characters' },
  },
  required: ['headline', 'threeWords', 'topics', 'roast'],
  additionalProperties: false,
} as const;

const SYSTEM = `You write the commentary for a playful, Spotify Wrapped-style "year with Claude" recap.
Tone: witty, warm, a little spicy, like a friend roasting you at a party. Be specific to the titles you are given.
Never joke about health problems, grief, money trouble, relationships ending, identity or anything that looks private or painful: skip those titles.
No em dashes. Plain text only.`;

export function titlesFor(ds: Dataset, year: number, max = 200): string[] {
  const y0 = new Date(year, 0, 1).getTime();
  const y1 = new Date(year + 1, 0, 1).getTime();
  const prompts = new Map<number, number>();
  for (const m of ds.messages) if (m.r === 0 && !m.s && m.t >= y0 && m.t < y1) prompts.set(m.c, (prompts.get(m.c) ?? 0) + 1);
  return [...prompts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([ci]) => ds.conversations[ci].title.slice(0, 90));
}

export async function askClaude(apiKey: string, r: Retro, titles: string[]): Promise<AiTake> {
  const [{ default: Anthropic }, { jsonSchemaOutputFormat }] = await Promise.all([
    import('@anthropic-ai/sdk'),
    import('@anthropic-ai/sdk/helpers/json-schema'),
  ]);
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  const facts = [
    `Year: ${r.year}`,
    `Messages sent: ${r.totals.prompts}, hours: ${r.totals.hours}, longest streak: ${r.streak.longest} days`,
    `Chronotype: ${r.chrono.label} (${Math.round(r.chrono.afterMidnightPct * 100)}% after midnight)`,
    `Personality type: ${r.persona.code} ${r.persona.name}`,
    `Said please ${r.phrases.please} times, swore ${r.phrases.swears} times, "still doesn't work" ${r.phrases.stillBroken} times`,
    `Claude said "You're absolutely right" ${r.phrases.absolutelyRight} times`,
    r.code ? `Claude Code: ${r.code.sessions} sessions, +${r.code.linesAdded} lines, top project ${r.code.projects[0]?.name ?? 'n/a'}` : '',
  ]
    .filter(Boolean)
    .join('\n');
  const res = await client.messages.parse({
    model: 'claude-haiku-5-5',
    max_tokens: 4000,
    system: SYSTEM,
    messages: [
      {
        role: 'user',
        content: `Stats:\n${facts}\n\nConversation titles (most active first):\n${titles.map((t) => `- ${t}`).join('\n')}`,
      },
    ],
    output_config: { format: jsonSchemaOutputFormat(SCHEMA), effort: 'low' },
  });
  if (res.stop_reason === 'refusal') throw new Error('Claude passed on this one. Try again with a different year.');
  const out = res.parsed_output;
  if (!out) throw new Error('Claude replied, but not in the shape we asked for. Try again.');
  return { ...out, threeWords: out.threeWords.slice(0, 3), roast: out.roast.slice(0, 5) };
}

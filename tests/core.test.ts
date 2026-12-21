import { describe, expect, it } from 'vitest';
import {
  analyze,
  commandHead,
  costOf,
  dangerOf,
  demoDataset,
  mergeDatasets,
  modelName,
  parseClaudeAiExport,
  parseClaudeCodeJsonl,
  scanPhrases,
} from '../src/core';
import { classify } from '../src/core/topics';
import { longestStreak } from '../src/core/analyze/time';

const jsonl = (rows: (object | string)[]) => rows.map((r) => (typeof r === 'string' ? r : JSON.stringify(r))).join('\n');

describe('phrases', () => {
  it('counts what you said', () => {
    const s = scanPhrases('quick question please, it still doesn’t work. wtf. are you sure? thanks', 0);
    expect(s.hits).toMatchObject({ quickQuestion: 1, please: 1, swears: 1, areYouSure: 1, thanks: 1 });
  });
  it('counts what Claude said', () => {
    const s = scanPhrases('You’re absolutely right! — and again — Perfect!', 1);
    expect(s.hits?.emDash).toBe(2);
    expect(s.hits?.perfect).toBe(1);
    expect(s.hits?.absolutelyRight).toBe(1);
    expect(scanPhrases("You're absolutely right!", 1).hits?.absolutelyRight).toBe(1);
  });
  it('catches rivals with a quote', () => {
    const s = scanPhrases('ok so chatgpt said my regex was fine', 0);
    expect(s.rival).toBe('ChatGPT');
    expect(s.quote).toContain('chatgpt');
  });
  it('does not flag a CSS cursor as a rival', () => {
    expect(scanPhrases('set cursor: pointer on the button', 0).rival).toBeUndefined();
  });
});

describe('pricing & models', () => {
  it('names models', () => {
    expect(modelName('claude-opus-4-5-20251101').label).toBe('Opus 4.5');
    expect(modelName('claude-3-5-sonnet-20241022').label).toBe('Sonnet 3.5');
    expect(modelName('claude-opus-5-5').label).toBe('Opus 5.5');
    expect(modelName('claude-sonnet-4-20250514').label).toBe('Sonnet 4');
    expect(modelName('claude-fable-5-2').family).toBe('Fable');
  });
  it('prices tokens', () => {
    // 1M output on Opus 5.5 = $20
    expect(costOf('claude-opus-5-5', [0, 1_000_000, 0, 0, 0])).toBeCloseTo(20);
    // 1M cache reads on Opus 4.1 = $1.50 (0.1x of $15)
    expect(costOf('claude-opus-4-1-20250805', [0, 0, 0, 0, 1_000_000])).toBeCloseTo(1.5);
    // 1M 5-minute cache writes on Sonnet 4.5 = $3.75
    expect(costOf('claude-sonnet-4-5-20250929', [0, 0, 1_000_000, 0, 0])).toBeCloseTo(3.75);
  });
});

describe('bash', () => {
  it('extracts the command head', () => {
    expect(commandHead('cd app && FOO=1 npm run test -- --watch')).toBe('npm run test');
    expect(commandHead('git push origin main')).toBe('git push');
    expect(commandHead('/usr/bin/python3 -m pytest -q')).toBe('python3 -m pytest');
  });
  it('spots danger', () => {
    expect(dangerOf('rm -rf node_modules')).toContain('rmrf');
    expect(dangerOf('git push -f origin main')).toContain('force-push');
    expect(dangerOf('git commit --no-verify -m wip')).toContain('no-verify');
    expect(dangerOf('ls -la')).toEqual([]);
  });
});

describe('Claude Code parser', () => {
  const base = { sessionId: 's1', cwd: '/Users/alex/code/api-gateway' };
  const text = jsonl([
    { type: 'summary', summary: 'Fix flaky auth tests', leafUuid: 'u4' },
    { ...base, type: 'user', uuid: 'u1', timestamp: '2026-03-01T10:00:00Z', message: { role: 'user', content: 'please fix the tests' } },
    {
      ...base, type: 'assistant', uuid: 'a1', requestId: 'r1', timestamp: '2026-03-01T10:00:05Z',
      message: { id: 'm1', model: 'claude-opus-4-6', content: [{ type: 'text', text: 'You’re absolutely right — on it.' }], usage: { input_tokens: 10, output_tokens: 100, cache_read_input_tokens: 1000, cache_creation_input_tokens: 50 } },
    },
    // same API response, second content block, same usage repeated: must not double count
    {
      ...base, type: 'assistant', uuid: 'a2', requestId: 'r1', timestamp: '2026-03-01T10:00:06Z',
      message: { id: 'm1', model: 'claude-opus-4-6', content: [{ type: 'tool_use', id: 't1', name: 'Edit', input: { file_path: 'src/auth.ts', old_string: 'a\nb', new_string: 'a\nb\nc' } }], usage: { input_tokens: 10, output_tokens: 100, cache_read_input_tokens: 1000, cache_creation_input_tokens: 50 } },
    },
    { ...base, type: 'user', uuid: 'u2', timestamp: '2026-03-01T10:00:10Z', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: 'ok' }] }, toolUseResult: { filePath: 'src/auth.ts', structuredPatch: [{ lines: [' a', ' b', '+c'] }] } },
    {
      ...base, type: 'assistant', uuid: 'a3', requestId: 'r2', timestamp: '2026-03-01T10:00:12Z',
      message: { id: 'm2', model: 'claude-opus-4-6', content: [{ type: 'tool_use', id: 't2', name: 'Bash', input: { command: 'rm -rf dist && npm test' } }], usage: { input_tokens: 1, output_tokens: 10 } },
    },
    { ...base, type: 'user', uuid: 'u3', timestamp: '2026-03-01T10:00:15Z', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't2', is_error: true, content: "The user doesn't want to proceed with this tool use. The tool use was rejected" }] } },
    { ...base, type: 'user', uuid: 'u4', timestamp: '2026-03-01T10:00:16Z', message: { role: 'user', content: [{ type: 'text', text: '[Request interrupted by user for tool use]' }] } },
    { ...base, type: 'user', uuid: 'u5', timestamp: '2026-03-01T10:01:00Z', message: { role: 'user', content: '<command-name>/compact</command-name>\n<command-args></command-args>' } },
    { ...base, type: 'user', uuid: 'u6', isSidechain: true, timestamp: '2026-03-01T10:02:00Z', message: { role: 'user', content: 'sub-agent prompt' } },
    { ...base, type: 'assistant', uuid: 'a9', isApiErrorMessage: true, timestamp: '2026-03-01T11:00:00Z', message: { id: 'x', model: '<synthetic>', content: [{ type: 'text', text: 'Claude AI usage limit reached|1700000000' }] } },
    'not json at all',
  ]);
  // the same session copied into a resumed file
  const ds = parseClaudeCodeJsonl([{ text }, { text }]);

  it('keeps one message and one usage per API response', () => {
    const replies = ds.messages.filter((m) => m.r === 1);
    expect(replies).toHaveLength(2);
    expect(replies[0].u).toEqual([10, 100, 50, 0, 1000]);
  });
  it('counts only your real prompts', () => {
    expect(ds.messages.filter((m) => m.r === 0)).toHaveLength(1);
  });
  it('records events', () => {
    const kinds = ds.events.map((e) => e.k + (e.v ? ':' + e.v : ''));
    expect(kinds).toContain('edit:ts');
    expect(kinds).toContain('danger:rmrf');
    expect(kinds).toContain('bash:rm');
    expect(kinds).toContain('reject');
    expect(kinds).toContain('interrupt');
    expect(kinds).toContain('slash:/compact');
    expect(kinds).toContain('limit');
    const edit = ds.events.find((e) => e.k === 'edit')!;
    expect([edit.n, edit.n2]).toEqual([1, 0]);
  });
  it('names the session from its summary and project from cwd', () => {
    expect(ds.conversations[0].title).toBe('Fix flaky auth tests');
    expect(ds.conversations[0].project).toBe('api-gateway');
  });
});

describe('claude.ai parser', () => {
  const raw = [
    {
      uuid: 'c1',
      name: '',
      created_at: '2026-06-01T08:00:00Z',
      chat_messages: [
        { sender: 'human', text: 'quick question: sourdough starter smells like nail polish?', created_at: '2026-06-01T08:00:00Z', attachments: [{ file_name: 'starter.pdf' }] },
        { sender: 'assistant', content: [{ type: 'text', text: 'Great question — it’s hungry.' }, { type: 'tool_use', name: 'artifacts', input: { command: 'create' } }], created_at: '2026-06-01T08:00:10Z' },
      ],
    },
    { uuid: 'c2', name: 'Empty', chat_messages: [] },
  ];
  const ds = parseClaudeAiExport(raw, { projects: [{}, {}] });
  it('parses conversations and names untitled ones', () => {
    expect(ds.conversations).toHaveLength(1);
    expect(ds.conversations[0].title).toMatch(/^quick question/);
    expect(ds.messages).toHaveLength(2);
    expect(ds.events.map((e) => e.k).sort()).toEqual(['artifact', 'attachment']);
    expect(ds.meta?.chatProjects).toBe(2);
  });
});

describe('topics', () => {
  it('classifies', () => {
    expect(classify('Fix CORS error in Express')).toBe('code');
    expect(classify('Sourdough starter smells weird')).toBe('food');
    expect(classify('PID tuning for balancing robot')).toBe('hardware');
    expect(classify('Lisbon 5-day itinerary')).toBe('travel');
  });
});

describe('streaks', () => {
  it('finds the longest run', () => {
    expect(longestStreak(['2026-01-01', '2026-01-02', '2026-01-04', '2026-01-05', '2026-01-06']).longest).toBe(3);
  });
});

describe('analyze (demo year)', () => {
  const ds = demoDataset(2026);
  const retro = analyze(ds, { year: 2026, plan: 'max5' });

  it('produces totals', () => {
    expect(retro.totals.prompts).toBeGreaterThan(1000);
    expect(retro.totals.hours).toBeGreaterThan(50);
    expect(retro.streak.longest).toBeGreaterThanOrEqual(40);
    expect(retro.topics.length).toBeGreaterThanOrEqual(5);
  });
  it('detects the planted gaps', () => {
    const kinds = retro.gaps.map((g) => g.kind);
    expect(kinds).toContain('vacation');
    expect(kinds).toContain('rival');
    expect(kinds).toContain('limit');
    expect(kinds).toContain('sick');
    const vacation = retro.gaps.find((g) => g.kind === 'vacation')!;
    expect(vacation.days).toBeGreaterThanOrEqual(12);
  });
  it('computes spend and ROI', () => {
    expect(retro.spend.codeUSD).toBeGreaterThan(100);
    expect(retro.spend.chatUSD).toBeGreaterThan(0);
    expect(retro.spend.plan.roi).toBeGreaterThan(0);
  });
  it('finds a robotics era in March', () => {
    expect(retro.eras.find((e) => e.from <= 2 && e.to >= 2)?.topicId).toBe('hardware');
  });
  it('assigns a personality and a roast', () => {
    expect(retro.persona.code).toMatch(/^[NS][BT][RD][PC]$/);
    expect(retro.roast.length).toBeGreaterThanOrEqual(3);
  });
  it('survives a JSON round trip and merge', () => {
    const again = mergeDatasets(JSON.parse(JSON.stringify(ds)));
    const r2 = analyze(again, { year: 2026, plan: 'max5' });
    expect(r2.totals.prompts).toBe(retro.totals.prompts);
    expect(Math.round(r2.spend.totalUSD)).toBe(Math.round(retro.spend.totalUSD));
  });
});

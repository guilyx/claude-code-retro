import { DatasetBuilder } from './dataset';
import { countWords, scanPhrases } from './phrases';
import type { Dataset, UsageTuple } from './types';

/**
 * A fake but plausible year for "Alex", used by the demo button and the tests.
 * Deterministic: same seed, same year. Planted story beats:
 *  - January gym era, March robotics rabbit hole, June sourdough, a long sourdough diary thread
 *  - Feb: mentions ChatGPT, then a week of silence ("seeing other models")
 *  - May: hits the usage limit, then a few days off
 *  - Aug: asks for a Lisbon packing list, then two weeks off
 *  - Oct: asks about a fever, then a few days off
 */

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TITLES: Record<string, string[]> = {
  health: ['Beginner 3-day gym split', 'How much protein do I actually need', 'Why do my knees hurt after running', 'Couch to 5k but make it realistic', 'Is creatine safe', 'Stretch routine for desk goblins'],
  career: ['Negotiate salary for senior role', 'Mock interview: system design', 'Should I quit my job', 'Resume bullet points that slap', 'Reply to recruiter without sounding desperate', 'Performance review self-assessment'],
  hardware: ['PID tuning for balancing robot', 'ESP32 won’t connect to wifi', 'ROS2 navigation stack setup', 'Servo jitter on robot arm', 'Inverse kinematics for 4-DOF arm', 'Which lidar for a tiny robot'],
  money: ['Explain ETFs like I’m 5', 'Should I pay off loan or invest', 'Tax deductions for freelancers', 'Budget spreadsheet formulas', 'Is my rent too high'],
  code: ['Fix CORS error in Express', 'Why is my useEffect running twice', 'Regex to match emails (again)', 'Docker container exits immediately', 'Explain this stack trace', 'Git rebase went horribly wrong', 'SQL query is slow', 'CORS error again??', 'TypeScript generic hell'],
  food: ['Sourdough starter smells like nail polish', 'What can I make with 3 eggs and a lemon', 'Meal prep for the week', 'Is it safe to eat rice left out overnight', 'Fix my flat sourdough'],
  travel: ['Lisbon 5-day itinerary', 'Best pastel de nata in Lisbon', 'Cheap flights in August', 'Do I need a visa for Portugal'],
  writing: ['Make this email sound less passive-aggressive', 'Rewrite my LinkedIn post', 'Wedding toast draft v7', 'Apology email to landlord', 'Make it shorter. Even shorter.'],
  deep: ['Are we living in a simulation', 'Is it ethical to eat octopus', 'What is consciousness, really', 'Why do we dream'],
  business: ['Pitch deck for my side project', 'Pricing page strategy', 'Landing page copy that converts', 'Competitor analysis for my app'],
  creative: ['D&D campaign villain backstory', 'Write a poem about my cat’s disdain', 'Worldbuilding a city on a giant turtle'],
  love: ['Gift ideas for partner who has everything', 'What to text after a first date', 'Anniversary dinner plan'],
  home: ['Monstera leaves turning yellow', 'Fix leaking faucet', 'Small apartment furniture layout'],
  fun: ['Chess opening for lazy people', 'Movie night picks', 'Riddles for a pub quiz'],
};

// the "something different" topic for each month
const MONTH_TOPIC = ['health', 'career', 'hardware', 'money', 'code', 'food', 'travel', 'travel', 'writing', 'deep', 'business', 'love'];

const OPENERS = ['', '', 'quick question: ', 'hey, ', 'ok so ', 'please help: ', 'random question but ', ''];
const CLOSERS = ['', '', ' please', ' thanks!', '?', ' lol', ' — be honest', ''];
const FOLLOWUPS = [
  'can you make it shorter?', 'still doesn’t work', 'are you sure?', 'perfect, thanks!', 'ok now explain it like I’m 5',
  'what about edge cases', 'please try again', 'thank you!!', 'hmm that’s wrong', 'lol ok', 'go deeper', 'nice. next step?',
  'wait, why?', 'can you give me a table', 'that’s brilliant thanks', 'ugh same error', 'ok and if I’m lazy?',
  'ok', 'makes sense', 'and then?', 'give me an example', 'what would you do', 'compare the two options', 'nice',
  'can you turn that into a checklist', 'what’s the catch', 'how long would that take',
];
const CODE_TASKS: [string, string][] = [
  ['Fix flaky auth tests', 'the auth tests fail randomly on CI, can you find out why please'],
  ['Add retry with backoff to fetch client', 'add a retry with exponential backoff to the fetch client'],
  ['Speed up the /search endpoint', 'why is the /search endpoint so slow, it takes 4s'],
  ['Refactor the parser into modules', 'refactor parser.ts into smaller modules, it is 2000 lines'],
  ['Migrate to TypeScript strict mode', 'turn on strict mode and fix all the errors please'],
  ['Inverse kinematics solver', 'write an inverse kinematics solver for the 4-DOF arm'],
  ['Servo jitter debugging', 'the servos jitter when the arm holds still, still doesn’t work after the last fix'],
  ['Dark mode for the landing page', 'add a dark mode toggle to the landing page'],
  ['Fix the CORS error (again)', 'CORS error again. wtf. it worked yesterday'],
  ['Neovim config cleanup', 'clean up my neovim config, it takes 3 seconds to start'],
  ['Write the README', 'please write a README for this repo'],
  ['Docker build is 2GB', 'why is the docker image 2GB, make it smaller'],
  ['Add rate limiting middleware', 'add rate limiting to the API, 100 req/min per key'],
  ['Story cards animations', 'make the story cards animate in like spotify wrapped'],
];

const CODE_PROMPTS = [
  'fix the failing tests in the auth module please', 'add a retry with backoff to the fetch client', 'why is this endpoint so slow',
  'refactor this into smaller functions', 'still failing, same error', 'ultrathink about the caching strategy', 'you’re wrong, the bug is in the parser',
  'write tests for the new route', 'make the build pass', 'rename this everywhere', 'add types to this file', 'ok commit that',
  'wtf why did that delete the config', 'please update the README', 'can you check this suggestion, it looks off',
];
const NEUTRAL = [
  'Here’s a cleaner approach. ',
  'Short answer: yes, with a caveat. ',
  'Done. The change is in and the tests pass. ',
  'Let me walk through it. ',
  'Good catch. Here’s the fix. ',
  'There are three options here. ',
];
const TICS = [
  'Great question — here’s how I’d think about it. ',
  'You’re absolutely right! I missed that — let me fix it. ',
  'Perfect! The change is in. ',
  'Let’s delve into this step by step. ',
  'I apologize for the confusion — here’s the corrected version. ',
];
const LOREM = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore. ';
const PAD = [
  '',
  ' here is the error I get: TypeError: Cannot read properties of undefined (reading map) at render (App.tsx:42:17)',
  ' for context this is for the onboarding flow, we have about 40k users and the old version was way too slow on mobile',
  ' I tried restarting it, clearing the cache and reinstalling but nothing changed and I am running out of ideas here',
  ' keep it simple, I need to ship this today and my manager is already asking about it',
];

const PROJECTS: { name: string; ext: string[]; weight: number }[] = [
  { name: 'api-gateway', ext: ['ts', 'ts', 'ts', 'sql', 'json', 'yml'], weight: 5 },
  { name: 'robot-arm', ext: ['py', 'py', 'cpp', 'yaml'], weight: 3 },
  { name: 'claude-mixtape', ext: ['tsx', 'ts', 'css', 'md'], weight: 3 },
  { name: 'landing-page', ext: ['tsx', 'css', 'html', 'md'], weight: 2 },
  { name: 'dotfiles', ext: ['sh', 'lua', 'toml'], weight: 1 },
];
const TOOLS = ['Read', 'Read', 'Read', 'Edit', 'Edit', 'Bash', 'Bash', 'Grep', 'Glob', 'Write', 'TodoWrite', 'Task', 'WebFetch'];
const BASH = ['npm test', 'git status', 'git diff', 'npm run build', 'git add', 'git commit', 'ls', 'pytest', 'docker compose', 'npm run lint', 'cat', 'git log', 'cargo test', 'git push'];

function modelFor(month: number, r: () => number): string {
  const roll = r();
  if (month < 3) return roll < 0.75 ? 'claude-opus-4-6' : 'claude-sonnet-4-6';
  if (month < 6) return roll < 0.7 ? 'claude-opus-4-7' : roll < 0.95 ? 'claude-sonnet-5' : 'claude-haiku-4-5';
  if (month < 9) return roll < 0.75 ? 'claude-opus-4-8' : 'claude-sonnet-5';
  return roll < 0.7 ? 'claude-opus-5-5' : roll < 0.93 ? 'claude-sonnet-5-5' : 'claude-haiku-5-5';
}

const SILENT: [number, number, number, number][] = [
  // month, day, to month, to day (inclusive, 0-based months)
  [1, 9, 1, 15],
  [4, 18, 4, 22],
  [7, 3, 7, 16],
  [9, 12, 9, 17],
];

function isSilent(d: Date): boolean {
  return SILENT.some(([m1, d1, m2, d2]) => {
    const a = new Date(d.getFullYear(), m1, d1).getTime();
    const b = new Date(d.getFullYear(), m2, d2).getTime();
    return d.getTime() >= a && d.getTime() <= b;
  });
}

export function demoDataset(year = new Date().getFullYear(), seed = 2026): Dataset {
  const r = rng(seed);
  const pick = <T>(xs: T[]): T => xs[Math.floor(r() * xs.length)];
  const b = new DatasetBuilder();
  b.source('chat');
  b.source('code');
  let convN = 0;

  const say = (t: number, ci: number, role: 0 | 1, text: string, model?: string, u?: UsageTuple) => {
    const scan = scanPhrases(text, role);
    b.msg({
      t,
      c: ci,
      r: role,
      n: text.length,
      w: countWords(text),
      ...(model ? { m: b.model(model) } : {}),
      ...(u ? { u } : {}),
      ...(scan.hits ? { h: scan.hits } : {}),
      ...(scan.rival ? { rv: scan.rival, q: scan.quote } : {}),
    });
  };

  const hourPick = (night: number) => {
    const x = r();
    if (x < night) return pick([22, 23, 23, 0, 0, 1, 1, 2, 3]);
    if (x < night + 0.12) return pick([7, 8, 8]);
    return pick([9, 10, 11, 13, 14, 15, 16, 17, 19, 20, 21]);
  };

  const chat = (start: number, title: string, prompts: number, firstText?: string) => {
    const ci = b.conv(`demo-chat-${convN++}`, () => ({ surface: 'chat', title, snippet: '' }));
    let t = start;
    for (let i = 0; i < prompts; i++) {
      const text = i === 0 ? (firstText ?? `${pick(OPENERS)}${title.toLowerCase()}${pick(CLOSERS)}${pick(PAD)}`) : pick(FOLLOWUPS) + (r() < 0.4 ? pick(PAD) : '');
      if (i === 0) b.ds.conversations[ci].snippet = text.slice(0, 240);
      say(t, ci, 0, text);
      t += 20_000 + r() * 40_000;
      const reply = (r() < 0.22 ? pick(TICS) : pick(NEUTRAL)) + LOREM.repeat(3 + Math.floor(r() * 12)) + (r() < 0.5 ? 'One more thing — ' : '');
      say(t, ci, 1, reply);
      t += 60_000 + r() * 240_000;
      if (r() < 0.03) b.event({ t, k: 'artifact', c: ci });
      if (r() < 0.04) b.event({ t, k: 'attachment', v: pick(['image', 'pdf', 'png', 'csv']), c: ci });
      if (r() < 0.05) b.event({ t, k: 'search', c: ci });
    }
    return ci;
  };

  const codeSession = (start: number, month: number, prompts: number, limitAtEnd = false) => {
    const proj = (() => {
      const total = PROJECTS.reduce((a, p) => a + p.weight + (p.name === 'robot-arm' && month === 2 ? 12 : 0), 0);
      let x = r() * total;
      for (const p of PROJECTS) {
        x -= p.weight + (p.name === 'robot-arm' && month === 2 ? 12 : 0);
        if (x <= 0) return p;
      }
      return PROJECTS[0];
    })();
    const [title, first] = pick(CODE_TASKS);
    const ci = b.conv(`demo-code-${convN++}`, () => ({ surface: 'code', title, project: proj.name, snippet: first }));
    let t = start;
    let ctx = 25_000 + r() * 30_000;
    const model = modelFor(month, r);
    for (let i = 0; i < prompts; i++) {
      say(t, ci, 0, i === 0 ? first + pick(PAD) : pick(CODE_PROMPTS) + (r() < 0.5 ? pick(PAD) : ''));
      if (r() < 0.05) b.event({ t, k: 'slash', v: pick(['/clear', '/compact', '/model', '/review', '/init', '/cost']), c: ci });
      const steps = 3 + Math.floor(r() * 8);
      for (let s = 0; s < steps; s++) {
        t += 4_000 + r() * 30_000;
        ctx += 1_500 + r() * 14_000;
        const out = Math.floor(200 + r() * 2600);
        const u: UsageTuple = [Math.floor(3 + r() * 20), out, Math.floor(300 + r() * 4000), 0, Math.floor(ctx)];
        const text = s === steps - 1 ? (r() < 0.3 ? pick(TICS) : pick(NEUTRAL)) + 'Tests are green.' : r() < 0.5 ? 'Let me check that first. ' : '';
        say(t, ci, 1, text, model, u);
        const tool = pick(TOOLS);
        b.event({ t, k: 'tool', v: tool, c: ci });
        if (tool === 'Bash') {
          b.event({ t, k: 'bash', v: pick(BASH), c: ci });
          if (r() < 0.004) b.event({ t, k: 'danger', v: pick(['rmrf', 'force-push', 'no-verify', 'sudo']), c: ci });
        }
        if (tool === 'Edit' || tool === 'Write') {
          if (r() < 0.06) b.event({ t, k: 'reject', c: ci });
          else b.event({ t, k: 'edit', v: pick(proj.ext), n: Math.floor(2 + r() * (tool === 'Write' ? 160 : 30)), n2: Math.floor(r() * 18), c: ci });
        }
        if (tool === 'Task') b.event({ t, k: 'subagent', c: ci });
        if (r() < 0.015) b.event({ t, k: 'toolError', c: ci });
      }
      if (r() < 0.07) b.event({ t, k: 'interrupt', c: ci });
      if (ctx > 400_000) {
        b.event({ t, k: 'slash', v: '/compact (auto)', c: ci });
        ctx = 45_000;
      }
      t += 30_000 + r() * 300_000;
    }
    if (limitAtEnd) b.event({ t, k: 'limit', c: ci });
    return t;
  };

  const lastDay = new Date(year, 11, 20);
  const sourdoughCi = b.conv('demo-sourdough', () => ({
    surface: 'chat',
    title: 'Sourdough starter diary 🍞',
    snippet: 'ok my starter is alive. please keep a diary with me',
  }));
  const sourdoughDays = new Set<number>();
  for (let i = 0; i < 16; i++) sourdoughDays.add(150 + Math.floor(r() * 60));

  for (let d = new Date(year, 0, 1); d <= lastDay; d.setDate(d.getDate() + 1)) {
    if (isSilent(d)) continue;
    const month = d.getMonth();
    const dow = d.getDay();
    const weekend = dow === 0 || dow === 6;
    const doy = Math.round((d.getTime() - new Date(year, 0, 1).getTime()) / 86_400_000);
    const streak = doy >= 60 && doy <= 105; // the March-April robotics streak
    if (!streak && r() > (weekend ? 0.55 : 0.88)) continue;
    const at = (h: number) => new Date(year, month, d.getDate(), h, Math.floor(r() * 60), Math.floor(r() * 60)).getTime();

    const bigDay = month === 2 && d.getDate() === 14;
    // chats
    const nChats = bigDay ? 9 : Math.max(streak ? 1 : 0, Math.floor(r() * (weekend ? 3 : 2.4)) + (r() < 0.3 ? 1 : 0));
    for (let i = 0; i < nChats; i++) {
      const topic = r() < 0.45 ? MONTH_TOPIC[month] : pick(Object.keys(TITLES));
      const long = r() < 0.04;
      chat(at(hourPick(0.27)), pick(TITLES[topic]), long ? 20 + Math.floor(r() * 50) : 1 + Math.floor(r() * 7));
    }
    if (sourdoughDays.has(doy)) {
      const t = at(hourPick(0.2));
      say(t, sourdoughCi, 0, pick(['day 4: it doubled!! thanks', 'smells like nail polish again?', 'ok feeding schedule please', 'it’s flat. still doesn’t work']));
      say(t + 40_000, sourdoughCi, 1, 'Great question — sourdough is mostly patience. ' + 'Keep it warm — 24–26°C is ideal. '.repeat(4));
    }
    // code sessions
    const nCode = bigDay ? 8 : weekend ? (r() < 0.3 ? 1 : 0) : Math.floor(r() * 2.6);
    for (let i = 0; i < nCode; i++) {
      codeSession(at(hourPick(month === 2 ? 0.45 : 0.25)), month, 3 + Math.floor(r() * 22));
    }
  }

  // planted story beats
  const T = (m: number, day: number, h: number, min = 7) => new Date(year, m, day, h, min).getTime();
  chat(T(1, 7, 23, 41), 'Regex for phone numbers', 3, 'ok chatgpt gave me this regex for phone numbers and it’s wrong. can you fix it please');
  chat(T(1, 8, 21, 2), 'Compare answers', 2, 'honestly gemini explained this better yesterday, try again?');
  chat(T(1, 16, 9, 15), 'Back again', 4, 'ok I’m back. chatgpt said my regex was fine but it is NOT. please help');
  codeSession(T(4, 16, 22), 4, 30, true);
  codeSession(T(4, 17, 9), 4, 25, true);
  chat(T(6, 28, 20, 30), 'Lisbon 5-day itinerary', 8);
  chat(T(7, 2, 21, 50), 'Packing list for Lisbon', 5, 'quick question: packing list for Lisbon in August? carry-on only please');
  chat(T(9, 11, 19, 12), 'Fever and sore throat, should I worry', 4, 'I have a fever and a sore throat. should I worry? also can I still go to the gym lol');
  chat(T(10, 3, 4, 12), 'Why is my sourdough flat at 4am', 6, 'why is my sourdough flat. it is 4am. I can’t sleep. please');

  const ds = b.finish();
  ds.meta = { generator: 'claude-mixtape demo', createdAt: Date.now(), demo: true, chatProjects: 6 };
  return ds;
}

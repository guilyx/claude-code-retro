import { modelName } from '../models';
import { costOf, DEFAULT_PRICE, PLANS, type PlanId } from '../pricing';
import { classify, OTHER_TOPIC, TOPIC_BY_ID, TOPICS } from '../topics';
import { PHRASE_KEYS, type Dataset, type PhraseKey, type Surface } from '../types';
import { bookEquivalent, hoursEquivalent, spendEquivalents } from './fun';
import { detectGaps, type DayInfo } from './gaps';
import { personaFor } from './persona';
import { mannersScore, roastLines } from './roast';
import { activeMinutes, dateKey, daysBetween, hourLabel, longestStreak, weekday } from './time';
import type {
  AnalyzeOptions,
  ChatStats,
  CodeStats,
  Era,
  ModelShare,
  NamedCount,
  Retro,
  Spend,
  ThreadRef,
  TopicShare,
} from './types';

export * from './types';

const LANGS: Record<string, [string, string]> = {
  ts: ['TypeScript', '#3178C6'], tsx: ['TypeScript', '#3178C6'], mts: ['TypeScript', '#3178C6'],
  js: ['JavaScript', '#E8C33A'], jsx: ['JavaScript', '#E8C33A'], mjs: ['JavaScript', '#E8C33A'], cjs: ['JavaScript', '#E8C33A'],
  py: ['Python', '#3572A5'], ipynb: ['Jupyter', '#DA5B0B'], rs: ['Rust', '#B7410E'], go: ['Go', '#00ADD8'],
  java: ['Java', '#B07219'], kt: ['Kotlin', '#A97BFF'], swift: ['Swift', '#F05138'], rb: ['Ruby', '#CC342D'],
  php: ['PHP', '#777BB4'], cs: ['C#', '#178600'], c: ['C/C++', '#555555'], h: ['C/C++', '#555555'],
  cpp: ['C/C++', '#555555'], cc: ['C/C++', '#555555'], hpp: ['C/C++', '#555555'],
  css: ['CSS', '#663399'], scss: ['CSS', '#663399'], less: ['CSS', '#663399'],
  html: ['HTML', '#E34C26'], vue: ['Vue', '#41B883'], svelte: ['Svelte', '#FF3E00'],
  md: ['Markdown', '#6B6B6B'], mdx: ['Markdown', '#6B6B6B'],
  json: ['Config', '#9A8C7A'], yaml: ['Config', '#9A8C7A'], yml: ['Config', '#9A8C7A'], toml: ['Config', '#9A8C7A'],
  sql: ['SQL', '#E38C00'], sh: ['Shell', '#89E051'], bash: ['Shell', '#89E051'], zsh: ['Shell', '#89E051'],
  tf: ['Terraform', '#7B42BC'], lua: ['Lua', '#000080'], dart: ['Dart', '#00B4AB'], ex: ['Elixir', '#6E4A7E'],
  exs: ['Elixir', '#6E4A7E'], scala: ['Scala', '#C22D40'], r: ['R', '#198CE7'], jl: ['Julia', '#A270BA'],
};

const TECH = new Set(['code', 'data', 'hardware']);
const IMAGE_EXT = new Set(['image', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'heic']);

interface ConvStat {
  i: number;
  prompts: number;
  msgs: number;
  first: number;
  last: number;
  days: Set<string>;
  ts: number[];
  topic: string;
  usd: number;
}

function top(map: Map<string, number>, n = 10): NamedCount[] {
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([name, count]) => ({ name, count }));
}

function inc(map: Map<string, number>, key: string, by = 1) {
  map.set(key, (map.get(key) ?? 0) + by);
}

function median(xs: number[]): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function analyze(ds: Dataset, opts: AnalyzeOptions): Retro {
  const { year } = opts;
  const y0 = new Date(year, 0, 1).getTime();
  const y1 = new Date(year + 1, 0, 1).getTime();
  const msgs = ds.messages.filter((m) => m.t >= y0 && m.t < y1);
  const events = ds.events.filter((e) => e.t >= y0 && e.t < y1);
  const convs = ds.conversations;

  // ---- per conversation -------------------------------------------------
  const stats = new Map<number, ConvStat>();
  for (const m of msgs) {
    let s = stats.get(m.c);
    if (!s) {
      s = { i: m.c, prompts: 0, msgs: 0, first: m.t, last: m.t, days: new Set(), ts: [], topic: '', usd: 0 };
      stats.set(m.c, s);
    }
    if (m.s) continue;
    s.msgs++;
    if (m.r === 0) s.prompts++;
    s.days.add(dateKey(m.t));
    s.ts.push(m.t);
    if (m.t < s.first) s.first = m.t;
    if (m.t > s.last) s.last = m.t;
  }
  const active = [...stats.values()].filter((s) => s.prompts > 0);
  for (const s of active) {
    const c = convs[s.i];
    s.topic = c.topic && TOPIC_BY_ID[c.topic] ? c.topic : classify(c.title, c.snippet, c.surface);
  }
  const topicOf = (ci: number) => stats.get(ci)?.topic || 'other';

  // ---- totals & time ----------------------------------------------------
  const visible = msgs.filter((m) => !m.s);
  const prompts = visible.filter((m) => m.r === 0);
  const replies = visible.filter((m) => m.r === 1);
  const wordsTyped = prompts.reduce((a, m) => a + m.w, 0);
  const wordsReceived = replies.reduce((a, m) => a + m.w, 0);

  const daily: Record<string, number> = {};
  const hourWeekday = Array.from({ length: 7 }, () => new Array(24).fill(0));
  const hourly = new Array(24).fill(0);
  const monthly = new Array(12).fill(0);
  const monthlyBySurface: Record<Surface, number[]> = { chat: new Array(12).fill(0), code: new Array(12).fill(0) };
  const dayConvs = new Map<string, Map<number, number>>();
  const monthTopic = Array.from({ length: 12 }, () => new Map<string, number>());

  for (const m of prompts) {
    const key = dateKey(m.t);
    const d = new Date(m.t);
    const h = d.getHours();
    daily[key] = (daily[key] ?? 0) + 1;
    hourWeekday[weekday(m.t)][h]++;
    hourly[h]++;
    monthly[d.getMonth()]++;
    monthlyBySurface[convs[m.c].surface][d.getMonth()]++;
    let dc = dayConvs.get(key);
    if (!dc) dayConvs.set(key, (dc = new Map()));
    dc.set(m.c, (dc.get(m.c) ?? 0) + 1);
    inc(monthTopic[d.getMonth()], topicOf(m.c));
  }

  const dayKeys = Object.keys(daily).sort();
  const firstDate = dayKeys[0] ?? `${year}-01-01`;
  const lastDate = dayKeys[dayKeys.length - 1] ?? `${year}-12-31`;
  const streak = longestStreak(dayKeys);
  const titlesOn = (key: string, n = 3) =>
    [...(dayConvs.get(key) ?? new Map<number, number>()).entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([ci]) => convs[ci].title)
      .filter((t, i, all) => all.indexOf(t) === i)
      .slice(0, n);
  let busiest = { date: firstDate, count: 0, titles: [] as string[] };
  for (const k of dayKeys) if (daily[k] > busiest.count) busiest = { date: k, count: daily[k], titles: [] };
  busiest.titles = titlesOn(busiest.date);

  const minutes = activeMinutes(visible.map((m) => m.t));
  const hours = Math.round(minutes / 6) / 10;

  // ---- chronotype -------------------------------------------------------
  const P = prompts.length || 1;
  const sumHours = (from: number, to: number) => {
    let s = 0;
    for (let h = from; h <= to; h++) s += hourly[h];
    return s;
  };
  const afterMidnightPct = sumHours(0, 4) / P;
  const nightPct = (sumHours(0, 4) + sumHours(22, 23)) / P;
  const morningPct = sumHours(5, 9) / P;
  let weekend = 0;
  let workHours = 0;
  for (let wd = 0; wd < 7; wd++)
    for (let h = 0; h < 24; h++) {
      if (wd >= 5) weekend += hourWeekday[wd][h];
      else if (h >= 9 && h < 18) workHours += hourWeekday[wd][h];
    }
  const weekendPct = weekend / P;
  const peakHour = hourly.indexOf(Math.max(...hourly));
  let chronoLabel: [string, string, string];
  if (afterMidnightPct >= 0.15) chronoLabel = ['3AM Gremlin', '🧌', 'Your best ideas arrive when everyone else is asleep. So do your worst.'];
  else if (nightPct >= 0.28) chronoLabel = ['Night Owl', '🦉', 'The sun goes down, the prompts go up.'];
  else if (morningPct >= 0.22) chronoLabel = ['Early Bird', '🐦', 'Coffee, Claude, then the rest of the world.'];
  else if (workHours / P >= 0.7) chronoLabel = ['9-to-5er', '💼', 'Claude is your coworker. You clock out on time. Rare.'];
  else if (sumHours(18, 21) / P >= 0.3) chronoLabel = ['Sunset Chaser', '🌇', 'Day job by day, Claude by golden hour.'];
  else chronoLabel = ['Afternoon Drifter', '☀️', 'Post-lunch curiosity is your peak state.'];

  let latestPrompt: Retro['chrono']['latestPrompt'];
  {
    let best = -1;
    let bestT = 0;
    let bestC = 0;
    for (const m of prompts) {
      const d = new Date(m.t);
      const mins = d.getHours() * 60 + d.getMinutes();
      const score = mins < 5 * 60 ? mins + 24 * 60 : mins; // 1am beats 11pm
      if (score > best) {
        best = score;
        bestT = m.t;
        bestC = m.c;
      }
    }
    if (best >= 0) {
      const d = new Date(bestT);
      const mm = d.getMinutes();
      latestPrompt = {
        time: hourLabel(d.getHours()).replace(' ', `:${mm < 10 ? '0' : ''}${mm} `),
        title: convs[bestC].title,
      };
    }
  }

  // ---- topics & eras ----------------------------------------------------
  const topicWeight = new Map<string, number>();
  const topicCount = new Map<string, number>();
  for (const s of active) {
    inc(topicWeight, s.topic, 1 + Math.log2(1 + s.prompts));
    inc(topicCount, s.topic);
  }
  const totalWeight = [...topicWeight.values()].reduce((a, b) => a + b, 0) || 1;
  const topics: TopicShare[] = [...topicWeight.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([id, w]) => {
      const t = TOPIC_BY_ID[id] ?? OTHER_TOPIC;
      return { id, label: t.label, emoji: t.emoji, color: t.color, count: topicCount.get(id) ?? 0, pct: w / totalWeight };
    });
  // "other" never leads the top 5 if anything else exists
  const otherIdx = topics.findIndex((t) => t.id === 'other');
  if (otherIdx === 0 && topics.length > 1) topics.push(topics.shift()!);

  const yearShare = new Map<string, number>();
  for (const mt of monthTopic) for (const [id, n] of mt) inc(yearShare, id, n);
  const eras: Era[] = [];
  for (let mo = 0; mo < 12; mo++) {
    const mt = monthTopic[mo];
    const total = [...mt.values()].reduce((a, b) => a + b, 0);
    if (!total) continue;
    let best = '';
    let bestScore = -1;
    for (const [id, n] of mt) {
      if (id === 'other') continue;
      const share = n / total;
      if (share < 0.1 && mt.size > 1) continue;
      const ratio = share / ((yearShare.get(id) ?? 1) / P);
      const score = ratio * Math.sqrt(share);
      if (score > bestScore) {
        best = id;
        bestScore = score;
      }
    }
    if (!best) best = [...mt.entries()].sort((a, b) => b[1] - a[1])[0][0];
    const t = TOPIC_BY_ID[best] ?? OTHER_TOPIC;
    const prev = eras[eras.length - 1];
    if (prev && prev.topicId === best && prev.to === mo - 1) prev.to = mo;
    else eras.push({ from: mo, to: mo, topicId: best, label: `The ${t.era} Era`, emoji: t.emoji, color: t.color });
  }

  // ---- threads ----------------------------------------------------------
  const ref = (s: ConvStat | undefined): ThreadRef | undefined => {
    if (!s) return undefined;
    const c = convs[s.i];
    return {
      title: c.title,
      surface: c.surface,
      project: c.project,
      messages: s.msgs,
      prompts: s.prompts,
      days: s.days.size,
      date: dateKey(s.first),
      lastDate: dateKey(s.last),
      spanDays: daysBetween(dateKey(s.first), dateKey(s.last)) + 1,
    };
  };
  const by = <T>(xs: T[], score: (x: T) => number) => xs.reduce<T | undefined>((b, x) => (!b || score(x) > score(b) ? x : b), undefined);
  const repeatCands = active.filter((s) => s.days.size >= 2);
  const threads = {
    onRepeat: ref(by(repeatCands, (s) => s.days.size * 1000 + s.prompts)),
    longest: ref(by(active, (s) => s.prompts * 1000 + s.msgs)),
    first: ref(by(active, (s) => -s.first)),
    last: ref(by(active, (s) => s.last)),
  };

  // ---- phrases & rivals -------------------------------------------------
  const phrases = Object.fromEntries(PHRASE_KEYS.map((k) => [k, 0])) as Record<PhraseKey, number>;
  const rivalCount = new Map<string, number>();
  const rivalMentions: { day: string; rival: string; quote: string }[] = [];
  for (const m of visible) {
    if (m.h) for (const [k, v] of Object.entries(m.h)) phrases[k as PhraseKey] += v ?? 0;
    if (m.r === 0 && m.rv) {
      inc(rivalCount, m.rv);
      rivalMentions.push({ day: dateKey(m.t), rival: m.rv, quote: m.q ?? '' });
    }
  }
  const rivals = top(rivalCount);
  const rivalQuotes: Retro['rivalQuotes'] = [];
  for (let i = rivalMentions.length - 1; i >= 0 && rivalQuotes.length < 3; i--) {
    const r = rivalMentions[i];
    if (r.quote && !rivalQuotes.some((q) => q.rival === r.rival)) rivalQuotes.push({ rival: r.rival, quote: r.quote, date: r.day });
  }

  // ---- gaps -------------------------------------------------------------
  const dayInfo = new Map<string, DayInfo>();
  for (const k of dayKeys) {
    const entries = [...(dayConvs.get(k) ?? new Map<number, number>()).entries()].sort((a, b) => b[1] - a[1]);
    dayInfo.set(k, { prompts: daily[k], titles: entries.map(([ci]) => convs[ci].title), topics: entries.map(([ci]) => topicOf(ci)) });
  }
  const limitDays = new Set(events.filter((e) => e.k === 'limit').map((e) => dateKey(e.t)));
  const gaps = detectGaps({ days: dayInfo, rivalMentions, limitDays });
  const daysInRange = dayKeys.length ? daysBetween(firstDate, lastDate) + 1 : 0;

  // ---- spend ------------------------------------------------------------
  const byModelUsd = new Map<string, { label: string; family: string; usd: number; tokens: number; estimated?: boolean }>();
  const byMonth = new Array(12).fill(0);
  const byDay = new Map<string, number>();
  const tokens = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 };
  let codeUSD = 0;
  let chatUSD = 0;
  const chatCtx = new Map<number, { ctx: number; pending: number }>();
  const SYSTEM_TOKENS = 2500;
  const priceIn = DEFAULT_PRICE.input / 1e6;
  const priceOut = DEFAULT_PRICE.output / 1e6;
  for (const m of msgs) {
    let usd = 0;
    const surface = convs[m.c].surface;
    if (m.u) {
      const id = m.m !== undefined ? ds.models[m.m] : undefined;
      usd = costOf(id, m.u);
      const name = id ? modelName(id) : { label: 'Unknown model', family: 'Other' };
      const tk = m.u[0] + m.u[1] + m.u[2] + m.u[3] + m.u[4];
      const cur = byModelUsd.get(name.label) ?? { label: name.label, family: name.family, usd: 0, tokens: 0 };
      cur.usd += usd;
      cur.tokens += tk;
      byModelUsd.set(name.label, cur);
      tokens.input += m.u[0];
      tokens.output += m.u[1];
      tokens.cacheWrite += m.u[2] + m.u[3];
      tokens.cacheRead += m.u[4];
      codeUSD += usd;
    } else if (surface === 'chat' && !m.s) {
      // claude.ai has no token counts: estimate ~4 chars/token, Sonnet-class pricing,
      // earlier context re-read at the cache price
      let st = chatCtx.get(m.c);
      if (!st) chatCtx.set(m.c, (st = { ctx: SYSTEM_TOKENS, pending: 0 }));
      const tk = Math.ceil(m.n / 4);
      if (m.r === 0) st.pending += tk;
      else {
        usd = st.ctx * priceIn * 0.1 + st.pending * priceIn + tk * priceOut;
        tokens.input += st.pending;
        tokens.cacheRead += st.ctx;
        tokens.output += tk;
        st.ctx += st.pending + tk;
        st.pending = 0;
        chatUSD += usd;
      }
    }
    if (usd) {
      byMonth[new Date(m.t).getMonth()] += usd;
      const k = dateKey(m.t);
      byDay.set(k, (byDay.get(k) ?? 0) + usd);
      const s = stats.get(m.c);
      if (s) s.usd += usd;
    }
  }
  if (chatUSD > 0) {
    byModelUsd.set('claude.ai chats', { label: 'claude.ai chats', family: 'Chat', usd: chatUSD, tokens: 0, estimated: true });
  }
  tokens.total = tokens.input + tokens.output + tokens.cacheRead + tokens.cacheWrite;
  const totalUSD = codeUSD + chatUSD;
  const hasCode = ds.sources.includes('code');
  const planId: PlanId = opts.plan ?? (hasCode ? 'max5' : 'pro');
  const plan = PLANS.find((p) => p.id === planId) ?? PLANS[1];
  const planMonthly = opts.planMonthly ?? plan.monthly;
  const activeMonths = new Set(dayKeys.map((k) => k.slice(0, 7))).size;
  const paid = planMonthly * activeMonths;
  let priciestDay: Spend['priciestDay'];
  for (const [date, usd] of byDay) if (!priciestDay || usd > priciestDay.usd) priciestDay = { date, usd };
  const priciestStat = by([...stats.values()], (s) => s.usd);
  const spend: Spend = {
    totalUSD,
    codeUSD,
    chatUSD,
    byModel: [...byModelUsd.values()].sort((a, b) => b.usd - a.usd),
    byMonth,
    tokens,
    priciestDay,
    priciestThread:
      priciestStat && priciestStat.usd > 0
        ? { title: convs[priciestStat.i].title, usd: priciestStat.usd, surface: convs[priciestStat.i].surface }
        : undefined,
    plan: { id: planId, label: plan.label, monthly: planMonthly, months: activeMonths, paid, roi: paid > 0 ? totalUSD / paid : null },
    equivalents: spendEquivalents(totalUSD),
  };

  // ---- models -----------------------------------------------------------
  const modelAgg = new Map<string, ModelShare>();
  let modelTotal = 0;
  for (const m of replies) {
    if (m.m === undefined) continue;
    const id = ds.models[m.m];
    const nm = modelName(id);
    const mo = new Date(m.t).getMonth();
    const cur = modelAgg.get(nm.label) ?? { id, label: nm.label, family: nm.family, count: 0, pct: 0, usd: 0, firstMonth: mo, lastMonth: mo };
    cur.count++;
    cur.firstMonth = Math.min(cur.firstMonth, mo);
    cur.lastMonth = Math.max(cur.lastMonth, mo);
    modelAgg.set(nm.label, cur);
    modelTotal++;
  }
  const models = [...modelAgg.values()]
    .map((m) => ({ ...m, pct: m.count / (modelTotal || 1), usd: byModelUsd.get(m.label)?.usd ?? 0 }))
    .sort((a, b) => b.count - a.count);

  // ---- Claude Code ------------------------------------------------------
  let code: CodeStats | undefined;
  const codeActive = active.filter((s) => convs[s.i].surface === 'code');
  if (codeActive.length) {
    const tools = new Map<string, number>();
    const bash = new Map<string, number>();
    const slash = new Map<string, number>();
    const danger: Record<string, number> = {};
    const langLines = new Map<string, number>();
    let linesAdded = 0;
    let linesRemoved = 0;
    let edits = 0;
    const counts = { interrupt: 0, reject: 0, toolError: 0, limit: 0, subagent: 0, compact: 0 };
    for (const e of events) {
      switch (e.k) {
        case 'tool':
          inc(tools, e.v ?? '?');
          break;
        case 'bash':
          inc(bash, e.v ?? '?');
          break;
        case 'slash':
          if (e.v?.startsWith('/compact')) counts.compact++;
          inc(slash, e.v === '/compact (auto)' ? '/compact' : (e.v ?? '?'));
          break;
        case 'danger':
          danger[e.v ?? '?'] = (danger[e.v ?? '?'] ?? 0) + 1;
          break;
        case 'edit': {
          edits++;
          linesAdded += e.n ?? 0;
          linesRemoved += e.n2 ?? 0;
          const lang = LANGS[e.v ?? '']?.[0] ?? 'Other';
          inc(langLines, lang, (e.n ?? 0) + (e.n2 ?? 0) * 0.5);
          break;
        }
        case 'interrupt':
          counts.interrupt++;
          break;
        case 'reject':
          counts.reject++;
          break;
        case 'toolError':
          counts.toolError++;
          break;
        case 'limit':
          counts.limit++;
          break;
        case 'subagent':
          counts.subagent++;
          break;
      }
    }
    const langTotal = [...langLines.values()].reduce((a, b) => a + b, 0) || 1;
    const langColor = (name: string) => Object.values(LANGS).find(([n]) => n === name)?.[1] ?? '#8A8178';
    const projects = new Map<string, { name: string; prompts: number; sessions: number; days: Set<string>; usd: number }>();
    let longest: CodeStats['longestSession'];
    for (const s of codeActive) {
      const c = convs[s.i];
      const name = c.project ?? 'unknown';
      const p = projects.get(name) ?? { name, prompts: 0, sessions: 0, days: new Set<string>(), usd: 0 };
      p.prompts += s.prompts;
      p.sessions++;
      s.days.forEach((d) => p.days.add(d));
      p.usd += s.usd;
      projects.set(name, p);
      const mins = activeMinutes(s.ts);
      if (!longest || mins > longest.minutes) longest = { title: c.title, project: c.project, minutes: Math.round(mins), date: dateKey(s.first) };
    }
    code = {
      sessions: codeActive.length,
      prompts: codeActive.reduce((a, s) => a + s.prompts, 0),
      linesAdded,
      linesRemoved,
      edits,
      languages: [...langLines.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([name, n]) => ({ name, lines: Math.round(n), pct: n / langTotal, color: langColor(name) })),
      tools: top(tools),
      bash: top(bash),
      slash: top(slash),
      projects: [...projects.values()]
        .sort((a, b) => b.prompts - a.prompts)
        .slice(0, 8)
        .map((p) => ({ name: p.name, prompts: p.prompts, sessions: p.sessions, days: p.days.size, usd: p.usd })),
      interrupts: counts.interrupt,
      rejections: counts.reject,
      toolErrors: counts.toolError,
      limitHits: counts.limit,
      subagents: counts.subagent,
      compactions: counts.compact,
      danger,
      longestSession: longest,
    };
  }

  // ---- claude.ai --------------------------------------------------------
  let chat: ChatStats | undefined;
  const chatActive = active.filter((s) => convs[s.i].surface === 'chat');
  if (chatActive.length) {
    const att = events.filter((e) => e.k === 'attachment');
    const chatProjects = ds.meta?.chatProjects ?? new Set(chatActive.map((s) => convs[s.i].project).filter(Boolean)).size;
    chat = {
      conversations: chatActive.length,
      attachments: att.length,
      images: att.filter((e) => IMAGE_EXT.has(e.v ?? '')).length,
      pdfs: att.filter((e) => e.v === 'pdf').length,
      artifacts: events.filter((e) => e.k === 'artifact').length,
      searches: events.filter((e) => e.k === 'search').length,
      projects: chatProjects,
      oneAndDonePct: chatActive.filter((s) => s.prompts <= 1).length / chatActive.length,
    };
  }

  // ---- personality, words, roast -----------------------------------------
  const techPrompts = active.filter((s) => TECH.has(s.topic)).reduce((a, s) => a + s.prompts, 0);
  const persona = personaFor({
    nightShare: nightPct,
    techShare: techPrompts / P,
    medianPrompts: median(active.map((s) => s.prompts)),
    mannersRate: (phrases.please + phrases.thanks) / P,
  });

  const topicWords = topics.filter((t) => t.id !== 'other').map((t) => TOPIC_BY_ID[t.id].word);
  const vibe =
    phrases.swears / P >= 0.02
      ? 'Unhinged'
      : afterMidnightPct >= 0.12
        ? 'Nocturnal'
        : (phrases.please + phrases.thanks) / P >= 0.1
          ? 'Polite'
          : phrases.stillBroken >= 20
            ? 'Persistent'
            : dayKeys.length && prompts.length / dayKeys.length >= 40
              ? 'Relentless'
              : weekendPct >= 0.35
                ? 'Weekend-warrior'
                : 'Curious';
  const threeWords = [topicWords[0] ?? 'Wondering', topicWords[1] ?? chronoLabel[0].split(' ')[0], vibe];
  const aura = [...topics.filter((t) => t.id !== 'other').map((t) => t.color), '#D97757', '#C9B8FF', '#FFC94D'].slice(0, 3);

  const quickConvs = active.filter((s) => /quick (question|q)\b/i.test(convs[s.i].snippet ?? ''));
  const roast = roastLines({
    phrases,
    prompts: prompts.length,
    afterMidnightPct,
    weekendPct,
    rivals,
    code,
    chat,
    longest: threads.longest,
    quickQuestionAvgLen: quickConvs.length ? quickConvs.reduce((a, s) => a + s.msgs, 0) / quickConvs.length : 0,
    topTopic: topics[0]?.label,
  });

  return {
    version: 1,
    year,
    demo: !!ds.meta?.demo,
    sources: ds.sources.filter((s) => (s === 'code' ? !!code : !!chat)),
    firstDate,
    lastDate,
    totals: {
      messages: visible.length,
      prompts: prompts.length,
      replies: replies.length,
      conversations: active.length,
      wordsTyped,
      wordsReceived,
      activeDays: dayKeys.length,
      daysInRange,
      hours,
      avgPromptWords: prompts.length ? Math.round(wordsTyped / prompts.length) : 0,
    },
    wordsEquivalent: bookEquivalent(wordsTyped),
    repliesEquivalent: bookEquivalent(wordsReceived),
    hoursEquivalent: hoursEquivalent(hours),
    daily,
    hourWeekday,
    hourly,
    monthly,
    monthlyBySurface,
    streak,
    busiestDay: busiest,
    chrono: {
      label: chronoLabel[0],
      emoji: chronoLabel[1],
      blurb: chronoLabel[2],
      peakHour,
      afterMidnightPct,
      nightPct,
      morningPct,
      weekendPct,
      latestPrompt,
    },
    topics,
    eras,
    threeWords,
    aura,
    threads,
    phrases,
    rivals,
    rivalQuotes,
    gaps,
    gapSummary: { daysOff: daysInRange - dayKeys.length, longest: gaps[0]?.days ?? 0 },
    models,
    spend,
    code,
    chat,
    persona,
    roast,
    manners: mannersScore(phrases, prompts.length),
  };
}

export { TOPICS };

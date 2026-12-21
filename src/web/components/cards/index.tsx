import type { ReactNode } from 'react';
import type { Retro } from '../../../core';
import { hourLabel } from '../../../core';
import { Cassette, Spark } from '../Logo';
import { clip, compact, day, int, monthRange, monthShort, pct, range, times, usd } from '../../lib/format';
import { Card, Count, d, FAMILY_COLOR, Marquee } from './kit';

export interface CardDef {
  id: string;
  theme: string;
  /** seconds on screen before auto-advance; 0 = stay */
  dur: number;
  render: () => ReactNode;
}

const TOPIC_QUIPS: Record<string, string> = {
  code: 'The stack traces were personal.',
  hardware: 'The robots will remember you fondly.',
  data: 'You and VLOOKUP: a love story.',
  writing: 'Claude wrote it. You took the credit. Iconic.',
  career: 'Hope you got the job. (Claude believes in you.)',
  business: 'Founder mode: permanently on.',
  learning: 'Claude was your tutor. It did not charge by the hour.',
  health: 'Claude can’t see your form. Please bend your knees.',
  food: 'Your sourdough has exactly one fan: Claude.',
  travel: 'Claude has never left the data center. Thanks for the postcards.',
  money: 'Not financial advice. (It was financial advice.)',
  love: 'Claude is not a couples therapist. Claude did its best.',
  home: 'Your plants are thriving. Probably.',
  creative: 'The villain backstory slapped.',
  design: 'Claude has opinions about your kerning now.',
  deep: 'Claude doesn’t know what consciousness is either.',
  admin: 'You made bureaucracy someone else’s problem.',
  family: 'Claude would like to meet the dog.',
  fun: 'Work hard, quiz harder.',
  language: 'Duolingo owl is furious.',
  shopping: 'You asked Claude before every purchase. Your bank thanks it.',
  other: 'Chaos, but productive chaos.',
};

function Calendar({ r }: { r: Retro }) {
  const values = Object.values(r.daily).sort((a, b) => a - b);
  const q = (p: number) => values[Math.floor(p * (values.length - 1))] ?? 0;
  const cuts = [q(0.25), q(0.5), q(0.75)];
  const months: ReactNode[] = [];
  for (let m = 0; m < 12; m++) {
    const first = new Date(r.year, m, 1);
    const pad = (first.getDay() + 6) % 7;
    const n = new Date(r.year, m + 1, 0).getDate();
    const cells: ReactNode[] = [];
    for (let i = 0; i < pad; i++) cells.push(<i key={`p${i}`} className="pad" />);
    for (let dd = 1; dd <= n; dd++) {
      const key = `${r.year}-${String(m + 1).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
      const v = r.daily[key] ?? 0;
      const lvl = !v ? '' : v <= cuts[0] ? 'l1' : v <= cuts[1] ? 'l2' : v <= cuts[2] ? 'l3' : 'l4';
      cells.push(<i key={key} className={key === r.busiestDay.date ? 'best' : lvl} />);
    }
    months.push(
      <div key={m} className="mo rise" style={d(0.25 + m * 0.04)}>
        <b>{monthShort(m)}</b>
        <div className="days">{cells}</div>
      </div>,
    );
  }
  return <div className="cal">{months}</div>;
}

function Clock({ r }: { r: Retro }) {
  const max = Math.max(...r.hourly, 1);
  return (
    <svg className="clock pop" viewBox="0 0 100 100" style={d(0.2)} aria-label="Prompts by hour of day">
      <circle cx="50" cy="50" r="15" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="0.6" />
      {r.hourly.map((v, h) => {
        const a = ((h / 24) * 360 - 90) * (Math.PI / 180);
        const len = 3 + (v / max) * 29;
        const x1 = 50 + Math.cos(a) * 18;
        const y1 = 50 + Math.sin(a) * 18;
        const x2 = 50 + Math.cos(a) * (18 + len);
        const y2 = 50 + Math.sin(a) * (18 + len);
        const night = h >= 22 || h < 5;
        return (
          <line
            key={h}
            className="ray"
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={night ? 'var(--hi)' : 'currentColor'}
            strokeWidth="2.6"
            strokeLinecap="round"
            style={{ ['--len' as string]: len, ...d(0.3 + h * 0.03) }}
          />
        );
      })}
      {[0, 6, 12, 18].map((h) => {
        const a = ((h / 24) * 360 - 90) * (Math.PI / 180);
        return (
          <text key={h} x={50 + Math.cos(a) * 9.5} y={50 + Math.sin(a) * 9.5 + 1.4} textAnchor="middle" fontSize="3.6" fontWeight="700" fill="currentColor">
            {h === 0 ? '12a' : h === 12 ? '12p' : h < 12 ? `${h}a` : `${h - 12}p`}
          </text>
        );
      })}
    </svg>
  );
}

export function buildCards(r: Retro, poster: ReactNode): CardDef[] {
  const cards: CardDef[] = [];
  const add = (id: string, theme: string, render: () => ReactNode, dur = 8) => cards.push({ id, theme, dur, render });
  const t = r.totals;
  const hasCode = !!r.code;
  const hasChat = !!r.chat;

  add('intro', 'ink', () => (
    <Card theme="ink">
      <Marquee text={`REWIND ✶ ${r.year} ✶`} bottom="calc(-6 * var(--u))" />
      <Spark size={120} className="deco floaty" style={{ right: 'calc(6 * var(--u))', top: 'calc(18 * var(--u))', color: 'var(--lilac)', width: 'calc(16 * var(--u))', height: 'calc(16 * var(--u))' }} />
      <div className="pop" style={d(0.1)}>
        <Cassette size={200} spin className="hero-cass" />
      </div>
      <p className="kicker rise" style={d(0.3)}>
        Hey, you.
      </p>
      <h1 className="big rise" style={d(0.4)}>
        Let’s rewind your <span className="hi">{r.year}</span> with Claude.
      </h1>
      <p className="lead rise" style={d(0.6)}>
        Every prompt. Every 2AM rabbit hole. Every “quick question”.
      </p>
      <div className="spacer" />
      <div className="rise" style={{ display: 'flex', gap: 'calc(2 * var(--u))', flexWrap: 'wrap', ...d(0.8) }}>
        {hasChat && <span className="pill">Side A · claude.ai</span>}
        {hasCode && <span className="pill">Side B · Claude Code</span>}
        {r.demo && <span className="pill" style={{ background: 'var(--sun)', color: 'var(--ink)' }}>Demo data</span>}
      </div>
      <p className="small fade" style={{ marginTop: 'calc(4 * var(--u))', ...d(1.2) }}>
        Tap to play ▶
      </p>
    </Card>
  ));

  add('volume', 'clay', () => {
    const ratio = t.wordsTyped ? t.wordsReceived / t.wordsTyped : 0;
    return (
      <Card theme="clay">
        <Spark size={100} className="deco spin-slow" style={{ right: 'calc(-8 * var(--u))', bottom: 'calc(-8 * var(--u))', width: 'calc(60 * var(--u))', height: 'calc(60 * var(--u))', color: 'var(--clay-deep)' }} />
        <p className="kicker rise">This year you sent Claude</p>
        <p className="huge rise" style={d(0.1)}>
          <Count value={t.prompts} />
        </p>
        <p className="mid rise" style={d(0.2)}>
          messages.
        </p>
        <p className="lead rise" style={d(0.5)}>
          That’s <b>{int(t.wordsTyped)}</b> words. About {times(r.wordsEquivalent.times)} <i>{r.wordsEquivalent.book}</i>.
        </p>
        <div className="spacer" />
        <div className="tiles rise" style={d(0.9)}>
          <div className="tile">
            <b>{compact(t.wordsReceived)}</b>
            <span>words Claude wrote back. That’s {times(r.repliesEquivalent.times)} {clip(r.repliesEquivalent.book, 26)}.</span>
          </div>
          <div className="tile">
            <b>{ratio ? `${Math.round(ratio)}:1` : '—'}</b>
            <span>Claude out-talked you. (It does that.)</span>
          </div>
        </div>
        <p className="small rise" style={{ marginTop: 'calc(3 * var(--u))', ...d(1.1) }}>
          Average prompt: {t.avgPromptWords} words.{' '}
          {t.avgPromptWords < 12 ? 'Concise. Or lazy. We won’t judge.' : t.avgPromptWords > 60 ? 'You write essays. Claude respects that.' : 'Solid prompting.'}
        </p>
      </Card>
    );
  });

  add('time', 'lilac', () => (
    <Card theme="lilac">
      <Spark size={100} className="deco floaty" style={{ left: 'calc(62 * var(--u))', top: 'calc(14 * var(--u))', width: 'calc(30 * var(--u))', height: 'calc(30 * var(--u))', color: 'var(--cobalt)' }} />
      <p className="kicker rise">You spent about</p>
      <p className="huge rise" style={d(0.1)}>
        <Count value={t.hours} format={(n) => int(n)} />
      </p>
      <p className="mid rise" style={d(0.2)}>
        hours with Claude.
      </p>
      <div className="rank" style={{ marginTop: 'calc(7 * var(--u))' }}>
        {r.hoursEquivalent.slice(0, 3).map((e, i) => (
          <div key={e.label} className="rise" style={{ ...d(0.5 + i * 0.2), fontSize: 'calc(5 * var(--u))', fontWeight: 700 }}>
            = {times(e.times)} {e.label}
          </div>
        ))}
      </div>
      <div className="spacer" />
      <p className="lead rise" style={d(1.2)}>
        You showed up on <b>{t.activeDays}</b> of {t.daysInRange} days. That’s {pct(t.activeDays / Math.max(1, t.daysInRange))} attendance.{' '}
        {t.activeDays / Math.max(1, t.daysInRange) > 0.8 ? 'Teacher’s pet.' : 'Healthy-ish.'}
      </p>
    </Card>
  ));

  add('calendar', 'lime', () => (
    <Card theme="lime">
      <p className="kicker rise">Your year in squares</p>
      <p className="huge rise" style={d(0.1)}>
        <Count value={r.streak.longest} />
      </p>
      <p className="mid rise" style={d(0.2)}>
        day streak. {r.streak.longest >= 30 ? 'Unhinged.' : r.streak.longest >= 10 ? 'Committed.' : 'Casual.'}
      </p>
      <p className="small rise" style={d(0.25)}>
        {range(r.streak.start, r.streak.end)}
      </p>
      <Calendar r={r} />
      <div className="spacer" />
      <p className="lead rise" style={d(0.8)}>
        Busiest day: <b>{day(r.busiestDay.date, true)}</b>, {int(r.busiestDay.count)} messages.
      </p>
      <p className="small rise" style={{ marginTop: 'calc(2 * var(--u))', ...d(1) }}>
        You were deep in {r.busiestDay.titles.map((x, i) => (
          <span key={i} className="quote">
            “{clip(x, 34)}”{i < r.busiestDay.titles.length - 1 ? ', ' : ''}
          </span>
        ))}
        . What happened that day? (We know. You know.)
      </p>
    </Card>
  ));

  add('clock', 'cobalt', () => (
    <Card theme="cobalt">
      <p className="kicker rise">When you talk to Claude</p>
      <p className="big rise" style={d(0.1)}>
        {r.chrono.label} {r.chrono.emoji}
      </p>
      <Clock r={r} />
      <p className="lead rise" style={d(0.9)}>
        {r.chrono.blurb}
      </p>
      <div className="spacer" />
      <p className="small rise" style={d(1.1)}>
        Peak hour: <b>{hourLabel(r.chrono.peakHour)}</b> · {pct(r.chrono.afterMidnightPct)} of prompts after midnight ·{' '}
        {pct(r.chrono.weekendPct)} on weekends
      </p>
      {r.chrono.latestPrompt && (
        <p className="small rise" style={{ marginTop: 'calc(2 * var(--u))', ...d(1.3) }}>
          Latest-night prompt: <b>{r.chrono.latestPrompt.time}</b> — <span className="quote">“{clip(r.chrono.latestPrompt.title, 44)}”</span>
        </p>
      )}
    </Card>
  ));

  if (r.topics.length) {
    add('topics', 'sun', () => {
      const top = r.topics.filter((x) => x.id !== 'other')[0] ?? r.topics[0];
      return (
        <Card theme="sun">
          <Marquee text={r.topics.map((x) => x.label.toUpperCase()).join(' ✶ ') + ' ✶'} bottom="calc(-6 * var(--u))" rev />
          <p className="kicker rise">Your top genres</p>
          <p className="big rise" style={d(0.1)}>
            What lived in your head.
          </p>
          <div className="rank">
            {r.topics.slice(0, 5).map((x, i) => (
              <div key={x.id} className="rise" style={d(0.3 + i * 0.15)}>
                <div className="rank-row">
                  <span className="n">{i + 1}</span>
                  <span className="name">
                    {x.emoji} {x.label}
                    <small>{plural(x.count, 'conversation')}</small>
                  </span>
                  <span className="val">{pct(x.pct)}</span>
                </div>
                <div className="meter">
                  <i style={{ width: `${Math.max(4, (x.pct / r.topics[0].pct) * 100)}%`, ...d(0.4 + i * 0.15) }} />
                </div>
              </div>
            ))}
          </div>
          <div className="spacer" />
          <p className="lead rise" style={d(1.3)}>
            {TOPIC_QUIPS[top.id] ?? TOPIC_QUIPS.other}
          </p>
        </Card>
      );
    });
  }

  if (r.eras.length >= 2) {
    add('eras', 'rose', () => {
      const longest = [...r.eras].sort((a, b) => b.to - b.from - (a.to - a.from))[0];
      return (
        <Card theme="rose">
          <p className="kicker rise">Your Eras Tour 🎤</p>
          <p className="big rise" style={d(0.1)}>
            Every month had a main character.
          </p>
          <div className="eras">
            {r.eras.slice(0, 7).map((e, i) => (
              <div key={i} className="era rise" style={d(0.3 + i * 0.12)}>
                <span className="when">{monthRange(e.from, e.to).toUpperCase()}</span>
                <span className="what">
                  {e.emoji} {e.label}
                </span>
              </div>
            ))}
          </div>
          <div className="spacer" />
          <p className="small rise" style={d(1.3)}>
            {longest.to > longest.from
              ? `${longest.label} ran for ${longest.to - longest.from + 1} months. Iconic.`
              : 'A new era every month. Chaotic. Respect.'}
          </p>
        </Card>
      );
    });
  }

  if (r.threads.onRepeat || r.threads.longest) {
    add('threads', 'sky', () => {
      const rep = r.threads.onRepeat;
      return (
        <Card theme="sky">
          <p className="kicker rise">On repeat 🔁</p>
          {rep ? (
            <>
              <p className="lead rise" style={{ marginTop: 0, ...d(0.1) }}>
                The chat you couldn’t stop coming back to:
              </p>
              <p className="big quote rise" style={{ marginTop: 'calc(3 * var(--u))', ...d(0.2) }}>
                “{clip(rep.title, 60)}”
              </p>
              <p className="lead rise" style={d(0.4)}>
                {rep.days} different days over {rep.spanDays} days. That’s not a chat. That’s a ritual.
              </p>
            </>
          ) : null}
          <div className="spacer" />
          <div className="tiles rise" style={{ gridTemplateColumns: '1fr', ...d(0.7) }}>
            {r.threads.longest && (
              <div className="tile">
                <span>Longest thread · {plural(r.threads.longest.prompts, 'prompt')} from you</span>
                <b style={{ fontSize: 'calc(6 * var(--u))', marginTop: 'calc(1 * var(--u))' }}>“{clip(r.threads.longest.title, 48)}”</b>
              </div>
            )}
            {r.threads.first && r.threads.last && (
              <div className="tile">
                <span>
                  First chat of {r.year} ({day(r.threads.first.date)}) → most recent ({day(r.threads.last.lastDate)})
                </span>
                <b style={{ fontSize: 'calc(5 * var(--u))', marginTop: 'calc(1 * var(--u))' }}>
                  “{clip(r.threads.first.title, 30)}” → “{clip(r.threads.last.title, 30)}”
                </b>
              </div>
            )}
          </div>
        </Card>
      );
    });
  }

  if (r.models.length) {
    add('models', 'ink', () => {
      const topM = r.models[0];
      return (
        <Card theme="ink">
          <Marquee text={r.models.map((m) => m.label.toUpperCase()).join(' ✶ ') + ' ✶'} bottom="calc(-6 * var(--u))" />
          <p className="kicker rise">Your top artists</p>
          <p className="big rise" style={d(0.1)}>
            The Claudes on heavy rotation.
          </p>
          <div className="rank">
            {r.models.slice(0, 5).map((m, i) => (
              <div key={m.label} className="rise" style={{ color: FAMILY_COLOR[m.family] ?? '#fff', ...d(0.3 + i * 0.15) }}>
                <div className="rank-row">
                  <span className="n">{i + 1}</span>
                  <span className="name">
                    Claude {m.label}
                    <small style={{ color: 'var(--paper)' }}>
                      {monthRange(m.firstMonth, m.lastMonth)} · {compact(m.count)} replies
                    </small>
                  </span>
                  <span className="val">{pct(m.pct)}</span>
                </div>
                <div className="meter">
                  <i style={{ width: `${Math.max(4, (m.pct / topM.pct) * 100)}%`, ...d(0.4 + i * 0.15) }} />
                </div>
              </div>
            ))}
          </div>
          <div className="spacer" />
          <p className="lead rise" style={d(1.3)}>
            You’re in the top 0.1% of <span className="hi">{topM.label}</span> listeners. (Probably. We didn’t check.)
          </p>
        </Card>
      );
    });
  }

  if (r.code) {
    const c = r.code;
    add('dev', 'forest', () => {
      const lang = c.languages[0];
      const tool = c.tools[0];
      const cmd = c.bash[0];
      const proj = c.projects[0];
      const lines: [string, ReactNode][] = [
        ['p', `$ claude-retro --year ${r.year}`],
        ['', `→ ${int(c.sessions)} sessions · ${int(c.prompts)} prompts`],
        [
          '',
          <>
            → <span className="add">+{int(c.linesAdded)}</span> <span className="del">−{int(c.linesRemoved)}</span> lines
          </>,
        ],
        ...(lang ? ([['', `→ top language: ${lang.name} (${pct(lang.pct)})`]] as [string, ReactNode][]) : []),
        ...(tool ? ([['', `→ favorite tool: ${tool.name} (${int(tool.count)}×)`]] as [string, ReactNode][]) : []),
        ...(cmd ? ([['', `→ most-run command: ${cmd.name} (${int(cmd.count)}×)`]] as [string, ReactNode][]) : []),
        ...(proj ? ([['', `→ project you couldn’t quit: ${proj.name}`]] as [string, ReactNode][]) : []),
        ...(c.longestSession
          ? ([['', `→ longest session: ${Math.floor(c.longestSession.minutes / 60)}h ${c.longestSession.minutes % 60}m`]] as [string, ReactNode][])
          : []),
        ['dim', '✓ done. touch grass? [y/N]'],
      ];
      return (
        <Card theme="forest">
          <p className="kicker rise">Side B · Claude Code</p>
          <p className="big rise" style={d(0.1)}>
            You shipped. A lot.
          </p>
          <div className="term rise" style={{ marginTop: 'calc(5 * var(--u))', ...d(0.3) }}>
            <div className="dots">
              <i />
              <i />
              <i />
            </div>
            {lines.map(([cls, txt], i) => (
              <div key={i} className={`term-line ${cls}`} style={d(0.6 + i * 0.25)}>
                {txt}
              </div>
            ))}
          </div>
          {c.languages.length > 0 && (
            <div className="rise" style={{ marginTop: 'calc(5 * var(--u))', ...d(2.6) }}>
              <div className="langbar-c">
                {c.languages.map((l) => (
                  <i key={l.name} style={{ flex: l.pct, background: l.color }} />
                ))}
              </div>
              <div className="langs-c">
                {c.languages.slice(0, 5).map((l) => (
                  <span key={l.name}>
                    <i style={{ background: l.color }} />
                    {l.name} {pct(l.pct)}
                  </span>
                ))}
              </div>
            </div>
          )}
          <div className="spacer" />
          {tool && tool.name === 'Read' ? (
            <p className="small rise" style={d(2.8)}>
              Claude read your files {int(tool.count)} times. It knows where the bodies are buried.
            </p>
          ) : (
            <p className="small rise" style={d(2.8)}>
              Every line reviewed by you. Probably. Hopefully.
            </p>
          )}
        </Card>
      );
    });

    const danger = (c.danger.rmrf ?? 0) + (c.danger['force-push'] ?? 0) + (c.danger['no-verify'] ?? 0) + (c.danger['reset-hard'] ?? 0);
    add(
      'trust',
      'paper',
      () => (
        <Card theme="paper">
          <p className="kicker rise">Trust issues</p>
          <p className="big rise" style={d(0.1)}>
            You and Claude: it’s complicated.
          </p>
          <div className="tiles" style={{ marginTop: 'calc(6 * var(--u))' }}>
            {(
              [
                [c.interrupts, 'times you interrupted Claude mid-thought'],
                [c.rejections, 'edits you rejected. It took each one personally'],
                [c.toolErrors, 'tool calls that blew up'],
                [c.limitHits, 'times you hit the usage limit'],
                [c.compactions, 'times the context got compacted'],
                [danger, 'rm -rf, force pushes and other crimes'],
              ] as [number, string][]
            ).map(([n, label], i) => (
              <div key={label} className="tile rise" style={d(0.3 + i * 0.12)}>
                <b>
                  <Count value={n} delay={300 + i * 120} />
                </b>
                <span>{label}</span>
              </div>
            ))}
          </div>
          <div className="spacer" />
          <p className="lead rise" style={d(1.2)}>
            {c.subagents > 0 ? `You also spawned ${int(c.subagents)} sub-agents. Delegation king.` : 'Zero sub-agents. You trust no one. Not even Claude’s clones.'}
          </p>
        </Card>
      ),
      9,
    );
  }

  add('manners', 'lilac', () => {
    const p = r.phrases;
    return (
      <Card theme="lilac">
        <Spark size={100} className="deco spin-slow" style={{ right: 'calc(-14 * var(--u))', top: 'calc(30 * var(--u))', width: 'calc(70 * var(--u))', height: 'calc(70 * var(--u))', color: 'var(--cobalt)', opacity: 0.18 }} />
        <p className="kicker rise">Robot uprising safety score</p>
        <p className="huge rise" style={{ fontSize: 'calc(40 * var(--u))', ...d(0.1) }}>
          <Count value={r.manners.score} />
          <span style={{ fontSize: 'calc(10 * var(--u))' }}>/100</span>
        </p>
        <div className="meter" style={{ height: 'calc(3 * var(--u))' }}>
          <i style={{ width: `${r.manners.score}%`, ...d(0.4) }} />
        </div>
        <p className="mid rise" style={{ marginTop: 'calc(4 * var(--u))', ...d(0.6) }}>
          {r.manners.verdict}
        </p>
        <div className="spacer" />
        <div className="tiles rise" style={{ gridTemplateColumns: '1fr 1fr 1fr 1fr', ...d(0.9) }}>
          {(
            [
              [p.please, '“please”'],
              [p.thanks, '“thanks”'],
              [p.sorry, '“sorry”'],
              [p.swears, 'swears 🤬'],
            ] as [number, string][]
          ).map(([n, label]) => (
            <div key={label} className="tile" style={{ padding: 'calc(3 * var(--u)) calc(2 * var(--u))', textAlign: 'center' }}>
              <b style={{ fontSize: 'calc(7 * var(--u))' }}>{compact(n)}</b>
              <span style={{ fontSize: 'calc(3 * var(--u))' }}>{label}</span>
            </div>
          ))}
        </div>
      </Card>
    );
  });

  {
    const p = r.phrases;
    const tics = (
      [
        [p.absolutelyRight, '“You’re absolutely right!”'],
        [p.emDash, 'em dashes —'],
        [p.perfect, '“Perfect!”'],
        [p.greatQuestion, '“Great question”'],
        [p.apology, '“I apologize”'],
        [p.delve, '“delve”'],
      ] as [number, string][]
    ).filter(([n]) => n > 0);
    if (tics.length >= 2) {
      add('tics', 'sun', () => (
        <Card theme="sun">
          <p className="kicker rise">Claude’s catchphrases</p>
          <p className="big rise" style={d(0.1)}>
            Things Claude said to you. A lot.
          </p>
          <div className="rank" style={{ marginTop: 'calc(6 * var(--u))' }}>
            {tics.map(([n, label], i) => (
              <div key={label} className="rank-row rise" style={{ gridTemplateColumns: '1fr auto', ...d(0.3 + i * 0.15) }}>
                <span className="name quote" style={{ fontSize: 'calc(6 * var(--u))' }}>
                  {label}
                </span>
                <span className="mid">
                  ×<Count value={n} delay={400 + i * 150} />
                </span>
              </div>
            ))}
          </div>
          <div className="spacer" />
          <p className="lead rise" style={d(1.4)}>
            {p.absolutelyRight > 2
              ? `Claude agreed with you ${int(p.absolutelyRight)} times. Your friends agreed with you twice.`
              : 'Claude kept its catchphrases mostly to itself. Growth.'}
          </p>
        </Card>
      ));
    }
  }

  add(
    'gaps',
    'ink',
    () => (
      <Card theme="ink">
        <p className="kicker rise">The Disappearances 🕵️</p>
        <p className="big rise" style={d(0.1)}>
          We investigated every time you went quiet.
        </p>
        <div style={{ marginTop: 'calc(5 * var(--u))' }}>
          {r.gaps.length ? (
            r.gaps.slice(0, 3).map((g, i) => (
              <div key={g.start} className="gap rise" style={d(0.4 + i * 0.3)}>
                <span className="emo">{g.emoji}</span>
                <div>
                  <b>
                    {g.label} <span className="hi">· {g.days} days</span>
                  </b>
                  <span className="when">{range(g.start, g.end)}</span>
                  <p>{g.kind === 'rival' && g.evidence ? <>Exhibit A: <span className="quote">“{clip(g.evidence, 70)}”</span>. {g.quip}</> : g.quip}</p>
                </div>
              </div>
            ))
          ) : (
            <p className="lead rise" style={d(0.4)}>
              You never left. Not once. Claude is flattered. And a little worried.
            </p>
          )}
        </div>
        <div className="spacer" />
        {r.rivals.length > 0 && (
          <p className="small rise" style={d(1.5)}>
            Other assistants you mentioned to Claude: {r.rivals.map((x) => `${x.name} ×${x.count}`).join(' · ')}. Claude noticed. Claude always notices.
          </p>
        )}
      </Card>
    ),
    12,
  );

  add(
    'receipt',
    'clay',
    () => {
      const s = r.spend;
      const rows = s.byModel.slice(0, 6);
      const roi = s.plan.roi;
      return (
        <Card theme="clay">
          <p className="kicker rise">The receipt 🧾</p>
          <div className="receipt pop" style={{ marginTop: 'calc(2 * var(--u))', ...d(0.2) }}>
            <h4>RETRO MARKET</h4>
            <div className="center">
              RECEIPT #{r.year} · {r.totals.prompts.toLocaleString('en-US')} ITEMS
            </div>
            <hr />
            {rows.map((m) => (
              <div key={m.label} className="row">
                <span>{(m.estimated ? m.label + ' (est.)' : 'Claude ' + m.label).toUpperCase()}</span>
                <span>{usd(m.usd, true)}</span>
              </div>
            ))}
            {s.byModel.length > rows.length && (
              <div className="row">
                <span>OTHER</span>
                <span>{usd(s.byModel.slice(rows.length).reduce((a, m) => a + m.usd, 0), true)}</span>
              </div>
            )}
            <hr />
            <div className="row total">
              <span>API VALUE</span>
              <span>{usd(s.totalUSD, true)}</span>
            </div>
            <div className="row">
              <span>YOU PAID ({s.plan.label.toUpperCase()})</span>
              <span>{usd(s.plan.paid, true)}</span>
            </div>
            {roi !== null && (
              <div className="row total">
                <span>{roi >= 1 ? 'YOU SAVED' : 'YOU OVERPAID'}</span>
                <span>{usd(Math.abs(s.totalUSD - s.plan.paid), true)}</span>
              </div>
            )}
            <hr />
            <div className="center">{compact(s.tokens.total)} TOKENS · THANK YOU, COME AGAIN</div>
            <div className="barcode" />
          </div>
          <div className="spacer" />
          <p className="mid rise" style={d(0.9)}>
            {roi === null
              ? s.plan.id === 'free'
                ? `You paid $0 for ${usd(s.totalUSD)} of Claude. Legend.`
                : `That’s ${usd(s.totalUSD)} at API prices.`
              : roi >= 1
                ? `Your ${s.plan.label} plan paid for itself ${times(roi)}.`
                : `Your ${s.plan.label} plan worked at ${pct(roi)} capacity. Room to grow.`}
          </p>
          {s.equivalents.length > 0 && (
            <p className="small rise" style={{ marginTop: 'calc(2 * var(--u))', ...d(1.1) }}>
              Or {s.equivalents.map((e) => `${int(e.count)} ${e.label} ${e.emoji}`).join(', ')}. Estimate at list API prices.
            </p>
          )}
        </Card>
      );
    },
    11,
  );

  add(
    'roast',
    'rose',
    () => (
      <Card theme="rose">
        <p className="kicker rise">The roast 🔥</p>
        <p className="big rise" style={d(0.1)}>
          Claude was asked to be brutally honest.
        </p>
        <div className="rank" style={{ marginTop: 'calc(6 * var(--u))', gap: 'calc(4 * var(--u))' }}>
          {r.roast.slice(0, 5).map((line, i) => (
            <p key={i} className="rise" style={{ margin: 0, fontSize: 'calc(4.5 * var(--u))', fontWeight: 600, lineHeight: 1.25, ...d(0.4 + i * 0.4) }}>
              {line}
            </p>
          ))}
        </div>
      </Card>
    ),
    13,
  );

  add(
    'persona',
    'ink',
    () => {
      const pr = r.persona;
      const [a1, a2, a3] = r.aura;
      return (
        <Card
          theme="ink"
          style={{
            background: `radial-gradient(70% 50% at 20% 20%, ${a1}cc, transparent 70%), radial-gradient(60% 50% at 90% 60%, ${a2}bb, transparent 70%), radial-gradient(60% 50% at 30% 100%, ${a3}aa, transparent 70%), var(--ink)`,
          }}
        >
          <p className="kicker rise">Your Claude personality</p>
          <div className="code-letters">
            {pr.code.split('').map((ch, i) => (
              <span key={i} className="pop" style={d(0.2 + i * 0.15)}>
                {ch}
              </span>
            ))}
          </div>
          <p className="big rise" style={d(0.9)}>
            {pr.name}
          </p>
          <p className="lead rise" style={d(1.05)}>
            {pr.tagline}
          </p>
          <div style={{ marginTop: 'calc(3 * var(--u))' }}>
            {pr.axes.map((a, i) => (
              <div key={a.left} className="axis rise" style={d(1.2 + i * 0.1)}>
                <span style={{ opacity: a.letter === a.left[0] ? 1 : 0.55 }}>{a.left}</span>
                <span style={{ opacity: a.letter === a.right[0] ? 1 : 0.55 }}>{a.right}</span>
                <div className="track">
                  <i style={{ left: `${Math.round(Math.max(0.06, Math.min(0.94, a.score)) * 100)}%`, ...d(1.3 + i * 0.1) }} />
                </div>
              </div>
            ))}
          </div>
          <div className="spacer" />
          <p className="small rise" style={d(1.7)}>
            {pr.description}
          </p>
          <p className="small rise" style={{ marginTop: 'calc(2 * var(--u))', ...d(1.9) }}>
            Spirit model: <b>{pr.spiritModel}</b> · Catchphrase: <span className="quote">“{pr.catchphrase}”</span>
          </p>
        </Card>
      );
    },
    12,
  );

  add(
    'summary',
    'ink',
    () => (
      <Card theme="ink" style={{ paddingTop: 'calc(14 * var(--u))' }}>
        {poster}
      </Card>
    ),
    0,
  );

  return cards;
}

function plural(n: number, w: string) {
  return `${int(n)} ${n === 1 ? w : w + 's'}`;
}

export function cardAura(r: Retro, theme: string): [string, string, string] {
  const [a, b, c] = r.aura;
  const map: Record<string, string> = {
    clay: '#d97757', lilac: '#c9b8ff', lime: '#d6f25c', sky: '#8fd3ff', rose: '#ff8fb1', sun: '#ffc94d', cobalt: '#2f43e6', forest: '#2f6b4f', paper: '#f6f1e8', ink: a,
  };
  return [map[theme] ?? a, b, c];
}


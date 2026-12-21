import { useState, type FormEvent, type ReactNode } from 'react';
import { askClaude, titlesFor, type AiTake } from '../lib/ai';
import { hourLabel, type Dataset, type PlanId, type Retro } from '../../core';
import { clip, compact, day, int, monthLong, monthRange, monthShort, pct, range, times, usd } from '../lib/format';
import { FAMILY_COLOR } from './cards/kit';
import { Cassette } from './Logo';
import { PlanPicker, YearPicker } from './Setup';

/** Validated pair (dark surface): code = clay, chat = violet. */
const SERIES = { code: '#D97757', chat: '#8C7BFF' };
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function Panel({ title, note, children, wide = false }: { title: string; note?: string; children: ReactNode; wide?: boolean }) {
  return (
    <section className={`panel ${wide ? 'wide' : ''}`}>
      <h2>{title}</h2>
      {note && <p className="note">{note}</p>}
      {children}
    </section>
  );
}

function Bars({ rows, color, fmt = int }: { rows: { label: ReactNode; value: number; sub?: string; color?: string; tip?: string }[]; color?: string; fmt?: (n: number) => string }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <div className="hbars">
      {rows.map((r, i) => (
        <div key={i} className="hbar" data-tip={r.tip ?? `${typeof r.label === 'string' ? r.label : ''}: ${fmt(r.value)}`}>
          <span className="lbl">
            {r.label}
            {r.sub && <small>{r.sub}</small>}
          </span>
          <span className="track">
            <i style={{ width: `${(r.value / max) * 100}%`, background: r.color ?? color ?? SERIES.code }} />
          </span>
          <span className="v">{fmt(r.value)}</span>
        </div>
      ))}
    </div>
  );
}

function CalendarHeat({ r }: { r: Retro }) {
  const start = new Date(r.year, 0, 1);
  const offset = (start.getDay() + 6) % 7;
  const days = Math.round((new Date(r.year + 1, 0, 1).getTime() - start.getTime()) / 86_400_000);
  const max = Math.max(...Object.values(r.daily), 1);
  const cells: ReactNode[] = [];
  for (let i = 0; i < offset; i++) cells.push(<i key={`p${i}`} className="blank" />);
  for (let i = 0; i < days; i++) {
    const dt = new Date(r.year, 0, 1 + i);
    const key = `${r.year}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const v = r.daily[key] ?? 0;
    const a = v ? 0.18 + 0.82 * Math.sqrt(v / max) : 0;
    cells.push(
      <i
        key={key}
        data-tip={`${day(key, true)} · ${v ? plural(v, 'message') : 'no messages'}`}
        style={v ? { background: `color-mix(in srgb, ${SERIES.code} ${Math.round(a * 100)}%, #2a2622)` } : undefined}
      />,
    );
  }
  return (
    <div className="calwrap scroll">
      <div className="calmonths">
        {Array.from({ length: 12 }, (_, m) => (
          <span key={m}>{monthShort(m)}</span>
        ))}
      </div>
      <div className="calgrid">{cells}</div>
    </div>
  );
}

function HourHeat({ r }: { r: Retro }) {
  const max = Math.max(...r.hourWeekday.flat(), 1);
  return (
    <div className="hourheat scroll">
      <div className="hh">
        <span />
        {Array.from({ length: 24 }, (_, h) => (
          <span key={h} className="hl">
            {h % 6 === 0 ? hourLabel(h).replace(' ', '') : ''}
          </span>
        ))}
        {r.hourWeekday.map((row, wd) => (
          <Row key={wd} label={WEEKDAYS[wd]} row={row} max={max} />
        ))}
      </div>
    </div>
  );
}

function Row({ label, row, max }: { label: string; row: number[]; max: number }) {
  return (
    <>
      <span className="wl">{label}</span>
      {row.map((v, h) => (
        <i
          key={h}
          data-tip={`${label} ${hourLabel(h)} · ${plural(v, 'message')}`}
          style={{ background: v ? `color-mix(in srgb, ${SERIES.code} ${Math.round((0.15 + 0.85 * (v / max)) * 100)}%, #2a2622)` : '#2a2622' }}
        />
      ))}
    </>
  );
}

function Monthly({ r }: { r: Retro }) {
  const both = r.sources.length > 1;
  const totals = r.monthly;
  const max = Math.max(...totals, 1);
  return (
    <>
      {both && (
        <div className="legend">
          <span>
            <i style={{ background: SERIES.chat }} /> claude.ai
          </span>
          <span>
            <i style={{ background: SERIES.code }} /> Claude Code
          </span>
        </div>
      )}
      <div className="vbars">
        {totals.map((v, m) => {
          const chat = r.monthlyBySurface.chat[m];
          const code = r.monthlyBySurface.code[m];
          return (
            <div key={m} className="vbar" data-tip={`${monthLong(m)} · ${int(v)} messages${both ? ` (${int(chat)} chat, ${int(code)} code)` : ''}`}>
              <span className="stack" style={{ height: `${(v / max) * 100}%` }}>
                {code > 0 && <i style={{ flex: code, background: SERIES.code }} />}
                {chat > 0 && <i style={{ flex: chat, background: SERIES.chat }} />}
              </span>
              <span className="m">{monthShort(m)}</span>
            </div>
          );
        })}
      </div>
      <div className="eras-row">
        {r.eras.map((e, i) => (
          <span key={i} style={{ gridColumn: `${e.from + 1} / ${e.to + 2}`, borderColor: e.color }} data-tip={`${monthRange(e.from, e.to)}: ${e.label}`}>
            {e.emoji} {e.label.replace(/^The /, '').replace(/ Era$/, '')}
          </span>
        ))}
      </div>
    </>
  );
}

function plural(n: number, w: string) {
  return `${int(n)} ${n === 1 ? w : w + 's'}`;
}

function AiPanel({ r, dataset, ai, setAi }: { r: Retro; dataset: Dataset; ai: AiTake | null; setAi: (a: AiTake | null) => void }) {
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      setAi(await askClaude(key.trim(), r, titlesFor(dataset, r.year)));
    } catch (x) {
      setErr(x instanceof Error ? x.message : String(x));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Panel
      title="Get roasted by Claude itself"
      note="Optional. Sends your top 200 conversation titles and a few counts to the Anthropic API with your own key, straight from this tab, to Claude Haiku. No message text. The key stays in memory and is gone when you close the tab."
      wide
    >
      {ai ? (
        <div className="ai-out">
          <p className="ai-head">“{ai.headline}”</p>
          <p className="words">
            {ai.threeWords.map((w, i) => (
              <span key={i} style={{ color: r.aura[i] }}>
                {w}
              </span>
            ))}
          </p>
          <ul className="facts">
            {ai.roast.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          <p className="note">Your story and poster now use this roast and these 3 words.</p>
          <button className="btn small ghost" onClick={() => setAi(null)}>
            Back to the built-in roast
          </button>
        </div>
      ) : (
        <form className="ai-form" onSubmit={go}>
          <label htmlFor="ai-key" className="sr">
            Anthropic API key
          </label>
          <input id="ai-key" type="password" autoComplete="off" spellCheck={false} placeholder="Your Anthropic API key (sk-ant-…)" value={key} onChange={(e) => setKey(e.target.value)} />
          <button className="btn small" disabled={!key.trim() || busy}>
            {busy ? 'Claude is thinking…' : 'Roast me'}
          </button>
        </form>
      )}
      {err && (
        <p className="error" role="alert">
          {err}
        </p>
      )}
    </Panel>
  );
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Dashboard({
  r,
  dataset,
  years,
  year,
  plan,
  setYear,
  setPlan,
  onStory,
  onPoster,
  onReset,
  ai,
  setAi,
}: {
  r: Retro;
  dataset: Dataset;
  ai: AiTake | null;
  setAi: (a: AiTake | null) => void;
  years: number[];
  year: number;
  plan: PlanId;
  setYear: (y: number) => void;
  setPlan: (p: PlanId) => void;
  onStory: () => void;
  onPoster: () => void;
  onReset: () => void;
}) {
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  const t = r.totals;
  const s = r.spend;
  const c = r.code;
  const p = r.phrases;

  const onMove = (e: React.MouseEvent) => {
    const el = (e.target as HTMLElement).closest('[data-tip]') as HTMLElement | null;
    if (!el) return setTip(null);
    setTip({ text: el.dataset.tip ?? '', x: e.clientX, y: e.clientY });
  };

  const kpis: [string, string, string?][] = [
    [int(t.prompts), 'messages from you', `${compact(t.wordsTyped)} words typed`],
    [int(t.hours), 'hours together', `${t.activeDays} active days`],
    [`${r.streak.longest}`, 'day streak', range(r.streak.start, r.streak.end)],
    [usd(s.totalUSD), 'API value (est.)', s.plan.roi !== null ? `${times(s.plan.roi)} your ${s.plan.label} plan` : undefined],
    [r.chrono.emoji + ' ' + r.chrono.label, 'chronotype', `peak at ${hourLabel(r.chrono.peakHour)}`],
    [`${r.manners.score}/100`, 'uprising safety score', `${int(p.please)} pleases`],
  ];

  return (
    <main className="dash" onMouseMove={onMove} onMouseLeave={() => setTip(null)}>
      <header className="dash-top">
        <span className="wordmark">
          <Cassette size={28} />
          <span>
            retro<em>’{String(year).slice(2)}</em>
          </span>
        </span>
        <div className="dash-actions">
          <button className="btn small" onClick={onStory}>
            ▶ Play story
          </button>
          <button className="btn small light" onClick={onPoster}>
            Get the poster
          </button>
          <button className="btn small ghost" onClick={onReset}>
            New files
          </button>
        </div>
      </header>

      <section className="dash-hero">
        <div>
          <p className="eyebrow">
            {r.demo ? 'Demo · ' : ''}Your {r.year} with Claude
          </p>
          <h1 className="display">
            {r.persona.name} <span className="code">{r.persona.code}</span>
          </h1>
          <p className="tag">{r.persona.tagline}</p>
          <p className="words">
            {r.threeWords.map((w, i) => (
              <span key={w} style={{ color: r.aura[i] }}>
                {w}
              </span>
            ))}
          </p>
        </div>
        <div className="controls">
          {years.length > 1 && (
            <label className="field">
              <span>Year</span>
              <YearPicker years={years} value={year} onChange={setYear} />
            </label>
          )}
          <label className="field">
            <span>Plan (for ROI)</span>
            <PlanPicker value={plan} onChange={setPlan} hasCode={!!c} />
          </label>
        </div>
      </section>

      <section className="kpis">
        {kpis.map(([big, label, sub]) => (
          <div key={label} className="kpi">
            <b>{big}</b>
            <span>{label}</span>
            {sub && <small>{sub}</small>}
          </div>
        ))}
      </section>

      <div className="grid">
        <Panel title={`${t.activeDays} of ${t.daysInRange} days with at least one message`} note={`Busiest: ${day(r.busiestDay.date, true)} (${int(r.busiestDay.count)} messages)`} wide>
          <CalendarHeat r={r} />
        </Panel>

        <Panel title={`Most active ${r.chrono.peakHour >= 22 || r.chrono.peakHour < 5 ? 'after dark' : 'around ' + hourLabel(r.chrono.peakHour)}`} note={`${pct(r.chrono.afterMidnightPct)} after midnight · ${pct(r.chrono.weekendPct)} on weekends`}>
          <HourHeat r={r} />
        </Panel>

        <Panel title="Month by month, with your eras" note="Bar height = messages from you">
          <Monthly r={r} />
        </Panel>

        <Panel title={`Mostly ${r.topics[0]?.label.toLowerCase() ?? 'everything'}`} note="Share of conversations, weighted by length. Tagged by keywords, on your device.">
          <Bars rows={r.topics.map((x) => ({ label: `${x.emoji} ${x.label}`, value: x.pct, sub: plural(x.count, 'conversation'), color: x.color, tip: `${x.label}: ${pct(x.pct)} · ${plural(x.count, 'conversation')}` }))} fmt={(n) => pct(n)} />
        </Panel>

        {r.models.length > 0 && (
          <Panel title={`Claude ${r.models[0].label} wrote ${pct(r.models[0].pct)} of replies`} note="Replies by model, colored by family">
            <Bars
              rows={r.models.slice(0, 8).map((m) => ({
                label: m.label,
                value: m.count,
                sub: `${monthRange(m.firstMonth, m.lastMonth)}${m.usd ? ' · ' + usd(m.usd) : ''}`,
                color: FAMILY_COLOR[m.family],
                tip: `${m.label}: ${int(m.count)} replies (${pct(m.pct)})`,
              }))}
            />
          </Panel>
        )}

        <Panel title={`${usd(s.totalUSD)} of Claude at API prices`} note={s.chatUSD > 0 && s.codeUSD === 0 ? 'claude.ai has no token counts: estimated at ~4 characters per token, Sonnet-class prices' : 'From token counts in your logs, at list prices. Estimate.'}>
          <div className="vbars short">
            {s.byMonth.map((v, m) => (
              <div key={m} className="vbar" data-tip={`${monthLong(m)} · ${usd(v, true)}`}>
                <span className="stack" style={{ height: `${(v / Math.max(...s.byMonth, 0.01)) * 100}%` }}>
                  <i style={{ flex: 1, background: SERIES.code }} />
                </span>
                <span className="m">{monthShort(m)}</span>
              </div>
            ))}
          </div>
          <ul className="facts">
            <li>
              You paid <b>{usd(s.plan.paid)}</b> ({s.plan.label}, {s.plan.months} months){s.plan.roi !== null && <> → <b>{times(s.plan.roi)}</b> value</>}
            </li>
            <li>
              {compact(s.tokens.total)} tokens · {compact(s.tokens.cacheRead)} from cache · {compact(s.tokens.output)} written by Claude
            </li>
            {s.priciestDay && (
              <li>
                Priciest day: {day(s.priciestDay.date, true)} ({usd(s.priciestDay.usd, true)})
              </li>
            )}
            {s.priciestThread && (
              <li>
                Priciest thread: “{clip(s.priciestThread.title, 50)}” ({usd(s.priciestThread.usd, true)})
              </li>
            )}
          </ul>
        </Panel>

        <Panel title={r.gaps.length ? `${r.gaps.length} disappearances investigated` : 'You never went quiet'} note={`${r.gapSummary.daysOff} days without Claude in range · longest ${r.gapSummary.longest} days`}>
          <ul className="gaps">
            {r.gaps.slice(0, 8).map((g) => (
              <li key={g.start}>
                <span className="emo">{g.emoji}</span>
                <div>
                  <b>
                    {g.label} · {g.days} days
                  </b>
                  <small>{range(g.start, g.end)}</small>
                  <p>{g.quip}</p>
                  {g.kind === 'rival' && g.evidence && <p className="ev">“{g.evidence}”</p>}
                </div>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Words you said, words Claude said" note="Counted, never stored">
          <table className="phr">
            <tbody>
              {(
                [
                  ['please', p.please],
                  ['thanks / thank you', p.thanks],
                  ['sorry', p.sorry],
                  ['quick question', p.quickQuestion],
                  ['still doesn’t work', p.stillBroken],
                  ['are you sure?', p.areYouSure],
                  ['make it shorter', p.shorter],
                  ['ultrathink', p.ultrathink],
                  ['swears', p.swears],
                  ['lol / haha', p.lol],
                  ['Claude: “You’re absolutely right”', p.absolutelyRight],
                  ['Claude: “Perfect!”', p.perfect],
                  ['Claude: “Great question”', p.greatQuestion],
                  ['Claude: “I apologize”', p.apology],
                  ['Claude: “delve”', p.delve],
                  ['Claude: em dashes', p.emDash],
                ] as [string, number][]
              ).map(([k, v]) => (
                <tr key={k}>
                  <td>{k}</td>
                  <td>{int(v)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>

        {c && (
          <>
            <Panel title={`+${int(c.linesAdded)} / −${int(c.linesRemoved)} lines across ${int(c.sessions)} sessions`} note="Claude Code edits that you accepted">
              <div className="langbar">
                {c.languages.map((l) => (
                  <i key={l.name} style={{ flex: l.pct, background: l.color }} data-tip={`${l.name}: ${pct(l.pct)}`} />
                ))}
              </div>
              <ul className="langs">
                {c.languages.map((l) => (
                  <li key={l.name}>
                    <i style={{ background: l.color }} />
                    {l.name} <small>{pct(l.pct)}</small>
                  </li>
                ))}
              </ul>
              <Bars rows={c.projects.map((x) => ({ label: x.name, value: x.prompts, sub: `${x.sessions} sessions · ${x.days} days · ${usd(x.usd)}` }))} />
            </Panel>
            <Panel title={`Favorite tool: ${c.tools[0]?.name ?? '—'}`} note="Tool calls and the shell commands Claude ran most">
              <div className="two">
                <Bars rows={c.tools.slice(0, 8).map((x) => ({ label: x.name, value: x.count }))} color={SERIES.chat} />
                <Bars rows={c.bash.slice(0, 8).map((x) => ({ label: <code>{x.name}</code>, value: x.count, tip: `${x.name}: ${int(x.count)}` }))} />
              </div>
            </Panel>
            <Panel title="Trust issues" note="Interruptions, rejections and other drama">
              <div className="minis">
                {(
                  [
                    ['Interrupts', c.interrupts],
                    ['Rejected edits', c.rejections],
                    ['Tool errors', c.toolErrors],
                    ['Usage-limit hits', c.limitHits],
                    ['Compactions', c.compactions],
                    ['Sub-agents', c.subagents],
                    ['rm -rf', c.danger.rmrf ?? 0],
                    ['Force pushes', c.danger['force-push'] ?? 0],
                    ['--no-verify', c.danger['no-verify'] ?? 0],
                  ] as [string, number][]
                ).map(([k, v]) => (
                  <div key={k}>
                    <b>{int(v)}</b>
                    <span>{k}</span>
                  </div>
                ))}
              </div>
              {c.slash.length > 0 && (
                <p className="note" style={{ marginTop: 12 }}>
                  Top slash commands: {c.slash.slice(0, 5).map((x) => `${x.name} ×${x.count}`).join(' · ')}
                </p>
              )}
            </Panel>
          </>
        )}

        {r.chat && (
          <Panel title={`${int(r.chat.conversations)} claude.ai conversations`} note={`${pct(r.chat.oneAndDonePct)} were one-and-done`}>
            <div className="minis">
              {(
                [
                  ['Files attached', r.chat.attachments],
                  ['Images', r.chat.images],
                  ['PDFs', r.chat.pdfs],
                  ['Artifacts made', r.chat.artifacts],
                  ['Web searches', r.chat.searches],
                  ['Projects', r.chat.projects],
                ] as [string, number][]
              ).map(([k, v]) => (
                <div key={k}>
                  <b>{int(v)}</b>
                  <span>{k}</span>
                </div>
              ))}
            </div>
          </Panel>
        )}

        <Panel title="Threads worth remembering">
          <ul className="facts">
            {r.threads.onRepeat && (
              <li>
                On repeat: “{r.threads.onRepeat.title}” on {r.threads.onRepeat.days} different days
              </li>
            )}
            {r.threads.longest && (
              <li>
                Longest: “{r.threads.longest.title}”, {plural(r.threads.longest.prompts, 'prompt')} from you
              </li>
            )}
            {r.threads.first && (
              <li>
                First of the year: “{r.threads.first.title}” ({day(r.threads.first.date)})
              </li>
            )}
            {r.chrono.latestPrompt && (
              <li>
                Latest-night prompt: {r.chrono.latestPrompt.time}, “{r.chrono.latestPrompt.title}”
              </li>
            )}
          </ul>
          <h3 className="roast-h">The roast</h3>
          <ul className="facts">
            {r.roast.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </Panel>
        <AiPanel r={r} dataset={dataset} ai={ai} setAi={setAi} />
      </div>

      <footer className="dash-foot">
        <p>
          Everything above was computed in this tab. Nothing was uploaded. Costs are estimates at list API prices. retro is unofficial and not affiliated with Anthropic.
        </p>
        <button
          className="btn small ghost"
          onClick={() => download(`claude-retro-${r.year}.json`, JSON.stringify(dataset))}
          title="Counts, timestamps, titles and short opening snippets. No full message text."
        >
          Download my data (JSON)
        </button>
      </footer>

      {tip && (
        <div className="tooltip" style={{ left: tip.x + 14, top: tip.y + 14 }}>
          {tip.text}
        </div>
      )}
    </main>
  );
}


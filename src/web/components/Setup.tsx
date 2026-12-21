import { PLANS, type PlanId, type Retro } from '../../core';
import { int } from '../lib/format';
import { Cassette } from './Logo';

export interface Options {
  year: number;
  plan: PlanId;
}

export function PlanPicker({ value, onChange, hasCode }: { value: PlanId; onChange: (p: PlanId) => void; hasCode: boolean }) {
  return (
    <div className="seg" role="radiogroup" aria-label="Your plan">
      {PLANS.filter((p) => hasCode || p.id !== 'api').map((p) => (
        <button key={p.id} role="radio" aria-checked={value === p.id} className={value === p.id ? 'on' : ''} onClick={() => onChange(p.id)}>
          {p.label}
          {p.monthly > 0 && <small>${p.monthly}/mo</small>}
        </button>
      ))}
    </div>
  );
}

export function YearPicker({ years, value, onChange }: { years: number[]; value: number; onChange: (y: number) => void }) {
  return (
    <div className="seg" role="radiogroup" aria-label="Year">
      {years.map((y) => (
        <button key={y} role="radio" aria-checked={value === y} className={value === y ? 'on' : ''} onClick={() => onChange(y)}>
          {y}
        </button>
      ))}
    </div>
  );
}

export function Setup({
  retro,
  years,
  opts,
  setOpts,
  onPlay,
  onDashboard,
  onBack,
  notes,
}: {
  retro: Retro;
  years: number[];
  opts: Options;
  setOpts: (o: Options) => void;
  onPlay: () => void;
  onDashboard: () => void;
  onBack: () => void;
  notes: string[];
}) {
  const t = retro.totals;
  return (
    <main className="setup">
      <div className="setup-card">
        <Cassette size={120} spin />
        <h1 className="display">Your tape is ready.</h1>
        <p className="found">
          {retro.demo && <b>Demo data. </b>}
          Found {int(t.prompts)} messages from you across {int(t.conversations)} {retro.sources.length > 1 ? 'chats and sessions' : retro.code ? 'sessions' : 'chats'} in{' '}
          {opts.year}.
        </p>
        {notes.map((n) => (
          <p key={n} className="fine">
            {n}
          </p>
        ))}
        {years.length > 1 && (
          <label className="field">
            <span>Which year?</span>
            <YearPicker years={years} value={opts.year} onChange={(year) => setOpts({ ...opts, year })} />
          </label>
        )}
        <label className="field">
          <span>Your plan (for the receipt)</span>
          <PlanPicker value={opts.plan} hasCode={!!retro.code} onChange={(plan) => setOpts({ ...opts, plan })} />
        </label>
        <div className="cta">
          <button className="btn big-btn" onClick={onPlay} autoFocus>
            ▶ Press play
          </button>
          <button className="btn ghost" onClick={onDashboard}>
            Skip to the dashboard
          </button>
        </div>
        <button className="linkish" onClick={onBack}>
          ← Use different files
        </button>
      </div>
    </main>
  );
}

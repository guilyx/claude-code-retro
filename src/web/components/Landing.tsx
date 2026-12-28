import { Cassette, Spark } from './Logo';

export function Landing({ year, onStart, onDemo, error }: { year: number; onStart: () => void; onDemo: () => void; error?: string }) {
  return (
    <main className="landing">
      <header className="top">
        <span className="wordmark">
          <Cassette size={30} />
          <span>
            retro<em>’{String(year).slice(2)}</em>
          </span>
        </span>
        <span className="top-note">Unofficial · free · private</span>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <h1 className="display">
            Your year with Claude, <span className="accent">rewound.</span>
          </h1>
          <p className="sub">
            Your streaks, top topics, night-owl score, what it would have cost, every time you ghosted Claude, and a poster to share. On your phone or your
            laptop.
          </p>
          <div className="cta">
            <button className="btn big-btn" onClick={onStart}>
              Start my recap
            </button>
            <button className="btn ghost big-btn" onClick={onDemo}>
              See a demo
            </button>
          </div>
          <p className="cta-note">The demo is a made-up person’s year, so you can see the cards before using your own.</p>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </div>
        <div className="hero-art" aria-hidden="true">
          <Spark size={90} className="s1 floaty" />
          <Spark size={60} className="s2 floaty" />
          <Spark size={40} className="s3 floaty" />
          <div className="tape">
            <Cassette size={420} spin />
            <span className="label">
              My {year} mixtape
              <small>A: chats · B: Claude Code</small>
            </span>
          </div>
        </div>
      </section>

      <section className="pledge">
        <h2 className="display">Nothing leaves your browser.</h2>
        <ul>
          <li>
            <b>No upload.</b> Your files are read inside this page. There is no server to send them to.
          </li>
          <li>
            <b>No storage.</b> No accounts, cookies or tracking. Close the tab and it’s gone.
          </li>
          <li>
            <b>Locked down.</b> The page is only allowed to talk to itself, so it couldn’t send your data anywhere even if it tried.
          </li>
        </ul>
      </section>

      <section className="steps3">
        <div>
          <b>1</b>
          <span>Tell us where you use Claude.</span>
        </div>
        <div>
          <b>2</b>
          <span>Grab your file: a ZIP from claude.ai, or your Claude Code folder.</span>
        </div>
        <div>
          <b>3</b>
          <span>Swipe through your year. Share the poster.</span>
        </div>
      </section>

      <footer className="foot">
        <span>
          retro is an unofficial fan project, not affiliated with or endorsed by Anthropic. Claude is a trademark of Anthropic. Costs are estimates at list API
          prices.
        </span>
      </footer>
    </main>
  );
}

export function Loading({ label, pct }: { label: string; pct: number }) {
  return (
    <main className="loading" aria-live="polite">
      <Cassette size={180} spin />
      <p className="display">Rewinding…</p>
      <div className="bar">
        <i style={{ width: `${Math.max(4, Math.round(pct * 100))}%` }} />
      </div>
      <p className="label">{label}</p>
    </main>
  );
}

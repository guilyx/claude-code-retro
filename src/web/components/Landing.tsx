import { Finder } from './Finder';
import { Cassette, Spark, Wordmark } from './Logo';

/** One page, one job: find your files, then press play. */
export function Landing({ year, onFiles, onDemo, error }: { year: number; onFiles: (files: File[]) => void; onDemo: () => void; error?: string }) {
  return (
    <main className="landing">
      <header className="top">
        <Wordmark year={year} />
        <span className="top-note">Unofficial fan project</span>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <h1 className="display">
            Your year with Claude, <span className="accent">rewound.</span>
          </h1>
          <p className="sub">We find your Claude files on this device and turn them into a story you can swipe through and share. Nothing is uploaded.</p>
          <Finder onFiles={onFiles} onDemo={onDemo} />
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
              My {year} Mixtape
              <small>A: chats · B: Claude Code</small>
            </span>
          </div>
        </div>
      </section>

      <section className="pledge">
        <h2 className="display">Nothing leaves your device.</h2>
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

      <footer className="foot">
        <span>
          Claude Mixtape is an unofficial fan project, not affiliated with or endorsed by Anthropic. Claude is a trademark of Anthropic. Costs are estimates at list
          API prices.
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

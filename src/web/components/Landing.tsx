import { useRef, useState } from 'react';
import { Cassette, Spark } from './Logo';

const CLI = 'npx claude-retro';

export function Landing({ year, onFiles, onDemo, error }: { year: number; onFiles: (files: File[]) => void; onDemo: () => void; error?: string }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const dirRef = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);

  const pick = (list: FileList | null) => {
    if (list?.length) onFiles([...list]);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(CLI);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked: the command is visible anyway */
    }
  };

  return (
    <main className="landing">
      <header className="top">
        <span className="wordmark">
          <Cassette size={30} />
          <span>
            retro<em>’{String(year).slice(2)}</em>
          </span>
        </span>
        <span className="top-note">Unofficial · runs entirely in your browser</span>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <h1 className="display">
            Your year with Claude, <span className="accent">rewound.</span>
          </h1>
          <p className="sub">
            Streaks, night-owl scores, your top topics, the models on heavy rotation, what it would have cost at API prices, and a forensic report on every
            time you ghosted Claude. Then a poster to flex.
          </p>
          <div className="cta">
            <button className="btn" onClick={() => fileRef.current?.click()}>
              Add your files
            </button>
            <button className="btn ghost" onClick={onDemo}>
              Try the demo
            </button>
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <input ref={fileRef} type="file" multiple accept=".zip,.json,.jsonl" hidden onChange={(e) => pick(e.target.files)} />
          <input
            ref={dirRef}
            type="file"
            hidden
            multiple
            onChange={(e) => pick(e.target.files)}
            {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
          />
        </div>
        <div className="hero-art" aria-hidden="true">
          <Spark size={90} className="s1 floaty" />
          <Spark size={60} className="s2 floaty" />
          <Spark size={40} className="s3 floaty" />
          <div className="tape">
            <Cassette size={420} spin />
            <span className="label">
              My {year} mixtape
              <small>A: claude.ai · B: Claude Code</small>
            </span>
          </div>
        </div>
      </section>

      <section className="drop" onClick={() => fileRef.current?.click()}>
        <b>Drop files anywhere on this page</b>
        <span>claude.ai export (.zip) · Claude Code logs (folder, .jsonl or a claude-retro .json)</span>
        <button
          className="btn small light"
          onClick={(e) => {
            e.stopPropagation();
            dirRef.current?.click();
          }}
        >
          Or pick a folder
        </button>
      </section>

      <section className="pledge">
        <h2 className="display">Nothing leaves your browser.</h2>
        <ul>
          <li>
            <b>No upload.</b> Your files are read inside this tab by a local worker. There is no server to send them to.
          </li>
          <li>
            <b>No storage.</b> No cookies, no accounts, no analytics. Close the tab and it’s gone.
          </li>
          <li>
            <b>No AI peeking.</b> Topics are tagged with plain keyword rules on your own device. Message text is never kept, only counts.
          </li>
        </ul>
      </section>

      <section className="howto">
        <div>
          <h3>
            <span className="num">A</span> claude.ai chats
          </h3>
          <ol>
            <li>On claude.ai (web or desktop), open Settings → Privacy → Export data.</li>
            <li>Wait for the email. It links to a ZIP.</li>
            <li>Drop that ZIP here. Don’t even unzip it.</li>
          </ol>
          <p className="fine">The mobile apps can’t export. The export has your messages but no token counts, so spending is estimated.</p>
        </div>
        <div>
          <h3>
            <span className="num">B</span> Claude Code
          </h3>
          <ol>
            <li>
              Run this in a terminal. It reads <code>~/.claude/projects</code> locally, prints your recap and opens it here:
              <button className="cmd" onClick={copy} title="Copy command">
                <code>{CLI}</code>
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </li>
            <li>
              Or drop the <code>~/.claude/projects</code> folder straight onto this page. On a Mac, press ⌘⇧. in the file picker to see hidden folders.
            </li>
          </ol>
          <p className="fine">Claude Code logs include real token counts, so the spend estimate is much closer.</p>
        </div>
      </section>

      <footer className="foot">
        <span>
          retro is an unofficial fan project. It is not affiliated with or endorsed by Anthropic. Claude is a trademark of Anthropic. Costs are estimates at list API prices.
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

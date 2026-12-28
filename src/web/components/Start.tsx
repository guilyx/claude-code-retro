import { useRef, useState, type ReactNode } from 'react';
import { detectDevice, type Device } from '../lib/device';
import { canPickFolder, findInFolder, zipHasConversations } from '../lib/finder';
import { Cassette } from './Logo';

type Source = 'chat' | 'code' | 'both';

interface Added {
  files: File[];
  label: string;
}

const SETTINGS_URL = 'https://claude.ai/settings';

const convFiles = (n: number) => `${n.toLocaleString('en-US')} conversation file${n === 1 ? '' : 's'}`;

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="mini">
      <span className="mini-n">{n}</span>
      <div>{children}</div>
    </li>
  );
}

/**
 * The guided path: one question, then a short checklist per data source,
 * tuned for phones (upload a ZIP, no folders) or computers (folder access).
 */
export function Start({ year, onFiles, onDemo, onBack }: { year: number; onFiles: (files: File[]) => void; onDemo: () => void; onBack: () => void }) {
  const [device, setDevice] = useState<Device>(detectDevice);
  const [source, setSource] = useState<Source | null>(null);
  const [chat, setChat] = useState<Added | null>(null);
  const [code, setCode] = useState<Added | null>(null);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  const zipRef = useRef<HTMLInputElement>(null);
  const dirRef = useRef<HTMLInputElement>(null);
  const folders = device === 'computer' && canPickFolder();

  const wantChat = source === 'chat' || source === 'both';
  const wantCode = source === 'code' || source === 'both';
  const codeHere = wantCode && device === 'computer';
  const ready = (wantChat && chat) || (codeHere && code);

  const pickZip = async (files: File[]) => {
    setErr('');
    if (!files.length) return;
    const ok: File[] = [];
    for (const f of files) {
      if (/\.zip$/i.test(f.name) ? await zipHasConversations(f) : /\.json$/i.test(f.name)) ok.push(f);
    }
    if (!ok.length) {
      setErr('That doesn’t look like a claude.ai export. It should be a ZIP with a conversations.json file inside, straight from the export email.');
      return;
    }
    setChat({ files: ok, label: ok.map((f) => f.name).join(', ') });
  };

  const pickDir = (all: File[]) => {
    setErr('');
    const files = all.filter((f) => /\.jsonl$/i.test(f.name));
    if (!files.length) {
      setErr('No Claude Code history in that folder. Pick the .claude folder in your home folder.');
      return;
    }
    setCode({ files, label: convFiles(files.length) });
  };

  const find = async (kind: 'chat' | 'code') => {
    setErr('');
    try {
      const found = await findInFolder((label) => setBusy(label), { kind, startIn: kind === 'chat' ? 'downloads' : undefined });
      setBusy('');
      if (!found) return;
      if (kind === 'chat') {
        if (!found.exportName) {
          setErr(`No claude.ai export in “${found.folder}”. Is the email link downloaded yet? You can also choose the ZIP yourself.`);
          return;
        }
        setChat({ files: found.files, label: found.exportName });
      } else {
        if (!found.transcripts) {
          setErr(`No Claude Code history in “${found.folder}”. Choose the .claude folder in your home folder.`);
          return;
        }
        setCode({ files: found.files, label: convFiles(found.transcripts) });
      }
    } catch (e) {
      setBusy('');
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  const sendLink = async () => {
    const url = location.origin + location.pathname;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'retro: my year with Claude', text: 'Open this on my laptop to add my Claude Code year', url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      /* cancelled */
    }
  };

  const DeviceSwitch = (
    <div className="device">
      <span>Steps for</span>
      <div className="seg" role="radiogroup" aria-label="Your device">
        {(['phone', 'computer'] as Device[]).map((d) => (
          <button key={d} role="radio" aria-checked={device === d} className={device === d ? 'on' : ''} onClick={() => setDevice(d)}>
            {d === 'phone' ? '📱 Phone or tablet' : '💻 Computer'}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <main className="start">
      <header className="top">
        <button className="linkish back" onClick={source ? () => setSource(null) : onBack}>
          ← Back
        </button>
        <span className="wordmark">
          <Cassette size={28} />
          <span>
            retro<em>’{String(year).slice(2)}</em>
          </span>
        </span>
        <span className="dots" aria-label={`Step ${source ? 2 : 1} of 2`}>
          <i className="on" />
          <i className={source ? 'on' : ''} />
        </span>
      </header>

      {!source ? (
        <section className="ask">
          <h1 className="display">Where do you use Claude?</h1>
          <p className="sub">Pick one. You can add the other later.</p>
          <div className="choices">
            <button className="choice" onClick={() => setSource('chat')}>
              <span className="emo">💬</span>
              <b>Chats</b>
              <span>claude.ai, the desktop app or the mobile app</span>
            </button>
            <button className="choice" onClick={() => setSource('code')}>
              <span className="emo">⌨️</span>
              <b>Claude Code</b>
              <span>in your terminal or code editor</span>
            </button>
            <button className="choice" onClick={() => setSource('both')}>
              <span className="emo">✨</span>
              <b>Both</b>
              <span>one recap for everything</span>
            </button>
          </div>
          {DeviceSwitch}
        </section>
      ) : (
        <section className="tasks">
          <h1 className="display">{ready ? 'Ready when you are.' : 'Two minutes of homework.'}</h1>
          {DeviceSwitch}

          {wantChat && (
            <article className={`task ${chat ? 'done' : ''}`}>
              <h2>💬 Your chats</h2>
              {chat ? (
                <p className="added">
                  ✓ Added <b>{chat.label}</b>{' '}
                  <button className="linkish" onClick={() => setChat(null)}>
                    Change
                  </button>
                </p>
              ) : (
                <>
                  <ol>
                    <Step n={1}>
                      Ask Claude for your data: on claude.ai go to <b>Settings → Privacy → Export data</b>.{' '}
                      {device === 'phone' && <span className="hint">Use your phone’s browser. The Claude app can’t export.</span>}
                      <a className="btn small light" href={SETTINGS_URL} target="_blank" rel="noreferrer">
                        Open claude.ai settings ↗
                      </a>
                    </Step>
                    <Step n={2}>
                      Wait for the email (usually a few minutes) and tap its link to download the ZIP.{' '}
                      <span className="hint">
                        {device === 'phone'
                          ? 'On iPhone it lands in Files → Downloads. On Android, in Downloads.'
                          : 'It lands in your Downloads folder. No need to unzip it.'}
                      </span>
                    </Step>
                    <Step n={3}>
                      <div className="acts">
                        {folders && (
                          <button className="btn" onClick={() => find('chat')} disabled={!!busy}>
                            Find it in my Downloads
                          </button>
                        )}
                        <button className={folders ? 'btn ghost' : 'btn'} onClick={() => zipRef.current?.click()} disabled={!!busy}>
                          {device === 'phone' ? 'Upload the ZIP' : 'Choose the ZIP'}
                        </button>
                      </div>
                    </Step>
                  </ol>
                </>
              )}
            </article>
          )}

          {wantCode && (
            <article className={`task ${code ? 'done' : ''}`}>
              <h2>⌨️ Your Claude Code history</h2>
              {device === 'phone' ? (
                <>
                  <p>Claude Code keeps its history on your computer, so this part needs your laptop.</p>
                  <div className="acts">
                    <button className="btn light" onClick={sendLink}>
                      {copied ? 'Link copied' : 'Send this page to my laptop'}
                    </button>
                  </div>
                  {source === 'both' && <p className="hint">You can make your chat recap now and add Code later on a computer.</p>}
                </>
              ) : code ? (
                <p className="added">
                  ✓ Added <b>{code.label}</b>{' '}
                  <button className="linkish" onClick={() => setCode(null)}>
                    Change
                  </button>
                </p>
              ) : (
                <ol>
                  <Step n={1}>
                    It’s saved on this computer in a hidden folder called <b>.claude</b>, inside your home folder.
                    <span className="hint">
                      In the picker, open your home folder and choose <b>.claude</b>. Mac: press ⌘ ⇧ . to show hidden folders. Windows: C:\Users\you\.claude
                    </span>
                  </Step>
                  <Step n={2}>
                    <div className="acts">
                      <button className="btn" onClick={() => (folders ? find('code') : dirRef.current?.click())} disabled={!!busy}>
                        Choose my .claude folder
                      </button>
                    </div>
                  </Step>
                </ol>
              )}
            </article>
          )}

          {busy && (
            <p className="busy" aria-live="polite">
              <Cassette size={22} spin /> {busy}
            </p>
          )}
          {err && (
            <p className="error" role="alert">
              {err}
            </p>
          )}

          <div className="go">
            <button className="btn big-btn" disabled={!ready} onClick={() => onFiles([...(chat?.files ?? []), ...(codeHere ? (code?.files ?? []) : [])])}>
              ▶ Make my recap
            </button>
            <button className="linkish" onClick={onDemo}>
              Waiting on the email? See a demo with made-up data
            </button>
          </div>
          <p className="fine center">Your files are read inside this page and never uploaded anywhere.</p>
        </section>
      )}

      <input ref={zipRef} type="file" accept=".zip,.json,application/zip" hidden onChange={(e) => {
          const f = [...(e.target.files ?? [])];
          e.target.value = '';
          pickZip(f);
        }}
      />
      <input ref={dirRef} type="file" hidden multiple {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
        onChange={(e) => {
          const f = [...(e.target.files ?? [])];
          e.target.value = '';
          pickDir(f);
        }}
      />
    </main>
  );
}

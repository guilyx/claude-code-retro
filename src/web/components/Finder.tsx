import { useRef, useState } from 'react';
import { detectDevice, detectOS, folderPath, goToKeys, type OS } from '../lib/device';
import { canChooseFolder, canPickFolder, findInFolder, scanFileList, zipHasConversations, type Found } from '../lib/finder';
import { CLI_COMMAND, CLI_PUBLISHED } from '../lib/config';
import { Cassette } from './Logo';

/**
 * The one thing the landing page asks you to do: find your files.
 * Computer: scan Downloads for the claude.ai export, then .claude for Claude Code.
 * Phone: no folder access exists on mobile browsers, so "find" opens the file picker.
 * If nothing turns up, manual upload is right there.
 */

type Slot = { files: File[]; label: string } | 'none' | 'skip' | null;

const SETTINGS_URL = 'https://claude.ai/settings';
const plural = (n: number, w: string) => `${n.toLocaleString('en-US')} ${w}${n === 1 ? '' : 's'}`;

/** The hidden-folder shortcut: we copy the path, the picker's "go to folder" keys do the rest. */
function Shortcut({ os, path }: { os: OS; path: string }) {
  const { keys, then } = goToKeys(os);
  return (
    <div className="shortcut">
      <span>When the window opens, press</span>
      <span className="keys">
        {keys.map((k) => (
          <kbd key={k}>{k}</kbd>
        ))}
      </span>
      <span>
        {then}. We copy <code>{path}</code> for you.
      </span>
    </div>
  );
}

function Row({ ok, label, detail }: { ok: boolean | null; label: string; detail: string }) {
  return (
    <li className={`found-row ${ok ? 'ok' : ok === false ? 'no' : ''}`}>
      <span className="mark">{ok ? '✓' : ok === false ? '–' : '…'}</span>
      <span>
        <b>{label}</b> {detail}
      </span>
    </li>
  );
}

export function Finder({ onFiles, onDemo }: { onFiles: (files: File[]) => void; onDemo: () => void }) {
  const phone = detectDevice() === 'phone';
  const os = detectOS();
  const claudePath = folderPath(os, 'claude');
  const downloadsPath = folderPath(os, 'downloads');
  // copy without awaiting, so the folder picker still opens inside the same click
  const copyPath = (path: string) => {
    navigator.clipboard?.writeText(path).catch(() => {});
  };
  const native = canPickFolder();
  const folderInput = canChooseFolder();
  const canFind = !phone && (native || folderInput);

  const [chat, setChat] = useState<Slot>(null);
  const [code, setCode] = useState<Slot>(null);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [manual, setManual] = useState(false);
  const [copied, setCopied] = useState(false);

  const zipRef = useRef<HTMLInputElement>(null);
  const chatDirRef = useRef<HTMLInputElement>(null);
  const codeDirRef = useRef<HTMLInputElement>(null);

  const chatFiles = chat && typeof chat === 'object' ? chat.files : [];
  const codeFiles = code && typeof code === 'object' ? code.files : [];
  const found = chatFiles.length + codeFiles.length > 0;
  const step = chat === null ? 1 : code === null && !phone ? 2 : 3;

  const takeChat = (r: Found) => setChat(r.exportName ? { files: r.files, label: r.exportName } : 'none');
  const takeCode = (r: Found) => setCode(r.transcripts ? { files: r.files, label: plural(r.transcripts, 'conversation') } : 'none');
  const status = (label: string) => setBusy(label);

  // step 1: the claude.ai export, normally in Downloads
  const findChat = async () => {
    setErr('');
    if (!native) {
      copyPath(downloadsPath);
      return chatDirRef.current?.click();
    }
    try {
      const r = await findInFolder(status, { kind: 'chat', startIn: 'downloads' });
      setBusy('');
      if (r) takeChat(r);
    } catch (e) {
      setBusy('');
      setErr((e as Error).message);
    }
  };

  // step 2: Claude Code transcripts in ~/.claude
  const findCode = async () => {
    setErr('');
    copyPath(claudePath);
    if (!native) return codeDirRef.current?.click();
    try {
      const r = await findInFolder(status, { kind: 'code' });
      setBusy('');
      if (r) takeCode(r);
    } catch (e) {
      setBusy('');
      setErr((e as Error).message);
    }
  };

  const fromDirInput = async (files: File[], kind: 'chat' | 'code') => {
    if (!files.length) return;
    setBusy(`Looking through ${plural(files.length, 'file')}…`);
    const r = await scanFileList(files, status, kind);
    setBusy('');
    if (kind === 'chat') takeChat(r);
    else takeCode(r);
  };

  const fromZip = async (files: File[]) => {
    setErr('');
    const ok: File[] = [];
    for (const f of files) if (/\.zip$/i.test(f.name) ? await zipHasConversations(f) : /\.json$/i.test(f.name)) ok.push(f);
    if (!ok.length) {
      setErr('That isn’t a claude.ai export. Look for the ZIP from the “Your data export is ready” email.');
      return;
    }
    setChat({ files: ok, label: ok.map((f) => f.name).join(', ') });
    if (!phone && code === null) setCode('skip');
  };

  const sendLink = async () => {
    const url = location.origin + location.pathname;
    try {
      if (navigator.share) await navigator.share({ title: 'Claude Mixtape: my year with Claude', url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      }
    } catch {
      /* cancelled */
    }
  };

  const pickZip = () => zipRef.current?.click();
  const go = () => onFiles([...chatFiles, ...codeFiles]);

  return (
    <div className="finder">
      {phone ? (
        // ---------- phone ----------
        chat && typeof chat === 'object' ? (
          <>
            <ul className="found-rows">
              <Row ok label="Chats:" detail={chat.label} />
            </ul>
            <button className="btn big-btn wide" onClick={go}>
              ▶ Play my mixtape
            </button>
          </>
        ) : (
          <>
            <button className="btn big-btn wide" onClick={pickZip}>
              📦 Find my Claude export
            </button>
            <p className="cap">Pick the ZIP from the “your data export is ready” email. It’s in Files → Downloads.</p>
            <details className="how">
              <summary>Don’t have it yet?</summary>
              <ol>
                <li>
                  In your phone’s browser (not the Claude app), open claude.ai → Settings → Privacy → <b>Export data</b>.
                </li>
                <li>Wait for the email, usually a few minutes, and download the ZIP.</li>
                <li>Come back here and tap Find my Claude export.</li>
              </ol>
              <a className="btn small light" href={SETTINGS_URL} target="_blank" rel="noreferrer">
                Open claude.ai settings ↗
              </a>
            </details>
            <p className="cap">
              Use Claude Code? That history lives on your computer.{' '}
              <button className="linkish inline" onClick={sendLink}>
                {copied ? 'Link copied' : 'Send this page to my laptop'}
              </button>
            </p>
          </>
        )
      ) : step < 3 && !manual ? (
        // ---------- computer: guided scan ----------
        <>
          {step === 1 ? (
            <>
              <button className="btn big-btn wide" onClick={canFind ? findChat : () => setManual(true)} disabled={!!busy}>
                🔍 Find my files
              </button>
              <p className="cap">
                <b>Step 1 of 2:</b> a window opens{native ? ' in your Downloads folder' : ''}. Pick <b>Downloads</b> and we search it for your claude.ai export.
                {!native && ' Your browser may say “upload”: it only means this page can read the files. Nothing leaves your device.'}
              </p>
              {!native && <Shortcut os={os} path={downloadsPath} />}
            </>
          ) : (
            <>
              <ul className="found-rows">
                <Row ok={typeof chat === 'object'} label="Chats:" detail={typeof chat === 'object' && chat ? chat.label : 'no claude.ai export in that folder'} />
              </ul>
              <p className="cap">
                <b>Step 2 of 2:</b> your Claude Code history is in a hidden folder, <b>.claude</b>. Browsers can’t open it for you, but this gets you there in one paste:
              </p>
              <Shortcut os={os} path={claudePath} />
              <button className="btn big-btn wide" onClick={findCode} disabled={!!busy}>
                🔍 Open my .claude folder
              </button>
              <button className="linkish" onClick={() => setCode('skip')}>
                Skip, I don’t use Claude Code
              </button>
            </>
          )}
        </>
      ) : (
        // ---------- computer: results ----------
        <>
          <ul className="found-rows">
            <Row ok={typeof chat === 'object' && !!chat} label="Chats:" detail={typeof chat === 'object' && chat ? chat.label : 'not found'} />
            {code !== 'skip' && <Row ok={typeof code === 'object' && !!code} label="Claude Code:" detail={typeof code === 'object' && code ? code.label : 'not found'} />}
          </ul>
          {found ? (
            <button className="btn big-btn wide" onClick={go}>
              ▶ Play my mixtape
            </button>
          ) : (
            <p className="cap">Nothing yet. Add your files by hand below, or grab your export first.</p>
          )}
        </>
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

      {!phone && (manual || (step === 3 && !found)) && (
        <div className="manual">
          <h3>Add files by hand</h3>
          <div className="acts">
            <button className="btn light" onClick={pickZip}>
              Choose my claude.ai ZIP
            </button>
            {folderInput && (
              <button
                className="btn ghost"
                onClick={() => {
                  copyPath(claudePath);
                  codeDirRef.current?.click();
                }}
              >
                Choose my .claude folder
              </button>
            )}
          </div>
          <p className="cap">
            No export yet? On claude.ai: Settings → Privacy → <b>Export data</b>. It arrives by email in a few minutes.{' '}
            <a href={SETTINGS_URL} target="_blank" rel="noreferrer">
              Open claude.ai settings ↗
            </a>
          </p>
          <p className="cap">You can also drag files or folders anywhere onto this page.</p>
        </div>
      )}

      {!phone && CLI_PUBLISHED && (
        <p className="cap">
          Zero clicks: run{' '}
          <button className="linkish inline" onClick={() => navigator.clipboard?.writeText(CLI_COMMAND).catch(() => {})} title="Copy">
            <code>{CLI_COMMAND}</code>
          </button>{' '}
          in a terminal. It finds both folders by itself and opens your mixtape.
        </p>
      )}
      <p className="alt">
        {!phone && !manual && step < 3 && (
          <>
            <button className="linkish inline" onClick={() => setManual(true)}>
              Upload manually
            </button>
            {' · '}
          </>
        )}
        <button className="linkish inline" onClick={onDemo}>
          See a demo with made-up data
        </button>
      </p>

      <input
        ref={zipRef}
        type="file"
        accept=".zip,.json,application/zip"
        hidden
        onChange={(e) => {
          const f = [...(e.target.files ?? [])];
          e.target.value = '';
          fromZip(f);
        }}
      />
      {[chatDirRef, codeDirRef].map((ref, i) => (
        <input
          key={i}
          ref={ref}
          type="file"
          hidden
          multiple
          {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
          onChange={(e) => {
            const f = [...(e.target.files ?? [])];
            e.target.value = '';
            fromDirInput(f, i === 0 ? 'chat' : 'code');
          }}
        />
      ))}
    </div>
  );
}

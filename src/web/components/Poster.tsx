import { useEffect, useState } from 'react';
import type { Retro } from '../../core';
import { detectDevice } from '../lib/device';
import { compact, int, usd } from '../lib/format';

const W = 1080;
const H = 1920;
const DISPLAY = '"Fraunces Variable", Georgia, serif';
const SANS = '"Space Grotesk Variable", system-ui, sans-serif';

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > max && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function cassette(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  const k = s / 64;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.fillStyle = '#d97757';
  rr(ctx, 2, 10, 60, 44, 9);
  ctx.fill();
  ctx.fillStyle = '#1a1714';
  rr(ctx, 9, 16, 46, 22, 5);
  ctx.fill();
  ctx.fillStyle = '#f6f1e8';
  ctx.beginPath();
  ctx.arc(22, 27, 7, 0, Math.PI * 2);
  ctx.arc(42, 27, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b4532f';
  ctx.beginPath();
  ctx.moveTo(16, 54);
  ctx.lineTo(20, 44);
  ctx.lineTo(44, 44);
  ctx.lineTo(48, 54);
  ctx.fill();
  ctx.restore();
}

export async function drawPoster(r: Retro): Promise<Blob> {
  try {
    await Promise.all([
      document.fonts.load(`900 100px ${DISPLAY}`),
      document.fonts.load(`700 40px ${SANS}`),
      document.fonts.load(`500 40px ${SANS}`),
    ]);
  } catch {
    /* fonts are a nice-to-have */
  }
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // background + aura
  ctx.fillStyle = '#161412';
  ctx.fillRect(0, 0, W, H);
  const blobs: [string, number, number, number][] = [
    [r.aura[0], 160, 380, 700],
    [r.aura[1], 980, 980, 650],
    [r.aura[2], 300, 1750, 700],
  ];
  for (const [c, x, y, rad] of blobs) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, c + 'aa');
    g.addColorStop(1, c + '00');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  const M = 72;
  // header
  cassette(ctx, M - 6, 78, 72);
  ctx.fillStyle = '#f6f1e8';
  ctx.font = `900 50px ${DISPLAY}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('Claude ', M + 78, 134);
  const rw = ctx.measureText('Claude ').width;
  ctx.fillStyle = '#d97757';
  ctx.fillText(`Mixtape ’${String(r.year).slice(2)}`, M + 78 + rw, 134);
  ctx.fillStyle = '#f6f1e8';
  ctx.font = `600 30px ${SANS}`;
  ctx.textAlign = 'right';
  ctx.fillText(`My ${r.year} with Claude`, W - M, 130);
  ctx.textAlign = 'left';

  // personality
  ctx.font = `600 32px ${SANS}`;
  ctx.globalAlpha = 0.8;
  ctx.fillText('My Claude personality', M, 250);
  ctx.globalAlpha = 1;
  const letters = r.persona.code.split('');
  const bw = 160;
  letters.forEach((ch, i) => {
    const x = M + i * (bw + 22);
    ctx.fillStyle = '#f6f1e8';
    rr(ctx, x, 274, bw, 160, 28);
    ctx.fill();
    ctx.fillStyle = '#161412';
    ctx.font = `900 128px ${DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.fillText(ch, x + bw / 2, 400);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = '#f6f1e8';
  ctx.font = `900 84px ${DISPLAY}`;
  let y = 530;
  for (const line of wrap(ctx, r.persona.name, W - 2 * M)) {
    ctx.fillText(line, M, y);
    y += 86;
  }
  ctx.font = `500 34px ${SANS}`;
  ctx.globalAlpha = 0.9;
  for (const line of wrap(ctx, r.persona.tagline, W - 2 * M)) {
    ctx.fillText(line, M, y);
    y += 44;
  }
  ctx.globalAlpha = 1;

  // stat tiles
  const topModel = r.models[0]?.label;
  const tiles: [string, string][] = [
    [int(r.totals.prompts), 'messages sent'],
    [int(r.totals.hours), 'hours together'],
    [`${r.streak.longest}`, 'day streak'],
    [r.spend.totalUSD >= 1 ? usd(r.spend.totalUSD) : compact(r.totals.wordsTyped), r.spend.totalUSD >= 1 ? 'of Claude at API prices' : 'words typed'],
    [topModel ? topModel : r.chrono.label, topModel ? 'top artist' : 'chronotype'],
    [r.code ? '+' + compact(r.code.linesAdded) : `${r.chrono.emoji}`, r.code ? 'lines shipped' : r.chrono.label],
  ];
  const tw = (W - 2 * M - 24) / 2;
  const th = 150;
  y = Math.max(y + 24, 770);
  tiles.forEach(([big, label], i) => {
    const x = M + (i % 2) * (tw + 20);
    const ty = y + Math.floor(i / 2) * (th + 20);
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    rr(ctx, x, ty, tw, th, 30);
    ctx.fill();
    ctx.fillStyle = '#f6f1e8';
    ctx.font = `900 72px ${DISPLAY}`;
    let size = 72;
    while (ctx.measureText(big).width > tw - 60 && size > 36) {
      size -= 4;
      ctx.font = `900 ${size}px ${DISPLAY}`;
    }
    ctx.fillText(big, x + 30, ty + 80);
    ctx.font = `600 27px ${SANS}`;
    ctx.globalAlpha = 0.85;
    ctx.fillText(label, x + 30, ty + 124);
    ctx.globalAlpha = 1;
  });
  y += 3 * (th + 20) + 36;

  // topics
  ctx.font = `600 32px ${SANS}`;
  ctx.globalAlpha = 0.8;
  ctx.fillText('Top genres', M, y);
  ctx.globalAlpha = 1;
  y += 20;
  r.topics.slice(0, 5).forEach((t, i) => {
    const ry = y + 44 + i * 54;
    ctx.font = `900 40px ${DISPLAY}`;
    ctx.fillStyle = '#d97757';
    ctx.fillText(String(i + 1), M, ry);
    ctx.fillStyle = '#f6f1e8';
    ctx.font = `600 38px ${SANS}`;
    ctx.fillText(`${t.emoji}  ${t.label}`, M + 56, ry);
    ctx.textAlign = 'right';
    ctx.font = `600 32px ${SANS}`;
    ctx.fillText(`${Math.round(t.pct * 100)}%`, W - M, ry);
    ctx.textAlign = 'left';
  });
  y += 44 + 4 * 54 + 76;

  // three words
  ctx.font = `600 32px ${SANS}`;
  ctx.globalAlpha = 0.8;
  ctx.fillText('My year in 3 words', M, y);
  ctx.globalAlpha = 1;
  ctx.font = `900 74px ${DISPLAY}`;
  ctx.fillStyle = '#ffc94d';
  const words = r.threeWords.join(' · ');
  let size = 74;
  while (ctx.measureText(words).width > W - 2 * M && size > 40) {
    size -= 4;
    ctx.font = `900 ${size}px ${DISPLAY}`;
  }
  ctx.fillText(words, M, y + 80);

  // footer
  ctx.fillStyle = '#f6f1e8';
  ctx.globalAlpha = 0.65;
  ctx.font = `500 25px ${SANS}`;
  ctx.fillText('Claude Mixtape · an unofficial fan project · not affiliated with Anthropic', M, H - 56);
  ctx.globalAlpha = 1;

  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Could not draw the poster'))), 'image/png'));
}

export function caption(r: Retro): string {
  return `My ${r.year} with Claude: ${int(r.totals.prompts)} messages, ${int(r.totals.hours)} hours, a ${r.streak.longest}-day streak. I'm ${r.persona.code} – ${r.persona.name}. Year in 3 words: ${r.threeWords.join(', ')}. #ClaudeMixtape`;
}

export function PosterPanel({ r, onDashboard, onReplay }: { r: Retro; onDashboard: () => void; onReplay: () => void }) {
  const [url, setUrl] = useState('');
  const [blob, setBlob] = useState<Blob | null>(null);
  const [note, setNote] = useState('');
  const phone = detectDevice() === 'phone';

  useEffect(() => {
    let alive = true;
    let made = '';
    drawPoster(r).then((b) => {
      if (!alive) return;
      made = URL.createObjectURL(b);
      setBlob(b);
      setUrl(made);
    });
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [r]);

  const file = () => new File([blob!], `claude-mixtape-${r.year}.png`, { type: 'image/png' });

  const save = () => {
    if (!blob) return;
    try {
      const a = document.createElement('a');
      a.href = url;
      a.download = `claude-mixtape-${r.year}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setNote('Saved. If nothing downloaded, long-press or right-click the image.');
    } catch {
      setNote('Long-press or right-click the image to save it.');
    }
  };

  const share = async () => {
    if (!blob) return;
    try {
      if (navigator.canShare?.({ files: [file()] })) {
        await navigator.share({ files: [file()], text: caption(r) });
        return;
      }
      await navigator.clipboard.writeText(caption(r));
      setNote('Caption copied. Paste it next to the image.');
    } catch {
      setNote('Sharing is blocked here. Save the image and post it yourself.');
    }
  };

  return (
    <>
      <p className="kicker rise" style={{ textAlign: 'center' }}>
        That’s a wrap. Here’s your poster.
      </p>
      {url ? <img className="poster-preview pop" src={url} alt={`Claude Mixtape poster: ${r.persona.name}`} /> : <div className="poster-preview" style={{ aspectRatio: '9/16' }} />}
      <div className="poster-actions">
        {phone ? (
          <>
            <button className="btn" onClick={share}>
              Share
            </button>
            <button className="btn light" onClick={save}>
              Save image
            </button>
          </>
        ) : (
          <>
            <button className="btn" onClick={save}>
              Save image
            </button>
            <button className="btn light" onClick={share}>
              Share
            </button>
          </>
        )}
        <button className="btn ghost" onClick={onDashboard}>
          Explore
        </button>
        <button className="btn ghost" onClick={onReplay}>
          Replay
        </button>
      </div>
      {note && (
        <p className="small" style={{ textAlign: 'center', marginTop: '2cqw' }}>
          {note}
        </p>
      )}
    </>
  );
}

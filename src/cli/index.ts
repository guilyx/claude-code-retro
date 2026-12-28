import { spawn } from 'node:child_process';
import { createReadStream, existsSync, promises as fs } from 'node:fs';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { analyze, ClaudeCodeParser, PLANS, yearsIn, type Dataset, type PlanId } from '../core';
import { banner, bold, clay, dim, recap } from './term';

const HELP = `
  ${bold('claude-code-retro')} · your year with Claude Code, rewound

  Reads your local Claude Code transcripts (~/.claude/projects), prints a recap
  and opens the full story in your browser. Nothing is uploaded anywhere.

  ${bold('Usage')}
    node dist/cli.js [options]      (from a clone of the repo, after npm run build)

  ${bold('Options')}
    --year <yyyy>      year to recap (default: this year, or your latest year)
    --plan <id>        free | pro | max5 | max20 | api  (for the receipt; default max5)
    --dir <path>       folder with *.jsonl transcripts (repeatable)
    --save [file]      write your counts to JSON (default claude-mixtape-<year>.json).
                       Holds timestamps, titles and counts, never full messages.
                       Drop it on the website to merge with your claude.ai export.
    --json             print the computed recap as JSON and exit
    --no-open          print the recap only, don't start the local viewer
    --port <n>         port for the local viewer (default: random)
    -h, --help         show this help
`;

interface Args {
  year?: number;
  plan: PlanId;
  planGiven: boolean;
  dirs: string[];
  save?: string | true;
  json: boolean;
  open: boolean;
  port: number;
}

function parseArgs(argv: string[]): Args {
  const a: Args = { plan: 'max5', planGiven: false, dirs: [], json: false, open: true, port: 0 };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const next = () => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`${k} needs a value`);
      return v;
    };
    if (k === '-h' || k === '--help') {
      console.log(HELP);
      process.exit(0);
    } else if (k === '--year') a.year = Number(next());
    else if (k === '--plan') {
      const p = next() as PlanId;
      if (!PLANS.some((x) => x.id === p)) throw new Error(`Unknown plan "${p}". Use ${PLANS.map((x) => x.id).join(', ')}`);
      a.plan = p;
      a.planGiven = true;
    } else if (k === '--dir') a.dirs.push(resolve(next()));
    else if (k === '--save') a.save = argv[i + 1] && !argv[i + 1].startsWith('-') ? argv[++i] : true;
    else if (k === '--json') a.json = true;
    else if (k === '--no-open') a.open = false;
    else if (k === '--port') a.port = Number(next());
    else throw new Error(`Unknown option ${k}. Try --help`);
  }
  return a;
}

function defaultDirs(): string[] {
  const home = homedir();
  const dirs = [join(home, '.claude', 'projects'), join(home, '.config', 'claude', 'projects')];
  if (process.env.CLAUDE_CONFIG_DIR) dirs.unshift(join(process.env.CLAUDE_CONFIG_DIR, 'projects'));
  return [...new Set(dirs)].filter((d) => existsSync(d));
}

async function walk(dir: string, out: string[] = []): Promise<string[]> {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) await walk(p, out);
    else if (e.isFile() && e.name.endsWith('.jsonl')) out.push(p);
  }
  return out;
}

const spinner = (() => {
  const frames = ['◐', '◓', '◑', '◒'];
  let i = 0;
  let last = 0;
  return (msg: string) => {
    if (!process.stderr.isTTY) return;
    const now = Date.now();
    if (now - last < 80) return;
    last = now;
    process.stderr.write(`\r  ${clay(frames[i++ % 4])} ${msg}`.padEnd(70) + '\r');
  };
})();

async function readLogs(dirs: string[]): Promise<{ dataset: Dataset; files: number; lines: number }> {
  const parser = new ClaudeCodeParser();
  let files = 0;
  for (const root of dirs) {
    const list = await walk(root);
    for (const file of list) {
      files++;
      const parts = relative(root, file).split(sep);
      const hint = { project: parts.length > 1 ? parts[0] : undefined, session: parts[parts.length - 1].replace(/\.jsonl$/, '') };
      const rl = createInterface({ input: createReadStream(file, { encoding: 'utf8' }), crlfDelay: Infinity });
      for await (const line of rl) {
        if (line) parser.addLine(line.trim(), hint);
      }
      spinner(`Rewinding ${files}/${list.length} transcripts · ${parser.lineCount.toLocaleString('en-US')} lines`);
    }
  }
  if (process.stderr.isTTY) process.stderr.write(' '.repeat(72) + '\r');
  return { dataset: parser.finish(), files, lines: parser.lineCount };
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.png': 'image/png',
};

function serve(webDir: string, data: string, port: number): Promise<string> {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname === '/data.json') {
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(data);
      return;
    }
    const path = resolve(webDir, '.' + (url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)));
    if (!path.startsWith(webDir)) {
      res.writeHead(403).end();
      return;
    }
    try {
      const body = await fs.readFile(path);
      res.writeHead(200, { 'content-type': MIME[extname(path)] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end('Not found');
    }
  });
  return new Promise((ok, fail) => {
    server.on('error', fail);
    server.listen(port, '127.0.0.1', () => {
      const addr = server.address();
      ok(`http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : port}/#local`);
    });
  });
}

function openBrowser(url: string) {
  const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'cmd' : 'xdg-open';
  const args = process.platform === 'win32' ? ['/c', 'start', '""', url] : [url];
  try {
    spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
  } catch {
    /* the URL is printed anyway */
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const dirs = args.dirs.length ? args.dirs : defaultDirs();
  if (!args.json) console.log(banner(args.year ?? new Date().getFullYear()));
  if (!dirs.length) {
    console.error(`  No Claude Code transcripts found in ~/.claude/projects.\n  Point me at them with ${bold('--dir <path>')}.\n`);
    process.exit(1);
  }
  const { dataset, files } = await readLogs(dirs);
  const years = yearsIn(dataset);
  if (!years.length) {
    console.error(`  Read ${files} transcript files but found no prompts from you. Odd. Try --dir.\n`);
    process.exit(1);
  }
  const year = args.year ?? (years.includes(new Date().getFullYear()) ? new Date().getFullYear() : years[0]);
  const retro = analyze(dataset, { year, plan: args.plan });
  dataset.meta = { generator: 'claude-code-retro cli', createdAt: Date.now() };

  if (args.json) {
    process.stdout.write(JSON.stringify(retro, null, 2) + '\n');
    return;
  }

  console.log(recap(retro, { banner: false }));
  if (!args.planGiven) console.log(dim(`  (receipt assumes Max 5×; pass --plan pro|max20|api|free to change)\n`));

  if (args.save) {
    const file = resolve(args.save === true ? `claude-mixtape-${year}.json` : args.save);
    await fs.writeFile(file, JSON.stringify(dataset));
    console.log(`  Saved your counts to ${bold(file)}\n  ${dim('Drop it on the website together with your claude.ai export ZIP to get one combined recap.')}\n`);
  }

  if (!args.open) return;
  const webDir = join(dirname(fileURLToPath(import.meta.url)), 'web');
  if (!existsSync(join(webDir, 'index.html'))) {
    console.log(dim('  (The web viewer is not bundled in this build. Run `npm run build` first.)\n'));
    return;
  }
  const url = await serve(webDir, JSON.stringify(dataset), args.port);
  console.log(`  ${clay('▶')} Your story is playing at ${bold(url)}`);
  console.log(dim('    Served from this machine only. Ctrl+C to stop.\n'));
  openBrowser(url);
}

main().catch((e) => {
  console.error(`\n  ${clay('✗')} ${e instanceof Error ? e.message : e}\n`);
  process.exit(1);
});

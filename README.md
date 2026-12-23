# retro’26 · your year with Claude, rewound

A Spotify Wrapped-style recap of your year with Claude. Drop in your claude.ai export or your Claude Code logs and swipe through 18 story cards, then share a poster.

Everything runs in your browser (or your terminal). Nothing is uploaded.

![Story cards](docs/cards.jpg)

## What you get

- **The basics:** messages sent, words typed, hours spent, active days, longest streak, busiest day (and what you were doing that day).
- **Your clock:** night-owl score, peak hour, your latest-night prompt. Labels like *3AM Gremlin* or *9-to-5er*.
- **Top genres:** your top 5 topics, plus an **Eras Tour** of what made each month different ("March: The Robotics Rabbit Hole Era").
- **On repeat:** the chat you kept coming back to, your longest thread, your first and last chat of the year.
- **Top artists:** the Claude models you "listened to" most, by month.
- **Side B, Claude Code:** lines added and removed, languages, favorite tool, most-run shell command, the project you couldn't quit, longest session.
- **Trust issues:** interrupts, rejected edits, usage-limit hits, compactions, `rm -rf` and `git push --force` counts.
- **Robot uprising safety score:** how often you said please and thanks versus how often you swore.
- **Claude's catchphrases:** "You're absolutely right!", "Perfect!", "delve", em dashes. Counted.
- **The Disappearances:** every time you went quiet for 4+ days, with a guess at why: vacation (you asked for a packing list right before), seeing other models (you mentioned ChatGPT right before or right after), benched by the usage limit, sick days, holidays, or plain grass-touching.
- **The receipt:** what your year would have cost at API list prices, by model, and how many times your plan paid for itself.
- **The roast** and **your Claude personality:** a 4-letter type (N/S, B/T, R/D, P/C) out of 16, like *NBDP · The Nocturnal Architect*.
- **A poster** (1080×1920 PNG) for stories, and a dashboard to dig into everything.

Optional: paste your own Anthropic API key in the dashboard and Claude Haiku writes you a personal roast from your conversation titles. Only titles and a few counts are sent, straight from your browser.

## Run it

```bash
npm install
npm run dev
```

Open the printed URL and press **Try the demo**, or add your files.

### Find my files for me

In Chrome, Edge or Opera, press **Find my files for me** and pick one folder:

- your **Downloads** folder: it finds the newest claude.ai export ZIP (any ZIP with a `conversations.json` inside, checked without unzipping),
- your **.claude** folder: it finds your Claude Code transcripts,
- or your **home** folder for both.

It is read-only and runs in the tab. In other browsers, use **Choose files** or drag and drop.

### claude.ai chats

1. On claude.ai (web or desktop app), go to Settings → Privacy → Export data.
2. Open the emailed link and download the ZIP.
3. Drop the ZIP on the page, or use Find my files on your Downloads folder. No need to unzip.

The export has messages and timestamps but no token counts or model names, so chat spending is an estimate (about 4 characters per token, Sonnet-class prices).

### Claude Code

Either drop your `~/.claude/projects` folder on the page, or use the CLI:

```bash
npm run build
node dist/cli.js
```

Once published to npm this becomes `npx claude-retro`. It reads `~/.claude/projects` locally, prints a recap in the terminal, and opens the full story on `127.0.0.1`. Options:

```
--year <yyyy>    year to recap
--plan <id>      free | pro | max5 | max20 | api (for the receipt)
--dir <path>     transcript folder (repeatable)
--save [file]    save your counts to JSON, to merge with a claude.ai export on the website
--json           print the computed recap as JSON
--no-open        terminal recap only
```

Claude Code logs include real token counts, so the spend estimate is close to what the API would have charged.

## Privacy

- Files are parsed in a Web Worker in your tab. There is no backend.
- Full message text is never kept. The parsers keep timestamps, lengths, phrase counts, conversation titles and a short opening snippet for topic tagging.
- Topics are tagged with keyword rules on your device.
- No cookies, no analytics, no storage. Close the tab and it's gone.
- The optional AI roast is the only network call, it uses your key, and it sends titles only.
- This is enforced, not just promised: the hosted site ships a Content-Security-Policy (`vercel.json`) that only lets the page connect to itself and `api.anthropic.com`.

## Hosting

It's a static site. On Vercel, import the repo and deploy: `vercel.json` sets the build (`npm run build:web`), the output folder (`dist/web`) and the security headers. Any static host works if you copy those headers.

## How it works

```
src/core      parsers + analysis, no DOM or Node deps (shared by web and CLI)
  parse/      claude.ai export, Claude Code JSONL
  analyze/    streaks, heatmaps, topics, eras, gaps, spend, personality, roast
  demo.ts     a fake but plausible year, for the demo button and tests
src/web       React app: landing, story player, poster, dashboard
src/cli       the npx claude-retro command
tests/        vitest
```

Raw sources become one normalized dataset (messages, conversations, events, models), then `analyze(dataset, { year, plan })` returns everything the cards need. Claude Code usage is de-duplicated per API request, since one response is split across several log lines. Prices live in `src/core/pricing.ts`.

```bash
npm test          # unit tests
npm run typecheck
npm run build     # web app to dist/web, CLI to dist/cli.js
```

## Not affiliated

retro is an unofficial fan project, not affiliated with or endorsed by Anthropic. Claude is a trademark of Anthropic. Costs are estimates at list API prices.

MIT licensed.

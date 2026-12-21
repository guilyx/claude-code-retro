import type { Hits, PhraseKey } from './types';

/** Phrases counted in YOUR messages. */
const USER_PATTERNS: [PhraseKey, RegExp][] = [
  ['please', /\b(please|pls|plz)\b/gi],
  ['thanks', /\b(thanks|thank you|thank u|thx|cheers|merci|danke|gracias)\b/gi],
  ['sorry', /\b(sorry|my bad|apologies)\b/gi],
  ['quickQuestion', /\bquick (question|q)\b/gi],
  [
    'stillBroken',
    /\b(still (doesn['’]?t|does not|isn['’]?t|is not|not|broken|failing|fails|getting|the same|wrong)|same error|didn['’]?t work|doesn['’]?t work|not working)\b/gi,
  ],
  [
    'swears',
    /\b(fuck\w*|shit\w*|wtf|damn\w*|crap|bullshit|ffs|omfg|goddamn\w*|bloody hell|merde|putain|schei(ss|ß)e)\b/gi,
  ],
  ['lol', /\b(lol|lmao|lmfao|rofl|haha\w*|hehe\w*)\b/gi],
  [
    'areYouSure',
    /\b(are you sure|you['’]?re wrong|that['’]?s wrong|that['’]?s not (right|correct|true)|that is wrong|you are wrong)\b/gi,
  ],
  ['shorter', /\b(shorter|more concise|too long|tl;?dr|less wordy|cut it down)\b/gi],
  ['ultrathink', /\b(ultrathink|think (really )?(hard|harder|deeply))\b/gi],
];

/** Phrases counted in Claude's messages. */
const CLAUDE_PATTERNS: [PhraseKey, RegExp][] = [
  ['absolutelyRight', /\byou(?:['’]| a)re absolutely right\b/gi],
  ['emDash', /\u2014/g],
  ['perfect', /\bperfect!/gi],
  ['apology', /\b(i apologi[sz]e|i['’]?m sorry|my apologies)\b/gi],
  ['greatQuestion', /\bgreat question\b/gi],
  ['delve', /\bdelv(e|es|ing)\b/gi],
];

/** Other assistants you mentioned while talking to Claude. Claude noticed. */
export const RIVALS: [string, RegExp][] = [
  ['ChatGPT', /\b(chat ?gpt|gpt-?[345](\.\d)?o?(-\w+)?|openai)\b/i],
  ['Gemini', /\b(gemini|google bard)\b/i],
  ['Copilot', /\bcopilot\b/i],
  ['Cursor', /\b(cursor (ai|ide|editor|agent|composer|tab)|in cursor|cursor['’]?s agent)\b/i],
  ['Grok', /\bgrok\b/i],
  ['DeepSeek', /\bdeepseek\b/i],
  ['Perplexity', /\bperplexity\b/i],
  ['Mistral', /\b(mistral|le chat)\b/i],
  ['Llama', /\bllama ?\d/i],
];

function count(re: RegExp, text: string): number {
  re.lastIndex = 0;
  let n = 0;
  while (re.exec(text)) n++;
  return n;
}

export function countWords(text: string): number {
  let n = 0;
  let inWord = false;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    const space = c === 32 || c === 10 || c === 9 || c === 13;
    if (!space && !inWord) n++;
    inWord = !space;
  }
  return n;
}

export interface PhraseScan {
  hits?: Hits;
  rival?: string;
  quote?: string;
}

/** Scan one message for the phrases we count. Returns nothing if none matched. */
export function scanPhrases(text: string, role: 0 | 1): PhraseScan {
  if (!text) return {};
  const patterns = role === 0 ? USER_PATTERNS : CLAUDE_PATTERNS;
  let hits: Hits | undefined;
  for (const [key, re] of patterns) {
    const n = count(re, text);
    if (n) (hits ??= {})[key] = n;
  }
  if (role !== 0) return hits ? { hits } : {};

  for (const [name, re] of RIVALS) {
    const m = re.exec(text);
    if (m) {
      (hits ??= {}).rival = (hits.rival ?? 0) + 1;
      const start = Math.max(0, m.index - 40);
      let quote = text.slice(start, m.index + m[0].length + 60).replace(/\s+/g, ' ').trim();
      if (start > 0) quote = '…' + quote;
      if (m.index + m[0].length + 60 < text.length) quote += '…';
      return { hits, rival: name, quote };
    }
  }
  return hits ? { hits } : {};
}

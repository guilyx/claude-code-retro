import type { Persona } from './types';

/**
 * Your Claude Personality: four axes, sixteen types.
 *   N/S  Nocturnal vs Sunlit
 *   B/T  Builder vs Thinker
 *   R/D  Rapid-fire vs Deep-diver
 *   P/C  Polite vs Curt
 */

interface PersonaInput {
  nightShare: number; // prompts 10pm-5am
  techShare: number; // conversations about code/data/hardware
  medianPrompts: number; // prompts per conversation
  mannersRate: number; // (please + thanks) per prompt
}

const TYPES: Record<string, Omit<Persona, 'code' | 'axes'>> = {
  NBRP: {
    name: 'The Midnight Shipper',
    tagline: 'Ships at 1AM. Says please to the compiler.',
    description: 'Short, sharp bursts of building after dark, with impeccable manners. Your commits have timestamps your manager worries about.',
    catchphrase: 'one more tiny fix, please 🙏',
    spiritModel: 'Haiku',
  },
  NBRC: {
    name: 'The 3AM Hotfix',
    tagline: 'No greetings. No context. Just a stack trace and vibes.',
    description: 'You paste an error, you get a fix, you vanish into the night. Claude has never once heard you say hello.',
    catchphrase: 'fix',
    spiritModel: 'Haiku',
  },
  NBDP: {
    name: 'The Nocturnal Architect',
    tagline: 'Builds cathedrals after dark. Thanks the scaffolding.',
    description: 'Long, careful build sessions while the world sleeps. You plan, you iterate, you say thank you at every milestone.',
    catchphrase: 'ok this is beautiful, thank you. now let’s refactor it',
    spiritModel: 'Opus',
  },
  NBDC: {
    name: 'The Vampire Debugger',
    tagline: 'Long sessions. Short sentences. Zero sunlight.',
    description: 'You and Claude, a terminal, and a bug that will not die. Pleasantries are for daytime people.',
    catchphrase: 'still broken',
    spiritModel: 'Opus',
  },
  NTRP: {
    name: 'The Moonlit Muse',
    tagline: 'Quick, kind questions to the void at 2AM.',
    description: 'Your brain gets interesting after midnight, and you share every thought with Claude, politely, one at a time.',
    catchphrase: 'random question but…',
    spiritModel: 'Sonnet',
  },
  NTRC: {
    name: 'The Insomniac Oracle-Seeker',
    tagline: 'Big questions at bedtime. No small talk.',
    description: 'Lights off, phone on, existential queries fired straight at Claude. Answers are consumed. Sleep is not.',
    catchphrase: 'why do we dream',
    spiritModel: 'Sonnet',
  },
  NTDP: {
    name: 'The Night-Shift Philosopher',
    tagline: 'Long, gentle conversations while everyone sleeps.',
    description: 'You treat Claude like a pen pal with a library card. Threads go deep, manners stay intact, bedtime is a suggestion.',
    catchphrase: 'thank you, that’s such a lovely way to think about it',
    spiritModel: 'Opus',
  },
  NTDC: {
    name: 'The Sleepless Scholar',
    tagline: 'Deep dives. No pleasantries. Lights still on.',
    description: 'You go deep on topics at hours that alarm your smartwatch. Claude is a research assistant who never clocks out.',
    catchphrase: 'go deeper',
    spiritModel: 'Opus',
  },
  SBRP: {
    name: 'The Polite Sprinter',
    tagline: 'Fast tickets, kind words, done by lunch.',
    description: 'Daylight productivity with a smile. You move fast, you say please, you close the laptop at a reasonable hour. Suspicious.',
    catchphrase: 'quick one please!',
    spiritModel: 'Haiku',
  },
  SBRC: {
    name: 'The Ticket Crusher',
    tagline: 'In. Fix. Out.',
    description: 'Claude is a tool and you are a professional. Your prompts read like commit messages. Your backlog fears you.',
    catchphrase: 'make tests pass',
    spiritModel: 'Sonnet',
  },
  SBDP: {
    name: 'The Pair Programmer',
    tagline: 'Treats Claude like a coworker. The good kind.',
    description: 'Long daytime build sessions full of “nice” and “thanks”. If Claude had a LinkedIn, you would endorse it.',
    catchphrase: 'great, thanks! now let’s add tests',
    spiritModel: 'Sonnet',
  },
  SBDC: {
    name: 'The Senior Engineer',
    tagline: 'Long sessions. Terse prompts. Strong opinions.',
    description: 'You know exactly what you want and you will review every diff. Claude has learned to fear the word “no”.',
    catchphrase: 'no. simpler.',
    spiritModel: 'Opus',
  },
  STRP: {
    name: 'The Curious Cat',
    tagline: 'A hundred small questions, each with a thank-you.',
    description: 'You ask about everything, all day, and you are delightful about it. Claude is basically your very polite search bar.',
    catchphrase: 'ooh thank you! one more question',
    spiritModel: 'Haiku',
  },
  STRC: {
    name: 'The Speedrunner',
    tagline: 'Question. Answer. Next.',
    description: 'Efficiency is your love language. You treat every chat like a vending machine, and honestly it works.',
    catchphrase: 'tldr?',
    spiritModel: 'Haiku',
  },
  STDP: {
    name: 'The Thoughtful Correspondent',
    tagline: 'Long letters, good manners. Jane Austen with Wi-Fi.',
    description: 'Your threads are long, warm, and well-punctuated. You might be the only person who signs off with “warmly” in a chat.',
    catchphrase: 'this is so helpful, thank you!',
    spiritModel: 'Sonnet',
  },
  STDC: {
    name: 'The Editor-in-Chief',
    tagline: 'Deep threads. Firm notes.',
    description: '“Shorter.” “Again.” “No.” You iterate until it is right, and right is whatever you say it is.',
    catchphrase: 'shorter.',
    spiritModel: 'Opus',
  },
};

export function personaFor(input: PersonaInput): Persona {
  const axes = [
    { left: 'Sunlit', right: 'Nocturnal', on: input.nightShare >= 0.2, score: Math.min(1, input.nightShare / 0.4), letters: ['S', 'N'] },
    { left: 'Thinker', right: 'Builder', on: input.techShare >= 0.45, score: input.techShare, letters: ['T', 'B'] },
    { left: 'Rapid-fire', right: 'Deep-diver', on: input.medianPrompts >= 5, score: Math.min(1, input.medianPrompts / 10), letters: ['R', 'D'] },
    { left: 'Curt', right: 'Polite', on: input.mannersRate >= 0.06, score: Math.min(1, input.mannersRate / 0.12), letters: ['C', 'P'] },
  ];
  const order = [0, 1, 2, 3];
  const code = order.map((i) => axes[i].letters[axes[i].on ? 1 : 0]).join('');
  const key = code[0] + code[1] + code[2] + code[3];
  const t = TYPES[key];
  return {
    code: key,
    ...t,
    axes: axes.map((a) => ({
      left: a.left,
      right: a.right,
      letter: a.letters[a.on ? 1 : 0],
      label: a.on ? a.right : a.left,
      score: Math.round(a.score * 100) / 100,
    })),
  };
}

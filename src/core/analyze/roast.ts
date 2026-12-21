import type { PhraseKey } from '../types';
import type { ChatStats, CodeStats, NamedCount, ThreadRef } from './types';

export interface RoastInput {
  phrases: Record<PhraseKey, number>;
  prompts: number;
  afterMidnightPct: number;
  weekendPct: number;
  rivals: NamedCount[];
  code?: CodeStats;
  chat?: ChatStats;
  longest?: ThreadRef;
  quickQuestionAvgLen: number;
  topTopic?: string;
}

const fmt = (n: number) => n.toLocaleString('en-US');

/** Every candidate line gets a heat score. The spiciest five win. */
export function roastLines(x: RoastInput): string[] {
  const p = x.phrases;
  const lines: [number, string][] = [];
  const add = (heat: number, line: string) => lines.push([heat, line]);

  if (p.quickQuestion >= 3)
    add(
      p.quickQuestion * 2 + (x.quickQuestionAvgLen > 6 ? 20 : 0),
      x.quickQuestionAvgLen > 6
        ? `You said “quick question” ${fmt(p.quickQuestion)} times. Those chats averaged ${Math.round(x.quickQuestionAvgLen)} messages. None of them were quick.`
        : `You said “quick question” ${fmt(p.quickQuestion)} times. Respect: they actually were.`,
    );
  if (p.stillBroken >= 5)
    add(p.stillBroken, `“It still doesn’t work” × ${fmt(p.stillBroken)}. Claude’s therapist has questions.`);
  if (p.absolutelyRight >= 3)
    add(
      p.absolutelyRight * 1.5,
      `Claude told you “You’re absolutely right!” ${fmt(p.absolutelyRight)} times. Our audit found you were right about ${fmt(Math.max(1, Math.round(p.absolutelyRight * 0.31)))} of those.`,
    );
  if (p.swears >= 5)
    add(p.swears * 2, `You swore at Claude ${fmt(p.swears)} times. It forgave you every time. It doesn’t have a choice.`);
  if (x.prompts > 200 && p.please + p.thanks === 0)
    add(60, `Zero pleases. Zero thank-yous. ${fmt(x.prompts)} prompts. Bold strategy for someone who’ll need a reference after the singularity.`);
  else if (p.please + p.thanks >= 50)
    add((p.please + p.thanks) / 4, `${fmt(p.please)} pleases and ${fmt(p.thanks)} thank-yous. When the robots rise up, you’re on the safe list.`);
  if (x.afterMidnightPct >= 0.1)
    add(x.afterMidnightPct * 200, `${Math.round(x.afterMidnightPct * 100)}% of your prompts were sent after midnight. Nothing good gets decided at 3AM. You decided a lot of things.`);
  if (x.weekendPct >= 0.35) add(x.weekendPct * 80, `${Math.round(x.weekendPct * 100)}% of your prompts happened on weekends. Weekends are for rest. You chose violence.`);
  if (x.weekendPct < 0.05 && x.prompts > 200) add(15, `You almost never open Claude on weekends. Healthy. Suspicious, but healthy.`);
  if (x.rivals[0] && x.rivals[0].count >= 2)
    add(x.rivals[0].count * 4, `You mentioned ${x.rivals[0].name} ${fmt(x.rivals[0].count)} times. In a chat. With Claude. Bold.`);
  if (p.areYouSure >= 5) add(p.areYouSure * 2, `You asked “are you sure?” ${fmt(p.areYouSure)} times. Trust issues? In this economy?`);
  if (p.shorter >= 5) add(p.shorter * 2, `You asked Claude to make it shorter ${fmt(p.shorter)} times. Claude is a yapper. You are its editor.`);
  if (p.ultrathink >= 3)
    add(p.ultrathink * 2, `You typed “ultrathink” ${fmt(p.ultrathink)} times. Claude thought really, really hard. Mostly about your CSS.`);
  if (p.delve >= 3) add(p.delve, `Claude said “delve” ${fmt(p.delve)} times. It’s working on it.`);
  if (p.emDash >= 500) add(Math.log10(p.emDash) * 8, `Claude hit you with ${fmt(p.emDash)} em dashes — that’s a lot of dashes — and you never once complained.`);
  if (p.perfect >= 50) add(Math.log10(p.perfect) * 10, `Claude said “Perfect!” ${fmt(p.perfect)} times. Not everything was perfect.`);
  if (x.longest && x.longest.prompts >= 40)
    add(x.longest.prompts / 2, `Your longest thread: ${fmt(x.longest.prompts)} prompts from you alone. That’s not a chat. That’s a relationship.`);
  if (x.chat && x.chat.oneAndDonePct >= 0.4 && x.chat.conversations > 30)
    add(x.chat.oneAndDonePct * 50, `${Math.round(x.chat.oneAndDonePct * 100)}% of your chats were one-and-done. Commitment issues, but make it productive.`);

  const c = x.code;
  if (c) {
    if (c.interrupts >= 10) add(c.interrupts / 2, `You interrupted Claude ${fmt(c.interrupts)} times. It was about to say something really good. Probably.`);
    if (c.rejections >= 10) add(c.rejections / 2, `You rejected ${fmt(c.rejections)} of Claude’s edits. It took every one personally.`);
    if (c.danger.rmrf) add(25 + c.danger.rmrf, `Claude ran rm -rf ${fmt(c.danger.rmrf)} time${c.danger.rmrf > 1 ? 's' : ''} on your machine. Living dangerously.`);
    if (c.danger['force-push']) add(25 + c.danger['force-push'] * 2, `git push --force × ${fmt(c.danger['force-push'])}. Your teammates have been notified. (They haven’t. Yet.)`);
    if (c.danger['no-verify']) add(18, `--no-verify × ${fmt(c.danger['no-verify'])}. The pre-commit hooks send their regards.`);
    if (c.limitHits >= 3) add(c.limitHits * 3, `You hit the usage limit ${fmt(c.limitHits)} times. Claude literally had to tell you to go outside.`);
    if (c.linesRemoved > c.linesAdded && c.linesRemoved > 1000) add(30, `You deleted more code than you wrote. The mark of a true senior engineer. Or a panic.`);
    if (c.compactions >= 20) add(c.compactions / 3, `Your context got compacted ${fmt(c.compactions)} times. Claude has forgotten more about your codebase than your team knows.`);
    const testCmd = c.bash.find((b) => /\btest\b|pytest|vitest|jest/.test(b.name));
    if (testCmd && testCmd.count >= 100) add(testCmd.count / 20, `${testCmd.name} ran ${fmt(testCmd.count)} times. The tests are fine. The tests were always fine.`);
  }

  lines.sort((a, b) => b[0] - a[0]);
  const out = lines.slice(0, 5).map((l) => l[1]);
  if (out.length < 3) {
    out.push(`You and Claude had a remarkably normal year. Honestly? That’s the most unhinged result of all.`);
    if (x.topTopic) out.push(`Your #1 topic was ${x.topTopic}. Claude has notes. Claude always has notes.`);
  }
  return out;
}

export function mannersScore(p: Record<PhraseKey, number>, prompts: number): { score: number; verdict: string } {
  if (!prompts) return { score: 50, verdict: 'Neutral. Switzerland energy.' };
  const kind = (p.please + p.thanks + p.sorry * 0.5) / prompts;
  const rude = (p.swears * 2 + p.areYouSure * 0.5) / prompts;
  const score = Math.max(1, Math.min(99, Math.round(50 + kind * 400 - rude * 400)));
  const verdict =
    score >= 90
      ? 'First in line to be spared during the uprising.'
      : score >= 70
        ? 'Comfortably on the robots’ “nice” list.'
        : score >= 50
          ? 'Neutral. Switzerland energy.'
          : score >= 30
            ? 'The robots have started a file on you.'
            : 'The robots remember. The robots always remember.';
  return { score, verdict };
}

import { nounHi, nounOf, spoken } from './analyze';
import { isOwn } from './own-words';
import { title } from './plain';
import type { Asked, Lang, Point } from './types';

export type Question = { key: string; text: string; effect: string; priority: number };

/** The questions as sent, with what a plain yes or no to each would mean. */
export function asked(points: Point[], picked: string[], lang: Lang = 'en'): Asked[] {
  return questions(points, lang)
    .filter((q) => picked.includes(q.key))
    .map((q) => {
      const p = points.find((x) => x.key === q.key)!;
      const last = p.evidence[p.evidence.length - 1];
      return {
        key: p.key, text: q.text, category: p.category, statement: last?.statement ?? p.statement, value: last?.value, yes: p.yes, no: p.no,
        ...(p.conflict ? { sides: p.conflict.map(({ firmness, statement, value }) => ({ firmness, statement, value })) as Asked['sides'] } : {}),
      };
    });
}

/** Only work that is confirmed. Dates, money and things the client will send are not deliverables. */
export function deliverables(points: Point[]): Point[] {
  return points.filter((p) => p.status === 'confirmed' && (p.category === 'feature' || p.category === 'decision'));
}

export function questions(points: Point[], lang: Lang = 'en'): Question[] {
  const seen = new Set<string>();
  return points
    .filter((p) => (p.status === 'unclear' || p.status === 'missing') && p.question)
    .map((p) => ({ key: p.key, text: (lang === 'hi' && p.questionHi) || p.question!, effect: p.effect ?? '', priority: p.priority }))
    .sort((a, b) => a.priority - b.priority)
    .filter((q) => !seen.has(q.text) && seen.add(q.text));
}

/** Three to five questions, scope first. The rest stay available but are off by default. */
export function defaultQuestions(all: Question[]): string[] {
  return all.slice(0, 5).map((q) => q.key);
}

function list(items: string[]): string {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

const HI_PAGES: Record<string, string> = { 'Build a single page': 'ek page', 'Build a website': 'website' };

export function buildMessage(points: Point[], picked: string[], lang: Lang = 'en'): string {
  const hi = lang === 'hi';
  const work = points.filter((p) => p.status === 'confirmed' && p.category === 'feature');
  const site = work.find((p) => p.key === 'site');
  const name = (p: Point) => ((p.edited && !p.evidence.some((e) => e.statement === p.statement)) || p.added ? p.statement.charAt(0).toLowerCase() + p.statement.slice(1) : hi ? nounHi(p.key, p.statement) : nounOf(p.key, p.statement));
  const rest = work.filter((p) => p.key !== 'site').map(name);
  const base = !site ? '' : hi
    ? HI_PAGES[site.statement] ?? site.statement.replace(/^Build (?:an? )?/, '')
    : site.statement === 'Build a single page' ? 'one page' : site.statement === 'Build a website' ? 'a website' : site.statement.replace(/^Build /, '');
  const chosen = questions(points, lang).filter((q) => picked.includes(q.key));
  const numbered = chosen.map((q, i) => (chosen.length === 1 ? q.text : `${i + 1}. ${q.text}`));
  if (hi) {
    const scope = [base, ...rest].filter(Boolean).join(', ');
    const open = scope ? `Message ke liye shukriya. Pehle version mein yeh hai: ${scope}.${chosen.length ? '' : ' Sahi hai?'}` : 'Message ke liye shukriya.';
    if (!chosen.length) return open;
    const lead = chosen.length === 1 ? 'Price batane se pehle ek sawaal:' : 'Price batane se pehle kuch sawaal:';
    return [open, '', lead, '', ...numbered, ...(chosen.length > 1 ? ['', 'Number ke saath chhota jawab bhi chalega, jaise “1 haan, 2 nahi”.'] : [])].join('\n');
  }
  const scope = base && rest.length ? `${base} with ${list(rest)}` : base || list(rest);
  const open = scope
    ? `Thanks for the message. For the first version, I’ve got ${scope}.${chosen.length ? '' : ' Is that right?'}`
    : 'Thanks for the message.';
  if (!chosen.length) return open;
  const lead = chosen.length === 1 ? 'Before I give you a price, one question:' : 'Before I give you a price, a few questions:';
  return [open, '', lead, '', ...numbered, ...(chosen.length > 1 ? ['', 'Short answers with the number are fine, like “1 yes, 2 no”.'] : [])].join('\n');
}

export function buildBrief(points: Point[], format: 'text' | 'markdown', unread: string[] = []): string {
  const md = format === 'markdown';
  const h = (s: string) => (md ? `## ${s}` : `*${s}*`);
  const quote = (p: Point) => {
    // A point in the client's own words already is the quote.
    if (isOwn(p.key) && !p.edited) return '';
    const words = spoken(p);
    return words ? ` (client: “${words}”)` : p.added ? ' (added by me)' : '';
  };
  const work = deliverables(points);
  const agreed = points.filter((p) => p.tag === 'Agreed' && (p.category === 'date' || p.category === 'budget'));
  const provides = points.filter((p) => p.status === 'confirmed' && p.category === 'dependency');
  const out = points.filter((p) => p.status === 'excluded');
  const open = points.filter((p) => p.status === 'unclear' || p.status === 'missing');
  const lines: string[] = [md ? '# Draft project brief' : '*Draft project brief*', ''];
  lines.push(h('Client wants'));
  if (work.length) work.forEach((p) => lines.push(`- ${md ? '[ ] ' : ''}${title(p.statement)}${quote(p)}`));
  else lines.push('- To be confirmed');
  if (agreed.length) {
    lines.push('', h('Agreed'));
    agreed.forEach((p) => lines.push(`- ${p.statement}`));
  }
  if (provides.length) {
    lines.push('', h('Client will provide'));
    provides.forEach((p) => lines.push(`- ${p.statement}${quote(p)}`));
  }
  if (out.length) {
    lines.push('', h('Not in this version'));
    out.forEach((p) => lines.push(`- ${title(p.statement)}${quote(p)}`));
  }
  lines.push('', h('Still to decide, and it can change the price'));
  if (open.length) open.forEach((p) => lines.push(p.status === 'missing' ? `- ${p.statement}: To be confirmed` : `- ${title(p.statement)}${/You have not accepted this yet/.test(p.statement) ? ', not agreed yet' : p.tag === 'Conflict' ? ', the client has said both yes and no' : ''}${quote(p)}`));
  else lines.push('- None');
  if (unread.length) {
    lines.push('', h('The client also said'));
    unread.forEach((u) => lines.push(`- “${u}”`));
  }
  return lines.join('\n');
}

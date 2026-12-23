import { nounOf } from './analyze';
import type { Point } from './types';

export type Question = { key: string; text: string; effect: string; priority: number };

/** Only work that is confirmed. Dates, money and things the client will send are not deliverables. */
export function deliverables(points: Point[]): Point[] {
  return points.filter((p) => p.status === 'confirmed' && (p.category === 'feature' || p.category === 'decision'));
}

export function questions(points: Point[]): Question[] {
  const seen = new Set<string>();
  return points
    .filter((p) => (p.status === 'unclear' || p.status === 'missing') && p.question)
    .map((p) => ({ key: p.key, text: p.question!, effect: p.effect ?? '', priority: p.priority }))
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

export function buildMessage(points: Point[], picked: string[]): string {
  const work = points.filter((p) => p.status === 'confirmed' && p.category === 'feature');
  const site = work.find((p) => p.key === 'site');
  const rest = work.filter((p) => p.key !== 'site').map((p) => (p.edited || p.added ? p.statement.charAt(0).toLowerCase() + p.statement.slice(1) : nounOf(p.key, p.statement)));
  const base = !site ? '' : site.statement === 'Build a single page' ? 'one page' : site.statement === 'Build a website' ? 'a website' : site.statement.replace(/^Build /, '');
  const scope = base && rest.length ? `${base} with ${list(rest)}` : base || list(rest);
  const chosen = questions(points).filter((q) => picked.includes(q.key));
  const open = scope
    ? `Thanks for the message. For the first version, I’ve got ${scope}.${chosen.length ? '' : ' Is that right?'}`
    : 'Thanks for the message.';
  if (!chosen.length) return open;
  const lead = chosen.length === 1 ? 'Before I give you a price, one question:' : 'Before I give you a price, a few questions:';
  return [open, '', lead, '', ...chosen.map((q, i) => (chosen.length === 1 ? q.text : `${i + 1}. ${q.text}`))].join('\n');
}

export function buildBrief(points: Point[], format: 'text' | 'markdown'): string {
  const md = format === 'markdown';
  const h = (s: string) => (md ? `## ${s}` : `*${s}*`);
  const quote = (p: Point) => {
    const last = p.evidence[p.evidence.length - 1];
    return last ? ` (client: “${last.quote.text}”)` : p.added ? ' (added by me)' : '';
  };
  const work = deliverables(points);
  const agreed = points.filter((p) => p.tag === 'Agreed' && (p.category === 'date' || p.category === 'budget'));
  const provides = points.filter((p) => p.status === 'confirmed' && p.category === 'dependency');
  const out = points.filter((p) => p.status === 'excluded');
  const open = points.filter((p) => p.status === 'unclear' || p.status === 'missing');
  const lines: string[] = [md ? '# Draft project brief' : '*Draft project brief*', ''];
  lines.push(h('Scope supported by the request'));
  if (work.length) work.forEach((p) => lines.push(`- ${md ? '[ ] ' : ''}${p.statement}${quote(p)}`));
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
    lines.push('', h('Out of scope'));
    out.forEach((p) => lines.push(`- ${p.statement}${quote(p)}`));
  }
  lines.push('', h('Open decisions that could change the estimate'));
  if (open.length) open.forEach((p) => lines.push(p.status === 'missing' ? `- ${p.statement}: To be confirmed` : `- ${p.statement}${quote(p)}`));
  else lines.push('- None');
  return lines.join('\n');
}

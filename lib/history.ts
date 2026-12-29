import { spoken } from './analyze';
import type { Category, Lang, Point, Status, Tag } from './types';

/** A point as it stood at one moment. Kept whole, so an old version never changes when the rules do. */
export type Snap = { key: string; category: Category; statement: string; status: Status; tag: Tag; words?: string };

export type Change = { key: string; before?: Snap; after?: Snap; words?: string };

export type Kind = 'request' | 'reply' | 'choice' | 'edit' | 'estimate' | 'undo';

export type Entry = {
  id: string;
  /** When it happened in the app. Missing for work saved by the Round 2 version, which kept no dates. */
  at?: string;
  kind: Kind;
  label: string;
  /** Changes in this step. Points that were only waiting for an answer are left out. */
  changes: Change[];
  points: Snap[];
};

/** The client's whole phrase, such as "Blog bhi chahiye". A bare "yes" is shown with its question. */
const said = (p: Point) => {
  const last = p.evidence[p.evidence.length - 1];
  return last.answers ? spoken(p) : last.clause;
};

export const snap = (points: Point[]): Snap[] =>
  points.map((p) => ({ key: p.key, category: p.category, statement: p.statement, status: p.status, tag: p.tag, ...(p.evidence.length ? { words: said(p) } : {}) }));

const same = (a: Snap, b: Snap) => a.statement === b.statement && a.status === b.status && a.tag === b.tag;

/** What is different between two versions, in the order the points are listed. */
export function compare(before: Snap[], after: Snap[]): Change[] {
  const old = new Map(before.map((p) => [p.key, p]));
  const out: Change[] = [];
  for (const p of after) {
    const was = old.get(p.key);
    old.delete(p.key);
    if (!was || !same(was, p)) out.push({ key: p.key, before: was, after: p, words: p.words });
  }
  for (const was of old.values()) out.push({ key: was.key, before: was });
  return out;
}

const waiting = (p?: Snap) => !p || p.status === 'missing' || p.tag === 'Not mentioned';
/** Leaves out checklist questions that appear or go away as a side effect. */
export const meaningful = (changes: Change[]) => changes.filter((c) => !(waiting(c.before) && waiting(c.after)));

export type SinceEstimate = 'new' | 'changed' | 'same';

export function sinceEstimate(point: Point, estimate: Snap[]): SinceEstimate | undefined {
  if (point.status === 'missing') return undefined;
  const was = estimate.find((p) => p.key === point.key);
  if (waiting(was)) return 'new';
  return same(was!, snap([point])[0]) ? (point.status === 'confirmed' ? 'same' : undefined) : 'changed';
}

/** How a topic stands, in a word or two. */
export function standing(p?: Snap): string {
  if (!p) return 'Not in the brief';
  if (p.tag === 'Conflict') return 'Two different answers';
  if (p.tag === 'Agreed') return 'Agreed';
  if (p.tag === 'Client says fixed') return 'Client says fixed';
  if (p.tag === 'Client to provide' && p.status === 'confirmed') return 'Client will do this';
  if (p.tag === 'Client asks') return 'Asked for, not agreed yet';
  return { confirmed: 'Client wants this', unclear: 'Not sure yet', missing: 'Still to ask', excluded: 'Not in this version' }[p.status];
}

export type Trail = { key: string; statement: string; steps: { at?: string; label: string; now: string; words?: string }[] };

/** Topics that moved more than once between two versions. The end result alone would hide this. */
export function trails(entries: Entry[], from: number, to: number): Trail[] {
  const map = new Map<string, Trail>();
  for (const e of entries.slice(from + 1, to + 1)) {
    for (const c of e.changes) {
      const trail = map.get(c.key) ?? { key: c.key, statement: (c.after ?? c.before)!.statement, steps: [] };
      if (!trail.steps.length) {
        const first = entries[from].points.find((p) => p.key === c.key);
        if (first && !waiting(first)) trail.steps.push({ at: entries[from].at, label: entries[from].label, now: standing(first), words: first.words });
      }
      trail.steps.push({ at: e.at, label: e.label, now: standing(c.after), words: e.kind === 'request' || e.kind === 'reply' ? c.words : undefined });
      if (c.after) trail.statement = c.after.statement;
      map.set(c.key, trail);
    }
  }
  return [...map.values()].filter((t) => t.steps.length > 2);
}

export const day = (at?: string) => (at ? new Date(at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
export const moment = (at?: string) => (at ? new Date(at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'Date not recorded');

const isWork = (p?: Snap) => !!p && (p.category === 'feature' || p.category === 'decision');

/** A short, editable note that tells the client what moved since the estimate. Never names a price. */
export function changeNote(from: Snap[], to: Snap[], at: string | undefined, lang: Lang = 'en'): string {
  const hi = lang === 'hi';
  const quote = (p?: Snap) => (p?.words && p.tag !== 'Added by you' ? (hi ? ` (aapne kaha: “${p.words}”)` : ` (you said: “${p.words}”)`) : '');
  const added: string[] = [];
  const removed: string[] = [];
  const changed: string[] = [];
  const undecided: string[] = [];
  for (const { before, after } of meaningful(compare(from, to))) {
    const was = before?.status === 'confirmed';
    const now = after?.status === 'confirmed';
    if (isWork(after ?? before)) {
      if (now && !was) added.push(`${after!.statement}${quote(after)}`);
      else if (was && (!after || after.status === 'excluded')) removed.push(`${before!.statement}${quote(after)}`);
      else if (was && now && before!.statement !== after!.statement) changed.push(`${before!.statement} → ${after!.statement}${quote(after)}`);
      else if (after?.status === 'unclear' && (was || !before || before.status !== 'unclear' || after.tag === 'Conflict')) undecided.push(`${after.statement}${quote(after)}`);
    } else if (after && (after.category === 'date' || after.category === 'budget')) {
      const plain = after.statement.replace(/ You have not accepted this yet\.$/, '').replace(/^Client (wants|says|mentioned|would like)/, (_, v) => `You ${v === 'says' ? 'said' : v === 'wants' ? 'want' : v}`).replace(/\.$/, '');
      (after.tag === 'Agreed' ? changed : undecided).push(after.tag === 'Conflict' ? after.statement : `${plain}${after.tag === 'Agreed' ? '' : quote(after)}`);
    }
  }
  const when = day(at);
  const lines = [hi ? `${when ? `${when} ke estimate` : 'Estimate'} ke baad yeh changes hue hain:` : `Since the estimate${when ? ` on ${when}` : ''}, these things have changed:`];
  const block = (title: string, items: string[]) => { if (items.length) lines.push('', `*${title}*`, ...items.map((i) => `- ${i}`)); };
  block(hi ? 'Naya joda' : 'Added', added);
  block(hi ? 'Hataya' : 'Removed', removed);
  block(hi ? 'Badla' : 'Changed', changed);
  block(hi ? 'Abhi tay karna hai' : 'Still to decide', undecided);
  if (lines.length === 1) return hi ? 'Estimate ke baad kuch nahi badla.' : 'Nothing has changed since the estimate.';
  lines.push('', hi ? 'Isse price aur date par asar pad sakta hai. Kya main naya estimate bhejun?' : 'This may affect the price and the date. Shall I send you an updated estimate?');
  return lines.join('\n');
}

import { z } from 'zod';
import { analyze, type Analysis } from './analyze';
import { compare, meaningful, snap, type Entry, type Kind } from './history';
import type { AddedPoint, Asked, Claim, Lang, Message, Override } from './types';

export type Session = {
  version: 2;
  messages: Message[];
  overrides: Record<string, Override>;
  added: AddedPoint[];
  ai: Claim[];
  useAi: boolean;
  history: Entry[];
  /** The history entry that was sent to the client as the estimate. */
  estimate?: string;
  /** The questions as they were last copied. */
  asked?: Asked[];
  /** Questions ticked or unticked by the user. */
  picks: Record<string, boolean>;
  /** Unsorted sentences the user said don't matter. */
  dismissed: string[];
  lang: Lang;
};

export const EMPTY: Session = { version: 2, messages: [], overrides: {}, added: [], ai: [], useAi: false, history: [], picks: {}, dismissed: [], lang: 'en' };
export const STORE = 'briefready-session-v2';
export const OLD_STORE = 'briefready-session-v1';
const MAX_ENTRIES = 150;

const status = z.enum(['confirmed', 'unclear', 'missing', 'excluded']);
const category = z.enum(['feature', 'decision', 'style', 'date', 'budget', 'dependency']);
const firmness = z.enum(['requested', 'conditional', 'question', 'excluded']);
const outcome = z.enum(['in', 'out', 'fixed', 'flexible', 'earlier', 'later', 'has', 'none']);
const side = z.object({ firmness, statement: z.string(), value: z.string().optional() });
const askedShape = z.object({
  key: z.string(), text: z.string(), category, statement: z.string(), value: z.string().optional(),
  yes: outcome.optional(), no: outcome.optional(), sides: z.tuple([side, side]).optional(),
});
const position = z.number().int().nonnegative();
const message = z.object({
  id: z.string(), text: z.string(), at: z.string().optional(),
  answers: z.array(askedShape.extend({ start: position, end: position })).optional(),
  cuts: z.array(position).optional(), skip: z.array(z.string()).optional(),
});
const override = z.object({
  status: status.optional(), statement: z.string().optional(), agreed: z.boolean().optional(), removed: z.boolean().optional(),
  chosen: z.string().optional(), seen: z.number(),
});
const snapShape = z.object({ key: z.string(), category, statement: z.string(), status, tag: z.string(), words: z.string().optional() });
const entry = z.object({
  id: z.string(), at: z.string().optional(), kind: z.enum(['request', 'reply', 'choice', 'edit', 'estimate', 'undo']), label: z.string(),
  changes: z.array(z.object({ key: z.string(), before: snapShape.optional(), after: snapShape.optional(), words: z.string().optional() })),
  points: z.array(snapShape),
});
const saved = z.object({
  messages: z.array(message).min(1),
  overrides: z.record(z.string(), override).catch({}),
  added: z.array(z.object({ key: z.string(), statement: z.string(), status })).catch([]),
  ai: z.array(z.object({
    category, key: z.string(), statement: z.string(), sentenceId: z.string(), excerpt: z.string(), at: z.number().optional(), value: z.string().optional(), source: z.enum(['rules', 'ai']),
  })).catch([]),
  useAi: z.boolean().catch(false),
  history: z.array(entry).catch([]),
  estimate: z.string().optional().catch(undefined),
  asked: z.array(askedShape).optional().catch(undefined),
  picks: z.record(z.string(), z.boolean()).catch({}),
  dismissed: z.array(z.string()).catch([]),
  lang: z.enum(['en', 'hi']).catch('en'),
});

export const run = (s: Session): Analysis => analyze(s.messages, s.ai, s.overrides, s.added);

/** Reads saved work. Damaged parts are dropped, and a Round 2 brief is carried over. Returns null if nothing is usable. */
export function restore(raw: string | null): Session | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  const parsed = saved.safeParse(data);
  if (!parsed.success) return null;
  const session = { ...EMPTY, ...parsed.data, version: 2 } as Session;
  if (session.estimate && !session.history.some((e) => e.id === session.estimate)) session.estimate = undefined;
  if (!session.history.length) session.history = rebuild(session);
  return session;
}

/** Round 2 kept no history, so the steps are worked out again from the messages, without dates. */
function rebuild(session: Session): Entry[] {
  const history: Entry[] = [];
  session.messages.forEach((m, i) => {
    const points = snap(analyze(session.messages.slice(0, i + 1), session.ai).points);
    history.push({ id: `h${i + 1}`, at: m.at, kind: i ? 'reply' : 'request', label: i ? `Client’s reply ${i}` : 'Client’s request', changes: meaningful(compare(history[i - 1]?.points ?? [], points)), points });
  });
  const now = snap(run(session).points);
  const changes = meaningful(compare(history[history.length - 1].points, now));
  if (changes.length) history.push({ id: `h${history.length + 1}`, kind: 'edit', label: 'Your earlier edits', changes, points: now });
  return history;
}

/** Applies a step and writes it down. Steps that change nothing leave no entry, apart from messages and estimates. */
export function record(before: Session, after: Session, kind: Kind, label: string, at = new Date().toISOString()): Session {
  const last = before.history[before.history.length - 1];
  const points = snap(run(after).points);
  const changes = meaningful(compare(last?.points ?? [], points));
  if (!changes.length && (kind === 'choice' || kind === 'edit')) return after;
  const id = `h${Number(last?.id.slice(1) ?? 0) + 1}`;
  const history = [...before.history, { id, at, kind, label, changes, points }];
  // The first entry, the estimate and the newest ones are kept when a very long history is trimmed.
  const trimmed = history.length > MAX_ENTRIES ? history.filter((e, i) => i === 0 || e.id === after.estimate || i > history.length - MAX_ENTRIES + 2) : history;
  return { ...after, history: trimmed, ...(kind === 'estimate' ? { estimate: id } : {}) };
}

/** Undo puts the brief back but keeps the record that it happened. */
export function undo(current: Session, previous: Session, at = new Date().toISOString()): Session {
  const last = current.history[current.history.length - 1];
  return record({ ...previous, history: current.history }, { ...previous, history: current.history }, 'undo', `Undid: ${last?.label ?? 'last change'}`, at);
}

export type Row = {
  key: string;
  before?: Entry['points'][number];
  after?: Entry['points'][number];
  words?: string;
  /** The question these words answered. */
  question?: string;
  /** The user edited this point, so the reply doesn't touch it unless they say so. */
  yours?: boolean;
  /** `was` and `now` say in plain words what each side means: a bare "yes" explains nothing. */
  conflict?: { earlier: string; later: string; earlierId: string; laterId: string; was: string; now: string };
};

export type Preview = { rows: Row[]; follow: Row[]; open: Analysis['open']; unread: Analysis['unread']; after: Analysis };

/** Runs a reply without saving anything and lists what it would change. */
export function preview(session: Session, reply: Message): Preview {
  const before = run(session);
  const next = { ...session, messages: [...session.messages, reply] };
  const after = run(next);
  const free = analyze(next.messages, next.ai, Object.fromEntries(Object.entries(next.overrides).filter(([, o]) => o.chosen && !o.status && !o.statement && !o.agreed && !o.removed)), next.added);
  const rows: Row[] = [];
  const follow: Row[] = [];
  const old = snap(before.points);
  for (const c of meaningful(compare(old, snap(after.points)))) {
    const point = after.points.find((p) => p.key === c.key);
    const mine = point?.evidence.filter((e) => e.quote.messageId === reply.id) ?? [];
    if (!mine.length) {
      follow.push({ key: c.key, before: c.before, after: c.after });
      continue;
    }
    if (point!.newEvidence) continue;
    const [a, b] = point!.conflict ?? [];
    const means = (e: NonNullable<typeof a>) => (e.firmness === 'excluded' ? 'leave it out of this version' : point!.category === 'feature' && !e.value ? 'include it' : e.statement);
    rows.push({
      key: c.key, before: c.before, after: c.after, words: mine[mine.length - 1].clause, question: mine[mine.length - 1].answers,
      ...(a && b ? { conflict: { was: means(a), now: means(b), earlier: a.clause, later: b.clause, earlierId: `${a.quote.messageId}:${a.quote.start}-${a.quote.end}`, laterId: `${b.quote.messageId}:${b.quote.start}-${b.quote.end}` } } : {}),
    });
  }
  // Points the user edited: show what the client now says, and leave the edit alone.
  for (const p of after.points) {
    const mine = p.evidence.filter((e) => e.quote.messageId === reply.id);
    const theirs = snap(free.points).find((x) => x.key === p.key);
    if (!p.newEvidence || !mine.length || !theirs) continue;
    rows.push({ key: p.key, before: old.find((x) => x.key === p.key), after: theirs, words: mine[mine.length - 1].clause, question: mine[mine.length - 1].answers, yours: true });
  }
  return { rows, follow, open: after.open.filter((o) => o.messageId === reply.id), unread: after.unread.filter((u) => u.messageId === reply.id), after };
}

/** What the user decided about one row of the preview. */
export type Decision = 'accept' | 'reject' | 'earlier' | 'later' | 'open';

/** Saves the reply together with every decision the user made about it. */
export function apply(session: Session, reply: Message, rows: Row[], decisions: Record<string, Decision>, at = new Date().toISOString()): Session {
  const skip: string[] = [];
  const overrides = { ...session.overrides };
  const messages = [...session.messages, { ...reply, at }];
  const { points } = analyze(messages, session.ai, session.overrides, session.added);
  for (const row of rows) {
    const decision = decisions[row.key] ?? (row.conflict ? 'open' : row.yours ? 'reject' : 'accept');
    const seen = points.find((p) => p.key === row.key)?.evidence.length ?? 0;
    if (row.yours) {
      // Keeping the edit is not a rejection of the client's words. They stay on record.
      if (decision === 'accept') delete overrides[row.key];
      else overrides[row.key] = { ...overrides[row.key], seen };
    } else if (decision === 'reject') skip.push(row.key);
    else if (row.conflict && (decision === 'earlier' || decision === 'later')) {
      overrides[row.key] = { ...overrides[row.key], chosen: decision === 'earlier' ? row.conflict.earlierId : row.conflict.laterId, seen };
    }
  }
  messages[messages.length - 1] = { ...reply, at, ...(skip.length ? { skip } : {}) };
  return record(session, { ...session, messages, overrides, asked: undefined }, 'reply', `Client’s reply ${messages.length - 1}`, at);
}

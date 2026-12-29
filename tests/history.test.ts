import { describe, expect, it } from 'vitest';
import { cutsFor, matchAnswers } from '../lib/answers';
import { asked, defaultQuestions, questions } from '../lib/brief';
import { changeNote, compare, sinceEstimate, snap, trails } from '../lib/history';
import { apply, EMPTY, preview, record, restore, run, undo, type Decision, type Session } from '../lib/session';
import type { Message } from '../lib/types';

const CAFE = 'We need a one-page site with our menu and a WhatsApp button. Make it modern. Maybe online ordering later. Can we go live by Friday?';
const T = (n: number) => `2026-12-28T10:0${n}:00.000Z`;

const start = (text: string): Session => record(EMPTY, { ...EMPTY, messages: [{ id: 'm1', text, at: T(0) }] }, 'request', 'Client’s request', T(0));
function message(s: Session, text: string): Message {
  const { points } = run(s);
  const { answers } = matchAnswers(text, s.asked ?? asked(points, defaultQuestions(questions(points))));
  return { id: `m${s.messages.length + 1}`, text, answers, cuts: cutsFor(text, answers) };
}
function reply(s: Session, text: string, decisions: Record<string, Decision> = {}, at = T(1)): Session {
  const m = message(s, text);
  return apply(s, m, preview(s, m).rows, decisions, at);
}
const at = (s: Session, key: string) => run(s).points.find((p) => p.key === key);

describe('preview', () => {
  it('lists every change with the words that caused it, and changes nothing', () => {
    const s = start(CAFE);
    const copy = JSON.stringify(s);
    const p = preview(s, message(s, '1 yes, 2 no, 3 PDF, 4 I will send them Thursday, 5 zomato.com'));
    expect(p.rows.map((r) => r.key).sort()).toEqual(['client-sends', 'deadline', 'design', 'menu-format', 'ordering']);
    expect(p.rows.find((r) => r.key === 'ordering')).toMatchObject({ words: 'yes', question: 'Can I leave online ordering for a later phase?', before: { status: 'unclear' }, after: { status: 'excluded' } });
    expect(JSON.stringify(s)).toBe(copy);
  });
  it('applies exactly what was previewed', () => {
    const s = start(CAFE);
    const m = message(s, '1 yes, 3 PDF. Also add a gallery.');
    const p = preview(s, m);
    expect(snap(run(apply(s, m, p.rows, {}, T(1))).points)).toEqual(snap(p.after.points));
  });
  it('leaves out only the change the user rejected, for good', () => {
    let s = reply(start(CAFE), '1 yes, 3 PDF', { ordering: 'reject' });
    expect(at(s, 'ordering')?.status).toBe('unclear');
    expect(at(s, 'menu-format')?.status).toBe('confirmed');
    s = reply(s, 'Please add a gallery.', {}, T(2));
    expect(at(s, 'ordering')?.status).toBe('unclear');
  });
  it('never overwrites a manual edit unless the user asks', () => {
    const s = start(CAFE);
    const edited = record(s, { ...s, overrides: { ordering: { status: 'confirmed', statement: 'Order form that opens WhatsApp', seen: 1 } } }, 'edit', 'Edit', T(1));
    const row = preview(edited, message(edited, 'Skip ordering for now.')).rows.find((r) => r.key === 'ordering');
    expect(row).toMatchObject({ yours: true, after: { status: 'excluded' } });
    expect(at(reply(edited, 'Skip ordering for now.'), 'ordering')).toMatchObject({ statement: 'Order form that opens WhatsApp', status: 'confirmed' });
    expect(at(reply(edited, 'Skip ordering for now.', { ordering: 'accept' }), 'ordering')?.status).toBe('excluded');
  });
  it('shows what follows from a change under it', () => {
    const s = start('We need a one-page site. Maybe online ordering later. Friday is fine.');
    const p = preview(s, message(s, 'Yes add online ordering.'));
    expect(p.after.points.find((x) => x.key === 'payment')?.status).toBe('missing');
  });
});

describe('a client who changes their mind twice', () => {
  let s = start('We need a one-page site with a gallery. Add online ordering.');
  s = record(s, s, 'estimate', 'Estimate sent', T(1));
  s = reply(s, 'Skip online ordering for now. Also add a blog.', { ordering: 'later' }, T(2));
  s = reply(s, 'Actually, customers need to place orders on the site from day one. No gallery.', { ordering: 'later', gallery: 'later' }, T(3));

  it('keeps every step with the client’s own words', () => {
    expect(s.history.map((h) => h.kind)).toEqual(['request', 'estimate', 'reply', 'reply']);
    const steps = s.history.flatMap((h) => h.changes.filter((c) => c.key === 'ordering').map((c) => [c.after?.status, c.words]));
    expect(steps).toEqual([['confirmed', 'Add online ordering'], ['excluded', 'Skip online ordering for now'], ['confirmed', 'customers need to place orders on the site from day one']]);
  });
  it('shows the round trip even though ordering ends where it began', () => {
    const [trail] = trails(s.history, 0, 3);
    expect(trail.steps.map((x) => x.now)).toEqual(['Client wants this', 'Not in this version', 'Client wants this']);
    expect(trail.steps.map((x) => x.words)).toEqual(['Add online ordering', 'Skip online ordering for now', 'customers need to place orders on the site from day one']);
  });
  it('writes a change note with what was added and removed since the estimate', () => {
    const estimate = s.history.find((h) => h.id === s.estimate)!;
    const note = changeNote(estimate.points, snap(run(s).points), estimate.at);
    expect(note).toMatch(/Since the estimate on 28 December 2026/);
    expect(note).toMatch(/\*Added\*\n- Add a blog \(you said: “Also add a blog”\)/);
    expect(note).toMatch(/\*Removed\*\n- Add a photo gallery \(you said: “No gallery”\)/);
    expect(note).not.toMatch(/₹|\d+k/);
    expect(changeNote(estimate.points, snap(run(s).points), estimate.at, 'hi')).toMatch(/Naya joda/);
  });
  it('labels points against the estimate', () => {
    const estimate = s.history.find((h) => h.id === s.estimate)!.points;
    expect(sinceEstimate(at(s, 'blog')!, estimate)).toBe('new');
    expect(sinceEstimate(at(s, 'gallery')!, estimate)).toBe('changed');
    expect(sinceEstimate(at(s, 'site')!, estimate)).toBe('same');
  });
  it('compares any two versions', () => {
    expect(compare(s.history[0].points, s.history[2].points).filter((c) => c.after?.status !== 'missing').map((c) => c.key)).toContain('blog');
    expect(compare(s.history[1].points, s.history[1].points)).toEqual([]);
  });
  it('keeps the record when the user undoes a step', () => {
    const before = start(CAFE);
    const after = reply(before, '1 yes');
    const back = undo(after, before, T(4));
    expect(at(back, 'ordering')?.status).toBe('unclear');
    expect(back.history.map((h) => h.kind)).toEqual(['request', 'reply', 'undo']);
  });
});

describe('saved work', () => {
  it('opens a brief saved by the Round 2 version', () => {
    const old = { messages: [{ id: 'm1', text: CAFE }, { id: 'm2', text: 'Skip ordering for now.' }], overrides: { menu: { statement: 'Show the lunch menu', seen: 1 } }, added: [], ai: [], useAi: false };
    const s = restore(JSON.stringify(old))!;
    expect(s.history.map((h) => [h.kind, h.at])).toEqual([['request', undefined], ['reply', undefined], ['edit', undefined]]);
    expect(at(s, 'menu')?.statement).toBe('Show the lunch menu');
  });
  it.each([null, '', '{', '[]', '{"messages":[]}', '{"messages":[{"id":1}]}', '{"messages":"x"}'])('starts fresh from %s', (raw) => expect(restore(raw)).toBeNull());
  it('drops only the damaged parts', () => {
    const s = restore(JSON.stringify({ messages: [{ id: 'm1', text: CAFE }], overrides: { menu: 5 }, history: 'x', estimate: 'h9', lang: 'fr' }))!;
    expect(s).toMatchObject({ overrides: {}, lang: 'en', estimate: undefined });
    expect(s.history).toHaveLength(1);
  });
  it('survives saving and loading', () => {
    const s = reply(start(CAFE), '1 yes, 3 PDF');
    expect(restore(JSON.stringify(s))).toEqual(JSON.parse(JSON.stringify({ ...s })));
  });
});

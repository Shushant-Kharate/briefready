import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { analyze } from '../lib/analyze';
import { MIXED } from '../lib/results';

/** The scores on the results page must match the judges' marks, and the marks must cover every message. */
const read = (file: string) => JSON.parse(readFileSync(`tests/fair/${file}.json`, 'utf8').replace(/^\uFEFF/, ''));
type Key = { id: number; text: string; wants: string[]; refused: string[]; maybe: string[] };
type Marks = { id: number; wants: string[]; confirmed: string[]; refused: string[]; maybe: string[]; budget: string; date: string };

describe.each([['set-1', 'set-1-first', 0], ['set-1', 'set-1-after', 1], ['set-2', 'set-2-first', 2], ['set-3', 'set-3-first', 3]])('%s, %s', (set, run, row) => {
  const key: Key[] = read(set);
  const output: { quotes: [number, number]; rows: { id: number; text: string; confirmed: unknown[] }[] } = read(`${run}-output`);
  const marks: Marks[] = read(`${run}-judgement`).messages;

  it('marks every item of every message', () => {
    expect(key).toHaveLength(40);
    key.forEach((k, i) => {
      expect([output.rows[i].id, marks[i].id]).toEqual([k.id, k.id]);
      expect(output.rows[i].text).toBe(k.text);
      for (const field of ['wants', 'refused', 'maybe'] as const) expect(marks[i][field]).toHaveLength(k[field].length);
      expect(marks[i].confirmed).toHaveLength(output.rows[i].confirmed.length);
    });
  });

  it('is published as it was marked', () => {
    const all = (field: 'wants' | 'confirmed' | 'refused' | 'maybe') => marks.flatMap((m) => m[field]);
    const count = (list: string[], ok: (x: string) => boolean) => [list.filter(ok).length, list.length];
    const facts = marks.flatMap((m) => [m.budget, m.date]).filter((x) => x !== 'none' && x !== 'invented');
    expect(MIXED[row].score).toEqual({
      supported: count(all('confirmed'), (x) => x === 'right'),
      found: count(all('wants'), (x) => x === 'found'),
      keptOut: count([...all('refused'), ...all('maybe')], (x) => x !== 'wrong'),
    });
    expect(MIXED[row].facts).toEqual(count(facts, (x) => x === 'found'));
    expect(MIXED[row].quotes).toEqual(output.quotes);
  });
});

/**
 * Set 3 is the score for the app as it is, so its output must still be the one that was marked.
 * One later fix dropped "actually wait" from the out-of-scope list of one message. No published score counts that entry.
 */
const DROPPED = 'Include “actually wait”';
it('the app still gives the marked output on set 3', () => {
  const marked: { rows: { text: string; confirmed: { point: string }[]; outOfScope: { point: string }[]; unclear: { point: string }[] }[] } = read('set-3-first-output');
  for (const row of marked.rows) {
    const { points } = analyze([{ id: 'm1', text: row.text }]);
    const now = (status: string) => points.filter((p) => p.status === status).map((p) => p.statement);
    expect([now('confirmed'), now('excluded'), now('unclear')]).toEqual([row.confirmed, row.outOfScope, row.unclear].map((list) => list.map((p) => p.point).filter((p) => p !== DROPPED)));
  }
});

it('no message appears in two sets', () => {
  const texts = ['set-1', 'set-2', 'set-3'].flatMap((s) => (read(s) as Key[]).map((k) => k.text));
  expect(new Set(texts).size).toBe(120);
});

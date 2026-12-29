import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { analyze } from '../lib/analyze';

/**
 * Writes what the app does with each message in IN to OUT, in plain words, so someone else can judge it.
 * It never reads the expected answers. Run: IN=messages.json OUT=output.json npx vitest run tests/fair-run.test.ts
 */
const { IN, OUT } = process.env;

it.runIf(IN && OUT)('records the app output for every message', () => {
  if (existsSync(OUT!)) throw new Error(`${OUT} already exists. A first run is only recorded once.`);
  const set = JSON.parse(readFileSync(IN!, 'utf8')) as { id: number; text: string }[];
  let quotes = 0;
  let exact = 0;
  const rows = set.map(({ id, text }) => {
    const { points, unread } = analyze([{ id: 'm1', text }]);
    for (const p of points) for (const e of p.evidence) {
      quotes += 1;
      if (text.slice(e.quote.start, e.quote.end) === e.quote.text) exact += 1;
    }
    const show = (status: string) => points.filter((p) => p.status === status).map((p) => ({
      kind: p.category, point: p.statement, label: p.tag, clientWords: p.evidence.map((e) => e.clause),
    }));
    return { id, text, confirmed: show('confirmed'), outOfScope: show('excluded'), unclear: show('unclear'), notSorted: unread.map((u) => u.text) };
  });
  writeFileSync(OUT!, JSON.stringify({ quotes: [exact, quotes], rows }, null, 1), 'utf8');
  expect(rows.length).toBe(set.length);
});

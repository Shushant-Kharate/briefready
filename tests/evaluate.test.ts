import { expect, it } from 'vitest';
import { analyze } from '../lib/analyze';
import { HELD_OUT } from './held-out';
import { MIXED_TUNING, type Mixed } from './mixed-tuning';
import { REQUESTS, type Labelled } from './requests';

function score(name: string, set: Labelled[]) {
  const n = { listed: 0, supported: 0, asked: 0, found: 0, traps: 0, keptOut: 0, quotes: 0, exact: 0 };
  const lines: string[] = [];
  set.forEach((r, i) => {
    const { points } = analyze([{ id: 'm1', text: r.text }]);
    const scope = points.filter((p) => p.status === 'confirmed' && p.category === 'feature').map((p) => p.key);
    const wrong = scope.filter((k) => !r.scope.includes(k));
    const missed = r.scope.filter((k) => !scope.includes(k));
    n.listed += scope.length;
    n.supported += scope.length - wrong.length;
    n.asked += r.scope.length;
    n.found += r.scope.length - missed.length;
    n.traps += r.notScope.length;
    n.keptOut += r.notScope.filter((k) => !scope.includes(k)).length;
    for (const p of points) for (const e of p.evidence) {
      n.quotes += 1;
      if (r.text.slice(e.quote.start, e.quote.end) === e.quote.text) n.exact += 1;
    }
    if (wrong.length || missed.length) lines.push(`#${i + 1} wrong: [${wrong}] missed: [${missed}]  ${r.text}`);
  });
  console.log([
    `${name} (${set.length} requests)`, ...lines,
    `Checklist entries supported by the request: ${n.supported}/${n.listed}`,
    `Clearly requested items found: ${n.found}/${n.asked}`,
    `Hedged, refused or questioned items kept out: ${n.keptOut}/${n.traps}`,
    `Quotes that match the message exactly: ${n.exact}/${n.quotes}`,
  ].join('\n'));
  return n;
}

it('requests used while writing the rules', () => {
  const n = score('Tuned set', REQUESTS);
  expect(n.supported).toBe(n.listed);
  expect(n.keptOut).toBe(n.traps);
  expect(n.exact).toBe(n.quotes);
});

it('held-out requests', () => {
  const n = score('Held-out set', HELD_OUT);
  expect(n.exact).toBe(n.quotes);
});

/** Mixed-language messages also count what was put in the wrong list, dates and amounts. */
export function scoreMixed(name: string, set: Mixed[]) {
  const n = { messages: set.length, listed: 0, supported: 0, asked: 0, found: 0, traps: 0, keptOut: 0, refused: 0, refusedRight: 0, facts: 0, factsFound: 0, quotes: 0, exact: 0, perfect: 0 };
  const lines: string[] = [];
  set.forEach((r, i) => {
    const { points } = analyze([{ id: 'm1', text: r.text }]);
    const of = (status: string) => points.filter((p) => p.status === status && p.category === 'feature').map((p) => p.key);
    const scope = of('confirmed');
    const out = of('excluded');
    const wrong = scope.filter((k) => !r.scope.includes(k));
    const missed = r.scope.filter((k) => !scope.includes(k));
    const traps = [...(r.out ?? []), ...(r.open ?? [])];
    const badOut = (r.out ?? []).filter((k) => !out.includes(k));
    const date = points.some((p) => p.category === 'date');
    const budget = points.some((p) => p.category === 'budget');
    n.listed += scope.length;
    n.supported += scope.length - wrong.length;
    n.asked += r.scope.length;
    n.found += r.scope.length - missed.length;
    n.traps += traps.length;
    n.keptOut += traps.filter((k) => !scope.includes(k)).length;
    n.refused += r.out?.length ?? 0;
    n.refusedRight += (r.out?.length ?? 0) - badOut.length;
    n.facts += Number(!!r.date) + Number(!!r.budget);
    n.factsFound += Number(!!r.date && date) + Number(!!r.budget && budget);
    for (const p of points) for (const e of p.evidence) {
      n.quotes += 1;
      if (r.text.slice(e.quote.start, e.quote.end) === e.quote.text) n.exact += 1;
    }
    const facts = [r.date && !date ? 'date missed' : '', !r.date && date ? 'date invented' : '', r.budget && !budget ? 'budget missed' : '', !r.budget && budget ? 'budget invented' : ''].filter(Boolean);
    if (wrong.length || missed.length || badOut.length || facts.length) lines.push(`#${i + 1} wrong: [${wrong}] missed: [${missed}] not out: [${badOut}] ${facts}  ${r.text}`);
    else n.perfect += 1;
  });
  console.log([`${name} (${set.length} messages)`, ...lines, JSON.stringify(n)].join('\n'));
  return n;
}

it('mixed Hindi and English used while writing the rules', () => {
  const n = scoreMixed('Mixed tuning set', MIXED_TUNING);
  expect(n.exact).toBe(n.quotes);
});

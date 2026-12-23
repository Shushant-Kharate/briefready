import { expect, it } from 'vitest';
import { analyze } from '../lib/analyze';
import { HELD_OUT } from './held-out';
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

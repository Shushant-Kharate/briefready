import type { Metadata } from 'next';
import Link from 'next/link';
import { ENGLISH, MIXED, type MixedRun } from '@/lib/results';

export const metadata: Metadata = { title: 'Results and limits: BriefReady', description: 'How often BriefReady reads a client’s request correctly, and what it can’t do.' };

const of = ([a, b]: [number, number]) => `${a} of ${b}`;

function Mixed({ title, run }: { title: string; run: MixedRun }) {
  return (
    <tr>
      <th scope="row">{title}<br /><span className="small">{run.messages} messages, {run.date}: {run.fromPeople} written by people, {run.fromAi} by AI</span></th>
      <td>{of(run.score.supported)}</td><td>{of(run.score.found)}</td><td>{of(run.score.keptOut)}</td><td>{of(run.facts)}</td>
    </tr>
  );
}

export default function Results() {
  return (
    <>
      <header className="top"><Link className="brand" href="/">BriefReady</Link><nav aria-label="Pages"><Link href="/">Back to the brief</Link></nav></header>
      <main className="page">
        <h1>Results and limits</h1>
        <p>BriefReady reads messages with fixed rules, so the same words always give the same result. These scores show how often those rules are right.</p>

        <h2>Mixed Hindi and English</h2>
        {MIXED.first ? (
          <div className="scroll" tabIndex={0} role="region" aria-label="Mixed-language results">
            <table>
              <thead><tr><th scope="col">Test</th><th scope="col">Checklist entries the client really asked for</th><th scope="col">Requested items found</th><th scope="col">Refused or unsure items kept out</th><th scope="col">Dates and amounts found</th></tr></thead>
              <tbody><Mixed title="First run" run={MIXED.first} />{MIXED.after && <Mixed title="After fixing the misses" run={MIXED.after} />}</tbody>
            </table>
          </div>
        ) : <p>The test on messages the rules have never seen hasn’t been run yet. Its first score will be shown here, whatever it is.</p>}

        <h2>English</h2>
        <div className="scroll" tabIndex={0} role="region" aria-label="English results">
          <table>
            <thead><tr><th scope="col">Test</th><th scope="col">Checklist entries the client really asked for</th><th scope="col">Requested items found</th><th scope="col">Refused or unsure items kept out</th></tr></thead>
            <tbody>
              {ENGLISH.map((r) => (
                <tr key={r.name}><th scope="row">{r.name}<br /><span className="small">{r.note}</span></th><td>{of(r.score.supported)}</td><td>{of(r.score.found)}</td><td>{of(r.score.keptOut)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small">These are small sets. The English requests and their answers were written with an AI assistant, not collected from real clients.</p>

        <h2>What it can’t do</h2>
        <ul>
          <li>It handles website requests only. A mobile app or a logo is noted, but not broken down.</li>
          <li>The rules know about 30 kinds of website work. Anything else is listed under “Not sorted” for you to place.</li>
          <li>Unusual sentences can still be misread. Check every point before you quote.</li>
          <li>It reads Hindi in Roman letters and in Devanagari. It doesn’t read Marathi or other languages.</li>
          <li>Dates in the history show when you added something here, not when the client sent it.</li>
          <li>Your work is saved in one browser. There is no account, so it doesn’t follow you to another device.</li>
          <li>An optional Gemini mode is in the code, but it’s off on this site. It has only been tested with simulated answers.</li>
        </ul>
      </main>
      <footer className="small"><a href="https://github.com/Shushant-Kharate/briefready">Code and tests</a></footer>
    </>
  );
}

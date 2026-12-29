import type { Metadata } from 'next';
import Link from 'next/link';
import { ENGLISH, MIXED } from '@/lib/results';

export const metadata: Metadata = { title: 'Results and limits: BriefReady', description: 'How often BriefReady reads a client’s request correctly, and what it can’t do.' };

const of = ([a, b]: [number, number]) => `${a} of ${b}`;
const percent = ([a, b]: [number, number]) => `${Math.round((a / b) * 100)}%`;
const today = MIXED[MIXED.length - 1];

export default function Results() {
  return (
    <>
      <header className="top"><Link className="brand" href="/">BriefReady</Link><nav aria-label="Pages"><Link href="/">Back to the brief</Link></nav></header>
      <main className="page">
        <h1>Results and limits</h1>
        <p>BriefReady reads messages with fixed rules, so the same words always give the same result. These scores show how often those rules are right.</p>

        <h2>Mixed Hindi and English</h2>
        <p>
          On 40 messages the rules had never seen, the app found {of(today.score.found)} requested items ({percent(today.score.found)}). Of the points it confirmed, {of(today.score.supported)} were right. It kept {of(today.score.keptOut)} refused or undecided items off the checklist.
        </p>
        <div className="scroll" tabIndex={0} role="region" aria-label="Mixed-language results">
          <table>
            <thead><tr><th scope="col">Test, 40 messages each</th><th scope="col">Requested items found</th><th scope="col">Confirmed points that were right</th><th scope="col">Refused or undecided items kept off the checklist</th><th scope="col">Dates and budgets read correctly</th></tr></thead>
            <tbody>
              {MIXED.map((r) => (
                <tr key={r.name}><th scope="row">{r.name}<br /><span className="small">{r.note}</span></th><td>{of(r.score.found)}</td><td>{of(r.score.supported)}</td><td>{of(r.score.keptOut)}</td><td>{of(r.facts)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small">
          An AI assistant wrote these 200 messages and their answers, and separate AI judges marked the results, one judge per run. They are not messages from real clients. The writers of sets 1 and 2 had seen one example of the app’s output; the writers of the later sets had not. Partly found items count as not found. The last column covers the dates and budgets clients gave. In the last set it also read 2 that weren’t there.{' '}
          <a href="https://github.com/Shushant-Kharate/briefready/tree/main/tests/fair">Read every message, answer and mark</a>.
        </p>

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
        <p className="small">These are small sets. The English requests and their answers were also written with an AI assistant.</p>

        <h2>What it can’t do</h2>
        <ul>
          <li>It handles website requests only. A mobile app or a logo is noted, but not broken down.</li>
          <li>It has names for about 30 kinds of website work. Anything else the client clearly asks for is listed in their own words, and what it can’t place goes under “We couldn’t place this”.</li>
          <li>It can miss part of a long list or cut a phrase short. Read the client’s message beside the checklist before you quote.</li>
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

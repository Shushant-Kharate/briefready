'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { analyze } from '@/lib/analyze';
import { ClaimsReply, MAX_CHARS, MAX_MESSAGES } from '@/lib/schema';
import type { AddedPoint, Claim, Message, Override, Point, Status } from '@/lib/types';
import Conversation from './Conversation';
import Output from './Output';
import PointCard from './PointCard';

type Session = {
  messages: Message[];
  overrides: Record<string, Override>;
  added: AddedPoint[];
  ai: Claim[];
  useAi: boolean;
};

const EMPTY: Session = { messages: [], overrides: {}, added: [], ai: [], useAi: false };
const STORE = 'briefready-session-v1';

const SAMPLES = [
  { name: 'Café', text: 'We need a one-page site with our menu and a WhatsApp button. Make it modern. Maybe online ordering later. Can we go live by Friday?' },
  { name: 'Two vague words', text: 'Build a modern website quickly.' },
  { name: 'Hinglish', text: 'Website chahiye salon ke liye. Gallery chahiye, online ordering abhi nahi. Blog shayad baad mein. Jaldi chahiye.' },
];

/** The café client's next two messages, for trying the reply box. */
const REPLIES = [
  "PDF is fine. I'll send it Thursday. Skip ordering for now. Friday is a must.",
  'Actually, customers need to place orders on the site from day one.',
];

const SECTIONS: { status: Status; title: string; note: string; empty: string }[] = [
  { status: 'confirmed', title: 'Confirmed', note: 'The client clearly asked for this. You haven’t agreed to a price or date yet.', empty: 'Nothing is clear enough to price yet.' },
  { status: 'unclear', title: 'Unclear', note: 'Mentioned, but hedged, vague or asked as a question. Kept out of the checklist.', empty: 'Nothing unclear.' },
  { status: 'missing', title: 'Missing', note: 'Nobody has decided these. They can change the price.', empty: 'Nothing missing from the website checklist.' },
  { status: 'excluded', title: 'Out of scope', note: 'The client said no to these.', empty: '' },
];

export default function App() {
  const [session, setSession] = useState<Session>(EMPTY);
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState('');
  const [aiAvailable, setAiAvailable] = useState(false);
  const [wantAi, setWantAi] = useState(false);
  const [aiState, setAiState] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle');
  const [selected, setSelected] = useState<string | null>(null);
  const [adding, setAdding] = useState('');
  const run = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? 'null');
      if (Array.isArray(saved?.messages)) setSession({ ...EMPTY, ...saved });
    } catch {
      /* Storage is blocked or damaged. Start fresh. */
    }
    setReady(true);
    fetch('/api/analyze').then((r) => r.json()).then((d) => setAiAvailable(d.available === true)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      if (session.messages.length) localStorage.setItem(STORE, JSON.stringify(session));
      else localStorage.removeItem(STORE);
    } catch {
      /* The app still works without saving. */
    }
  }, [session, ready]);

  const { points, sentences } = useMemo(
    () => analyze(session.messages, session.ai, session.overrides, session.added),
    [session],
  );
  const started = session.messages.length > 0;
  const removed = Object.values(session.overrides).filter((o) => o.removed).length;

  async function askAi(messages: Message[]) {
    const id = ++run.current;
    setAiState('busy');
    try {
      const res = await fetch('/api/analyze', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages }) });
      if (!res.ok) throw new Error();
      const { claims } = ClaimsReply.parse(await res.json());
      if (id !== run.current) return;
      setSession((s) => ({ ...s, ai: claims }));
      setAiState('done');
    } catch {
      if (id === run.current) setAiState('failed');
    }
  }

  function start() {
    const text = draft.trim();
    if (!text) return;
    const messages = [{ id: 'm1', text }];
    const useAi = wantAi && aiAvailable;
    setSession({ ...EMPTY, messages, useAi });
    setDraft('');
    setSelected(null);
    setAiState('idle');
    if (useAi) void askAi(messages);
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0 });
      heading.current?.focus();
    });
  }

  function addReply(text: string) {
    const messages = [...session.messages, { id: `m${session.messages.length + 1}`, text }];
    setSession((s) => ({ ...s, messages }));
    if (session.useAi) void askAi(messages);
  }

  function clear() {
    if (!window.confirm('Delete this brief from your browser? This can’t be undone.')) return;
    run.current += 1;
    setSession(EMPTY);
    setAiState('idle');
    setSelected(null);
  }

  function change(point: Point, patch: Partial<Override>) {
    setSession((s) => ({
      ...s,
      overrides: { ...s.overrides, [point.key]: { ...s.overrides[point.key], ...patch, seen: point.evidence.length } },
    }));
  }

  function reset(point: Point) {
    setSession((s) => {
      const { [point.key]: _, ...overrides } = s.overrides;
      return { ...s, overrides };
    });
  }

  function restore() {
    setSession((s) => ({ ...s, overrides: Object.fromEntries(Object.entries(s.overrides).map(([k, o]) => [k, { ...o, removed: false }])) }));
  }

  function addPoint(statement: string, status: Status) {
    const text = statement.trim().slice(0, 200);
    if (text) setSession((s) => ({ ...s, added: [...s.added, { key: `own-${Date.now()}-${s.added.length}`, statement: text, status }] }));
  }

  function select(key: string) {
    setSelected(key);
    requestAnimationFrame(() => {
      const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      document.getElementById(`point-${key}`)?.scrollIntoView({ block: 'nearest', behavior });
    });
  }

  if (!ready) return null;

  return (
    <>
      <header className="top">
        <span className="brand">BriefReady</span>
        {started && <button className="quiet" onClick={clear}>Clear and start over</button>}
      </header>

      {!started ? (
        <main className="start">
          <h1>What can I safely put in the estimate?</h1>
          <p className="lede">Paste a client’s website request. You’ll see what they asked for, what’s still vague and what nobody has decided, with their own words beside each point.</p>
          <form onSubmit={(e) => { e.preventDefault(); start(); }}>
            <label htmlFor="request">Client’s message</label>
            <textarea id="request" rows={7} maxLength={MAX_CHARS} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Paste the message from WhatsApp or email" />
            {aiAvailable && (
              <label className="check">
                <input type="checkbox" checked={wantAi} onChange={(e) => setWantAi(e.target.checked)} />
                <span>Also let Gemini look for work the built-in rules miss. This sends the message to Google, whose free tier may use it. Emails and phone numbers are masked first, but masking can miss some.</span>
              </label>
            )}
            <button className="primary" disabled={!draft.trim()}>Sort this request</button>
          </form>
          <div className="samples">
            <span>Try an example:</span>
            {SAMPLES.map((s) => <button key={s.name} className="quiet" onClick={() => setDraft(s.text)}>{s.name}</button>)}
          </div>
          <p className="small">The message stays in this browser{aiAvailable ? ' unless you turn on Gemini' : ''}. Nothing is ever sent to your client.</p>
        </main>
      ) : (
        <main className="review">
          <h1 ref={heading} tabIndex={-1}>Sorted request</h1>
          <div className="columns">
            <Conversation
              messages={session.messages}
              sentences={sentences}
              points={points}
              selected={selected}
              onSelect={select}
              onReply={session.messages.length < MAX_MESSAGES ? addReply : undefined}
              onSort={(text) => addPoint(text, 'unclear')}
              sorted={session.added.map((a) => a.statement)}
              sample={session.messages[0].text === SAMPLES[0].text ? REPLIES[session.messages.length - 1] : undefined}
            />
            <div className="lists">
              <p className="ai" role="status">
                {aiState === 'busy' && 'Gemini is looking for work the rules missed…'}
                {aiState === 'done' && `Gemini checked. ${points.filter((p) => p.source === 'ai').length} extra ${points.filter((p) => p.source === 'ai').length === 1 ? 'point' : 'points'} passed the check against the client’s words.`}
                {aiState === 'failed' && 'Gemini didn’t answer. These results come from the built-in rules.'}
              </p>
              {SECTIONS.map(({ status, title, note, empty }) => {
                const items = points.filter((p) => p.status === status);
                if (!items.length && !empty) return null;
                return (
                  <section key={status} className={`list ${status}`} aria-labelledby={`h-${status}`}>
                    <h2 id={`h-${status}`}>{title} <span className="count">{items.length}</span></h2>
                    <p className="small">{items.length ? note : empty}</p>
                    <ul>
                      {items.map((p) => (
                        <PointCard key={p.key} point={p} selected={selected === p.key} touched={!!session.overrides[p.key]}
                          onSelect={() => setSelected(p.key)} onChange={(patch) => change(p, patch)} onReset={() => reset(p)} />
                      ))}
                    </ul>
                    {status === 'confirmed' && (
                      <form className="add" onSubmit={(e) => { e.preventDefault(); addPoint(adding, 'confirmed'); setAdding(''); }}>
                        <label htmlFor="add" className="sr">Add your own point</label>
                        <input id="add" value={adding} maxLength={200} onChange={(e) => setAdding(e.target.value)} placeholder="Add your own point" />
                        <button disabled={!adding.trim()}>Add</button>
                      </form>
                    )}
                  </section>
                );
              })}
              {removed > 0 && <button className="quiet" onClick={restore}>Restore {removed} removed {removed === 1 ? 'point' : 'points'}</button>}
            </div>
          </div>
          <Output points={points} session={session.messages[0].text} />
        </main>
      )}
      <footer className="small">Drafts only. Check every point before you quote. <a href="https://github.com/Shushant-Kharate/briefready">How it works</a></footer>
    </>
  );
}

'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { asked as askedFrom, defaultQuestions, questions } from '@/lib/brief';
import { example, REPLIES, SAMPLES } from '@/lib/example';
import { sinceEstimate, standing, type Kind } from '@/lib/history';
import { ClaimsReply, MAX_CHARS, MAX_MESSAGES } from '@/lib/schema';
import { apply, EMPTY, OLD_STORE, record, restore, run, STORE, undo, type Decision, type Row, type Session } from '@/lib/session';
import type { Lang, Message, Override, Point, Status } from '@/lib/types';
import { hasHindi } from '@/lib/words';
import Conversation from './Conversation';
import History from './History';
import Output from './Output';
import PointCard from './PointCard';
import Review from './Review';

const DRAFT = 'briefready-draft';

const SECTIONS: { status: Status; title: string; note: string; empty: string }[] = [
  { status: 'confirmed', title: 'Confirmed', note: 'The client clearly asked for this. You haven’t agreed to a price or date yet.', empty: 'Nothing is clear enough to price yet.' },
  { status: 'unclear', title: 'Unclear', note: 'Mentioned, but hedged, vague or asked as a question. Kept out of the checklist.', empty: 'Nothing unclear.' },
  { status: 'missing', title: 'Missing', note: 'Nobody has decided these. They can change the price.', empty: 'Nothing missing from the website checklist.' },
  { status: 'excluded', title: 'Out of scope', note: 'The client said no to these.', empty: '' },
];

const short = (s: string) => (s.length > 60 ? `${s.slice(0, 57)}…` : s);
const store = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
};

export default function App() {
  const [session, setSession] = useState<Session>(EMPTY);
  const [past, setPast] = useState<Session[]>([]);
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState('');
  const [reply, setReply] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [odd, setOdd] = useState(false);
  const [notice, setNotice] = useState('');
  const [unsaved, setUnsaved] = useState(false);
  const [elsewhere, setElsewhere] = useState(false);
  const [aiAvailable, setAiAvailable] = useState(false);
  const [wantAi, setWantAi] = useState(false);
  const [aiState, setAiState] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle');
  const [selected, setSelected] = useState<string | null>(null);
  const [adding, setAdding] = useState('');
  const ai = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    try {
      const saved = restore(localStorage.getItem(STORE)) ?? restore(localStorage.getItem(OLD_STORE));
      if (saved) setSession(saved);
      const typed = JSON.parse(localStorage.getItem(DRAFT) ?? 'null');
      if (typeof typed?.request === 'string') setDraft(typed.request);
      if (typeof typed?.reply === 'string' && saved) {
        setReply(typed.reply);
        setReviewing(typed.reviewing === true && !!typed.reply.trim());
      }
    } catch {
      /* Storage is blocked or damaged. Start fresh. */
    }
    setReady(true);
    fetch('/api/analyze').then((r) => r.json()).then((d) => setAiAvailable(d.available === true)).catch(() => {});
    const changed = (e: StorageEvent) => { if (e.key === STORE) setElsewhere(true); };
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, []);

  useEffect(() => {
    if (!ready || elsewhere) return;
    const ok = store(STORE, session.messages.length ? JSON.stringify(session) : null);
    if (ok) store(OLD_STORE, null);
    setUnsaved(!ok && session.messages.length > 0);
  }, [session, ready, elsewhere]);

  // What the user has typed or is reviewing survives a refresh too.
  useEffect(() => {
    if (!ready || elsewhere) return;
    store(DRAFT, draft || reply ? JSON.stringify({ request: draft, reply, reviewing }) : null);
  }, [draft, reply, reviewing, ready, elsewhere]);

  const { points, sentences, unread } = useMemo(() => run(session), [session]);
  const loose = unread.filter((u) => !session.dismissed.includes(u.id));
  const started = session.messages.length > 0;
  const removed = Object.values(session.overrides).filter((o) => o.removed).length;
  const all = questions(points, session.lang);
  const defaults = defaultQuestions(all);
  const picked = all.filter((q) => session.picks[q.key] ?? defaults.includes(q.key)).map((q) => q.key);
  const estimate = session.history.find((e) => e.id === session.estimate);
  const asked = useMemo(() => session.asked ?? askedFrom(points, picked, session.lang), [session.asked, points, picked.join(), session.lang]);

  /** Every change to the brief goes through here, so it lands in the history and can be undone. */
  function commit(next: Session, kind: Kind, label: string, said = label) {
    setPast((p) => [...p.slice(-19), session]);
    setSession(record(session, next, kind, label));
    setNotice(said);
  }
  function goBack() {
    const previous = past[past.length - 1];
    if (!previous) return;
    setPast((p) => p.slice(0, -1));
    setSession(undo(session, previous));
    setNotice('Last change undone');
  }

  async function askAi(messages: Message[]) {
    const id = ++ai.current;
    setAiState('busy');
    try {
      const body = JSON.stringify({ messages: messages.map(({ id: key, text, cuts }) => ({ id: key, text, cuts })) });
      const res = await fetch('/api/analyze', { method: 'POST', headers: { 'content-type': 'application/json' }, body });
      if (!res.ok) throw new Error();
      const { claims } = ClaimsReply.parse(await res.json());
      if (id !== ai.current) return;
      setSession((s) => record(s, { ...s, ai: claims }, 'edit', 'Gemini’s extra points'));
      setAiState('done');
    } catch {
      if (id === ai.current) setAiState('failed');
    }
  }

  function open(next: Session) {
    setSession(next);
    setPast([]);
    setDraft('');
    setReply('');
    setReviewing(false);
    setOdd(false);
    setNotice('');
    setSelected(null);
    setAiState('idle');
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0 });
      heading.current?.focus();
    });
  }

  function start(anyway = false) {
    const text = draft.trim();
    if (!text || text.length > MAX_CHARS) return;
    const messages: Message[] = [{ id: 'm1', text, at: new Date().toISOString() }];
    const useAi = wantAi && aiAvailable;
    const next: Session = { ...EMPTY, messages, useAi, lang: hasHindi(text) ? 'hi' : 'en' };
    if (!anyway && !useAi && !run(next).points.some((p) => p.evidence.length)) {
      setOdd(true);
      return;
    }
    open(record(EMPTY, next, 'request', 'Client’s request'));
    if (useAi) void askAi(messages);
  }

  function applyReply(message: Message, rows: Row[], decisions: Record<string, Decision>) {
    if (!reviewing) return;
    const next = apply(session, message, rows, decisions);
    setPast((p) => [...p.slice(-19), session]);
    setSession(next);
    setReply('');
    setReviewing(false);
    const n = next.history[next.history.length - 1].changes.length;
    setNotice(`Reply added. ${n ? `${n} ${n === 1 ? 'point' : 'points'} changed.` : 'No points changed.'}`);
    if (session.useAi) void askAi(next.messages);
    requestAnimationFrame(() => heading.current?.focus());
  }

  function clear() {
    if (!window.confirm('Delete this brief and its history from your browser? This can’t be undone.')) return;
    ai.current += 1;
    open(EMPTY);
  }

  function change(point: Point, patch: Partial<Override>) {
    const old = session.overrides[point.key];
    const decides = patch.chosen !== undefined || patch.agreed || patch.status !== undefined || patch.removed;
    const seen = decides || !old ? point.evidence.length : old.seen;
    const label = patch.chosen ? `You chose “${short(point.conflict?.find((e) => `${e.quote.messageId}:${e.quote.start}-${e.quote.end}` === patch.chosen)?.clause ?? point.statement)}”`
      : patch.agreed ? `You accepted ${point.category === 'date' ? 'the date' : 'the amount'}: ${short(point.evidence[point.evidence.length - 1]?.statement ?? point.statement)}`
      : patch.removed ? `You removed “${short(point.statement)}”`
      : patch.status ? `You moved “${short(point.statement)}” to ${standing({ ...point, status: patch.status, tag: 'Requested' }).toLowerCase()}`
      : `You edited “${short(point.statement)}”`;
    commit({ ...session, overrides: { ...session.overrides, [point.key]: { ...old, ...patch, seen } } }, patch.chosen || patch.agreed ? 'choice' : 'edit', label);
  }

  function reset(point: Point) {
    const { [point.key]: _, ...overrides } = session.overrides;
    commit({ ...session, overrides }, 'edit', `You went back to the client’s version of “${short(point.statement)}”`);
  }
  function bringBack() {
    commit({ ...session, overrides: Object.fromEntries(Object.entries(session.overrides).map(([k, o]) => [k, { ...o, removed: false }])) }, 'edit', 'You restored removed points');
  }
  function addPoint(statement: string, status: Status, unreadId?: string) {
    const text = statement.trim().slice(0, 200);
    if (!text) return;
    const key = `own-${Date.now()}-${session.added.length}`;
    commit({
      ...session, added: [...session.added, { key, statement: text, status }],
      dismissed: unreadId ? [...session.dismissed, unreadId] : session.dismissed,
    }, 'edit', `You added “${short(text)}”`);
  }

  function select(key: string) {
    setSelected(key);
    requestAnimationFrame(() => {
      const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      document.getElementById(`point-${key}`)?.scrollIntoView({ block: 'nearest', behavior });
    });
  }

  if (!ready) return null;
  const over = draft.length > MAX_CHARS;
  const nextExample = session.messages[0]?.text === SAMPLES[0].text ? REPLIES[session.messages.length - 1] : undefined;

  return (
    <>
      <header className="top">
        <a className="brand" href="/">BriefReady</a>
        <nav aria-label="Pages">
          <a href="/results">Results and limits</a>
          {started && <button className="quiet" onClick={clear}>Clear and start over</button>}
        </nav>
      </header>
      {elsewhere && (
        <p className="banner" role="alert">This brief was changed in another tab, so nothing here is being saved. <button onClick={() => window.location.reload()}>Load the newer version</button></p>
      )}
      {unsaved && <p className="banner" role="alert">Your browser isn’t letting this page save. Copy the brief before you close it.</p>}

      {!started ? (
        <main className="start">
          <h1>What can I safely put in the estimate?</h1>
          <p className="lede">Paste a client’s website request, in English, Hindi or both. See what they asked for, what’s vague and what nobody has decided. Then track every change they make.</p>
          <form onSubmit={(e) => { e.preventDefault(); start(); }}>
            <label htmlFor="request">Client’s message</label>
            <textarea id="request" rows={7} value={draft} aria-invalid={over} aria-describedby="request-size" onChange={(e) => { setDraft(e.target.value); setOdd(false); }} placeholder="Paste the message from WhatsApp or email" />
            <p id="request-size" className={over ? 'alert' : 'small'}>{over ? `This is ${draft.length.toLocaleString('en-IN')} characters. The limit is ${MAX_CHARS.toLocaleString('en-IN')}, so shorten it first.` : draft.length > MAX_CHARS * 0.8 ? `${draft.length.toLocaleString('en-IN')} of ${MAX_CHARS.toLocaleString('en-IN')} characters` : ''}</p>
            {aiAvailable && (
              <label className="check">
                <input type="checkbox" checked={wantAi} onChange={(e) => setWantAi(e.target.checked)} />
                <span>Also let Gemini look for work the built-in rules miss. This sends the message to Google, whose free tier may use it. Emails and phone numbers are masked first, but masking can miss some.</span>
              </label>
            )}
            {odd && (
              <div className="odd" role="alert">
                <p><strong>This doesn’t look like a website request.</strong> Nothing in it matched a page, feature, date or budget. Check that you pasted the right message.</p>
                <button type="button" onClick={() => start(true)}>Continue anyway</button>
              </div>
            )}
            <button className="primary" disabled={!draft.trim() || over}>Sort this request</button>
          </form>
          <div className="samples">
            <span>Try an example:</span>
            {SAMPLES.map((s) => <button key={s.name} className="quiet" onClick={() => { setDraft(s.text); setOdd(false); }}>{s.name}</button>)}
          </div>
          <p>Or <button className="quiet" onClick={() => open(example())}>open a finished conversation</button> with replies, an estimate and two changes of mind.</p>
          <p className="small">The message stays in this browser{aiAvailable ? ' unless you turn on Gemini' : ''}. Nothing is ever sent to your client.</p>
        </main>
      ) : (
        <main className="review">
          <div className="title">
            <h1 ref={heading} tabIndex={-1}>{session.messages.length > 1 ? 'Where the brief stands' : 'Sorted request'}</h1>
            <nav className="jump" aria-label="Parts of this page" hidden={reviewing}>
              <a href="#points">Points</a><a href="#outputs">Message and brief</a><a href="#changes">What changed</a>
            </nav>
          </div>
          <div className="status" hidden={reviewing}>
            <p role="status">{notice}</p>
            {past.length > 0 && !reviewing && <button className="quiet" onClick={goBack}>Undo last change</button>}
          </div>

          {reviewing && reply.trim() && (
            <Review key={reply} session={session} text={reply.trim()} asked={asked} copied={!!session.asked}
              onApply={applyReply} onCancel={() => { setReviewing(false); requestAnimationFrame(() => document.getElementById('reply')?.focus()); }} />
          )}

          <div className="columns" hidden={reviewing}>
            <Conversation
              messages={session.messages}
              points={points}
              selected={selected}
              onSelect={select}
              reply={reply}
              setReply={setReply}
              onReview={session.messages.length < MAX_MESSAGES ? () => { setNotice(''); setReviewing(true); window.scrollTo({ top: 0 }); } : undefined}
              onRestore={(m) => commit({ ...session, messages: session.messages.map((x) => (x.id === m.id ? { ...x, skip: undefined } : x)) }, 'edit', 'You brought back rejected changes')}
              sample={nextExample}
            />
            <div className="lists" id="points">
              <p className="ai" role="status">
                {aiState === 'busy' && 'Gemini is looking for work the rules missed…'}
                {aiState === 'done' && `Gemini checked. ${points.filter((p) => p.source === 'ai').length} extra ${points.filter((p) => p.source === 'ai').length === 1 ? 'point' : 'points'} passed the check against the client’s words.`}
                {aiState === 'failed' && 'Gemini didn’t answer. These results come from the built-in rules.'}
              </p>
              {loose.length > 0 && (
                <section className="list loose" aria-labelledby="h-loose">
                  <h2 id="h-loose">Not sorted <span className="count">{loose.length}</span></h2>
                  <p className="small">No rule matched these words. Place them yourself so nothing gets lost. They’re also listed in the brief.</p>
                  <ul>
                    {loose.map((u) => (
                      <li key={u.id}>
                        <q>{u.text}</q>
                        <div className="actions">
                          <button aria-label={`Add to Confirmed: ${u.text}`} onClick={() => addPoint(u.text, 'confirmed', u.id)}>Confirmed</button>
                          <button aria-label={`Add to Unclear: ${u.text}`} onClick={() => addPoint(u.text, 'unclear', u.id)}>Unclear</button>
                          <button className="quiet" aria-label={`Doesn’t matter: ${u.text}`} onClick={() => { setPast((p) => [...p.slice(-19), session]); setSession({ ...session, dismissed: [...session.dismissed, u.id] }); }}>Doesn’t matter</button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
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
                          since={estimate ? sinceEstimate(p, estimate.points) : undefined}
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
              {removed > 0 && <button className="quiet" onClick={bringBack}>Restore {removed} removed {removed === 1 ? 'point' : 'points'}</button>}
            </div>
          </div>

          <div hidden={reviewing}>
            <Output
              key={session.messages[0].text}
              points={points} unread={loose.map((u) => u.text)} all={all} picked={picked} lang={session.lang}
              onPick={(key, on) => setSession((s) => ({ ...s, picks: { ...s.picks, [key]: on } }))}
              onLang={(lang: Lang) => setSession((s) => ({ ...s, lang }))}
              onCopied={() => setSession((s) => ({ ...s, asked: askedFrom(points, picked, s.lang) }))}
            />
            <History history={session.history} estimate={session.estimate} lang={session.lang} onEstimate={() => commit(session, 'estimate', 'Estimate sent', 'Estimate marked. New changes will be listed against it.')} />
          </div>
        </main>
      )}
      <footer className="small">Drafts only. Check every point before you quote. <a href="https://github.com/Shushant-Kharate/briefready">How it works</a></footer>
    </>
  );
}

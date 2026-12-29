'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { asked as askedFrom, defaultQuestions, questions } from '@/lib/brief';
import { example, REPLIES, SAMPLES } from '@/lib/example';
import { sinceEstimate, standing, type Kind } from '@/lib/history';
import { title } from '@/lib/plain';
import { ClaimsReply, MAX_CHARS, MAX_MESSAGES } from '@/lib/schema';
import { apply, EMPTY, OLD_STORE, record, restore, run, STORE, undo, type Decision, type Row, type Session } from '@/lib/session';
import type { Lang, Message, Override, Point, Status } from '@/lib/types';
import { hasHindi, read } from '@/lib/words';
import Conversation, { ReplyBox } from './Conversation';
import History from './History';
import { Ask, Brief, forgetEdits } from './Output';
import { isOwn } from '@/lib/own-words';
import PointCard from './PointCard';
import Review from './Review';

const DRAFT = 'briefready-draft';

type Step = 'check' | 'ask' | 'reply' | 'brief';
const STEPS: { id: Step; tab: string; title: string; lead: string }[] = [
  { id: 'check', tab: 'Check', title: 'What your client wants', lead: 'Read it once. Tap Edit if something is wrong.' },
  { id: 'ask', tab: 'Ask', title: 'Ask your client', lead: 'These questions come before you give a price.' },
  { id: 'reply', tab: 'Reply', title: 'Did your client reply?', lead: 'Paste the reply, and the app will show what it changes.' },
  { id: 'brief', tab: 'Brief', title: 'Your brief', lead: 'Use this to work out your price.' },
];

const SECTIONS: { status: Status; title: string; note: string; empty: string }[] = [
  { status: 'confirmed', title: 'Client wants', note: '', empty: 'Nothing is clear enough yet. Ask the client first.' },
  { status: 'unclear', title: 'Not sure yet', note: 'The client mentioned these but wasn’t definite. Don’t include them in your price yet.', empty: '' },
  { status: 'excluded', title: 'Not in this version', note: 'The client said no, or said later.', empty: '' },
  { status: 'missing', title: 'Still to ask', note: 'The client hasn’t said. The answers can change your price.', empty: '' },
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

/** "Can you edit my wedding video?" mentions a video, but it isn't a website job. */
const notSite = (text: string, points: Point[]) => {
  const work = points.filter((p) => p.category === 'feature' && p.evidence.length && !isOwn(p.key));
  return work.every((p) => ['video', 'logo', 'social'].includes(p.key)) && !/\b(?:web|website|site|page|online|app|store|link)\b|वेबसाइट|साइट/i.test(read(text).text);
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
  const [step, setStep] = useState<Step>('check');
  const ai = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    try {
      const saved = restore(localStorage.getItem(STORE)) ?? restore(localStorage.getItem(OLD_STORE));
      if (saved) setSession(saved);
      const at = STEPS.find((s) => s.id === sessionStorage.getItem('briefready-step'));
      if (saved && at) setStep(at.id);
      const typed = JSON.parse(localStorage.getItem(DRAFT) ?? 'null');
      if (typeof typed?.request === 'string') setDraft(typed.request);
      if (typeof typed?.reply === 'string' && saved) {
        setReply(typed.reply);
        setReviewing(typed.reviewing === true && !!typed.reply.trim());
        if (typed.reply.trim()) setStep('reply');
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
  // When online payment itself is refused, "customers pay online" says the same thing twice.
  const shown = points.filter((p) => !(p.key === 'payment' && p.status === 'excluded' && points.some((q) => q.key === 'checkout' && q.status === 'excluded')));
  const clashes = shown.filter((p) => p.tag === 'Conflict');
  const deciding = shown.filter((p) => p.status === 'unclear' && p.tag !== 'Conflict' && (p.category === 'date' || p.category === 'budget'));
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

  // Coming back from WhatsApp can reload the page. Stay on the same step.
  useEffect(() => {
    if (!ready) return;
    try {
      if (session.messages.length) sessionStorage.setItem('briefready-step', step);
      else sessionStorage.removeItem('briefready-step');
    } catch {
      /* It opens on the first step instead. */
    }
  }, [step, ready, session.messages.length]);

  function showHistory() {
    go('brief');
    setTimeout(() => {
      const log = document.querySelector<HTMLDetailsElement>('details.log');
      if (log) log.open = true;
      log?.scrollIntoView({ block: 'start' });
    }, 60);
  }

  // The phone's Back button goes back one step, not out of the app.
  useEffect(() => {
    const back = (e: PopStateEvent) => {
      setReviewing(false);
      setNotice('');
      setStep(STEPS.find((s) => s.id === e.state?.step)?.id ?? 'check');
    };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);

  function go(next: Step) {
    if (next !== step) {
      window.history.replaceState({ ...window.history.state, step }, '');
      window.history.pushState({ step: next }, '');
    }
    setStep(next);
    setNotice('');
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0 });
      heading.current?.focus({ preventScroll: true });
    });
  }

  function open(next: Session, at: Step = 'check') {
    setStep(at);
    forgetEdits();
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
    if (!anyway && !useAi && (!run(next).points.some((p) => p.evidence.length) || notSite(text, run(next).points))) {
      setOdd(true);
      return;
    }
    open(record(EMPTY, next, 'request', 'Client’s request'));
    if (useAi) void askAi(messages);
  }

  function applyReply(message: Message, rows: Row[], decisions: Record<string, Decision>, leaveOut: string[]) {
    if (!reviewing) return;
    let next = apply(session, message, rows, decisions);
    if (leaveOut.length) {
      const now = run(next).points;
      const overrides = { ...next.overrides };
      const names = now.filter((p) => leaveOut.includes(p.key)).map((p) => { overrides[p.key] = { ...overrides[p.key], status: 'excluded', agreed: false, seen: p.evidence.length }; return title(p.statement); });
      next = record(next, { ...next, overrides }, 'choice', `You left out “${short(names.join(', '))}”`);
    }
    setPast((p) => [...p.slice(-19), session]);
    setSession(next);
    setReply('');
    setReviewing(false);
    const n = next.history[next.history.length - 1].changes.length;
    setStep('check');
    setNotice(`Reply added. ${n ? `${n} ${n === 1 ? 'thing' : 'things'} changed.` : 'Nothing changed.'}`);
    window.scrollTo({ top: 0 });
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
      : patch.agreed ? `You agreed to ${point.category === 'date' ? 'the date' : 'the amount'}: ${short(point.evidence[point.evidence.length - 1]?.statement ?? point.statement)}`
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
    setSelected(null);
    requestAnimationFrame(() => setSelected(key));
    requestAnimationFrame(() => {
      const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      document.getElementById(`point-${key}`)?.scrollIntoView({ block: 'nearest', behavior });
    });
  }

  if (!ready) return null;
  const over = draft.length > MAX_CHARS;
  const nextExample = session.messages[0]?.text === SAMPLES[0].text ? REPLIES[session.messages.length - 1] : undefined;

  const now = STEPS.find((s) => s.id === step)!;
  const card = (p: Point) => (
    <PointCard key={p.key} point={p} selected={selected === p.key} touched={!!session.overrides[p.key]}
      since={estimate ? sinceEstimate(p, estimate.points) : undefined}
      onChange={(patch) => change(p, patch)} onReset={() => reset(p)} />
  );
  const looseItem = (u: (typeof loose)[number]) => (
    <li key={u.id}>
      <q>{u.text}</q>
      <div className="actions">
        <button aria-label={`Client wants this: ${u.text}`} onClick={() => addPoint(u.text, 'confirmed', u.id)}>Client wants this</button>
        <button aria-label={`Not sure: ${u.text}`} onClick={() => addPoint(u.text, 'unclear', u.id)}>Not sure</button>
        <button aria-label={`Ignore: ${u.text}`} onClick={() => { setPast((p) => [...p.slice(-19), session]); setSession({ ...session, dismissed: [...session.dismissed, u.id] }); }}>Ignore</button>
      </div>
    </li>
  );
  const asides = loose.filter((u) => !u.likely);
  const looseList = loose.length > 0 && (
    <section key="loose" className="list loose" aria-labelledby="h-loose">
      <h2 id="h-loose">We couldn’t place this <span className="count">{loose.length - asides.length}</span></h2>
      <p className="small">{loose.length > asides.length ? 'Read these words yourself, so nothing is missed.' : 'Nothing that looks like work.'}</p>
      <ul>
        {loose.filter((u) => u.likely).map(looseItem)}
      </ul>
      {asides.length > 0 && (
        <details>
          <summary>Other things the client said ({asides.length})</summary>
          <ul>{asides.map(looseItem)}</ul>
        </details>
      )}
    </section>
  );
  const clashList = clashes.length > 0 && (
    <section className="list clashes" aria-labelledby="h-clashes">
      <h2 id="h-clashes">Your client changed their mind <span className="count">{clashes.length}</span></h2>
      <ul>{clashes.map(card)}</ul>
    </section>
  );
  const decideList = deciding.length > 0 && (
    <section key="decide" className="list decide" aria-labelledby="h-decide">
      <h2 id="h-decide">You decide <span className="count">{deciding.length}</span></h2>
      <p className="small">The client asked for this. You haven’t agreed to it yet.</p>
      <ul>{deciding.map(card)}</ul>
    </section>
  );

  return (
    <>
      <header className="top">
        <a className="brand" href="/">BriefReady</a>
        <nav aria-label="Pages">
          {started ? <button className="quiet" onClick={clear}>Start over</button> : <a href="/results">Results and limits</a>}
        </nav>
      </header>
      {elsewhere && (
        <p className="banner" role="alert">This brief was changed in another tab, so nothing here is being saved. <button onClick={() => window.location.reload()}>Load the newer version</button></p>
      )}
      {unsaved && <p className="banner" role="alert">Your browser isn’t letting this page save. Copy your brief before you close it.</p>}

      {!started ? (
        <main className="start">
          <h1>Know what to ask before you give a price</h1>
          <p className="lede">Paste your client’s message about a website, in English, Hindi or both. See what they really want, and get the questions to send back.</p>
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
                <p><strong>This doesn’t look like a website request.</strong> The app works for website jobs only. Check that you pasted the right message.</p>
                <button type="button" onClick={() => start(true)}>Continue anyway</button>
              </div>
            )}
            <button className="primary" disabled={!draft.trim() || over}>Sort this request</button>
          </form>
          <div className="samples">
            <span>Try an example:</span>
            {SAMPLES.map((s) => <button key={s.name} onClick={() => { setDraft(s.text); setOdd(false); }}>{s.name}</button>)}
          </div>
          <p>Or <button className="quiet" onClick={() => open(example(), 'brief')}>open a finished conversation</button> to see how changes are tracked.</p>
          <p className="small">The message stays in this browser{aiAvailable ? ' unless you turn on Gemini' : ''}. Nothing goes to your client until you send it.</p>
        </main>
      ) : (
        <main className="review">
          {reviewing && reply.trim() ? (
            <Review key={reply} session={session} text={reply.trim()} asked={asked} copied={!!session.asked}
              onApply={applyReply} onCancel={() => { setReviewing(false); requestAnimationFrame(() => document.getElementById('reply')?.focus()); }} />
          ) : (
            <nav className="tabs" aria-label="Steps">
              {STEPS.map((s, i) => (
                <button key={s.id} aria-current={step === s.id ? 'step' : undefined} onClick={() => go(s.id)}><span aria-hidden="true">{i + 1}</span>{s.tab}</button>
              ))}
            </nav>
          )}

          <div hidden={reviewing}>
            <h1 ref={heading} tabIndex={-1}>{now.title}</h1>
            <p className="lede">{now.lead}</p>
            <div className="status">
              <p role="status">{notice}</p>
              {notice.startsWith('Reply added') && <button className="quiet" onClick={showHistory}>See the history</button>}
              {past.length > 0 && <button className="quiet" onClick={goBack}>Undo last change</button>}
            </div>
          </div>

          <div className="panel columns" hidden={reviewing || step !== 'check'}>
            <Conversation messages={session.messages} points={shown} selected={selected} onSelect={select}
              onRestore={(m) => commit({ ...session, messages: session.messages.map((x) => (x.id === m.id ? { ...x, skip: undefined } : x)) }, 'edit', 'You brought back skipped changes')} />
            <div className="lists">
              <p className="ai" role="status">
                {aiState === 'busy' && 'Gemini is looking for work the rules missed…'}
                {aiState === 'done' && `Gemini checked. ${points.filter((p) => p.source === 'ai').length} extra ${points.filter((p) => p.source === 'ai').length === 1 ? 'point' : 'points'} passed the check against the client’s words.`}
                {aiState === 'failed' && 'Gemini didn’t answer. These results come from the built-in rules.'}
              </p>
              {clashList}
              {SECTIONS.map(({ status, title: name, note, empty }) => {
                const items = shown.filter((p) => p.status === status && !deciding.includes(p) && !clashes.includes(p));
                if (!items.length && !empty) return null;
                const cards = <ul>{items.map(card)}</ul>;
                if (status === 'missing') {
                  return (
                    <section key={status} className="list missing" aria-labelledby="h-missing">
                      <details>
                        <summary><h2 id="h-missing">{name} <span className="count">{items.length}</span></h2></summary>
                        <p className="small">{note}</p>
                        {cards}
                      </details>
                    </section>
                  );
                }
                return (
                  <section key={status} className={`list ${status}`} aria-labelledby={`h-${status}`}>
                    <h2 id={`h-${status}`}>{name} <span className="count">{items.length}</span></h2>
                    {(items.length ? note : empty) && <p className="small">{items.length ? note : empty}</p>}
                    {cards}
                    {status === 'confirmed' && (
                      <details className="extra">
                        <summary>Add something yourself</summary>
                        <form className="add" onSubmit={(e) => { e.preventDefault(); addPoint(adding, 'confirmed'); setAdding(''); }}>
                          <label htmlFor="add" className="sr">Add your own point</label>
                          <input id="add" value={adding} maxLength={200} onChange={(e) => setAdding(e.target.value)} placeholder="For example, two rounds of changes" />
                          <button disabled={!adding.trim()}>Add</button>
                        </form>
                      </details>
                    )}
                  </section>
                );
              }).flatMap((section, i) => (i === 0 ? [section, looseList, decideList] : [section]))}
              {removed > 0 && <button className="quiet" onClick={bringBack}>Restore {removed} removed {removed === 1 ? 'point' : 'points'}</button>}
            </div>
            <div className="next">
              {all.length > 0 && session.messages.length === 1 ? <button className="primary" onClick={() => go('ask')}>Next: ask the client</button> : <button className="primary" onClick={() => go('brief')}>Next: see your brief</button>}
            </div>
          </div>

          <div className="panel" hidden={reviewing || step !== 'ask'}>
            <Ask
              key={session.messages[0].text}
              points={shown} all={all} picked={picked} lang={session.lang} sent={!!session.asked}
              onPick={(key, on) => setSession((s) => ({ ...s, picks: { ...s.picks, [key]: on } }))}
              onLang={(lang: Lang) => setSession((s) => ({ ...s, lang }))}
              onCopied={() => setSession((s) => ({ ...s, asked: askedFrom(points, picked, s.lang) }))}
            />
            {session.asked && <div className="next"><button className="primary" onClick={() => go('reply')}>Next: add the client’s reply</button></div>}
          </div>

          <div className="panel" hidden={reviewing || step !== 'reply'}>
            <ReplyBox messages={session.messages} reply={reply} setReply={setReply} sample={nextExample}
              onReview={session.messages.length < MAX_MESSAGES ? () => {
                setNotice('');
                window.history.replaceState({ ...window.history.state, step: 'reply' }, '');
                window.history.pushState({ step: 'reply' }, '');
                setReviewing(true);
                window.scrollTo({ top: 0 });
              } : undefined} />
          </div>

          <div className="panel" hidden={reviewing || step !== 'brief'}>
            <Brief key={session.messages[0].text} points={shown} unread={loose.filter((u) => u.likely).map((u) => u.text)} />
            <History history={session.history} estimate={session.estimate} lang={session.lang} onEstimate={() => commit(session, 'estimate', 'Price sent', 'Saved. New changes will be listed below.')} />
          </div>
        </main>
      )}
      <footer className="small">The app can make mistakes, so read your client’s message too. {started && <><a href="/results">Results and limits</a>{' · '}</>}<a href="https://github.com/Shushant-Kharate/briefready">How it works</a></footer>
    </>
  );
}

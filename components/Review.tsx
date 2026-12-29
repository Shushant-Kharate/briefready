import { useEffect, useMemo, useRef, useState } from 'react';
import { cutsFor, matchAnswers } from '@/lib/answers';
import { standing } from '@/lib/history';
import { title } from '@/lib/plain';
import { preview, type Decision, type Row, type Session } from '@/lib/session';
import type { Answer, Asked, Message } from '@/lib/types';

type Props = {
  session: Session;
  text: string;
  asked: Asked[];
  /** False when the questions were never copied, so the match is against the ones ticked now. */
  copied: boolean;
  onApply: (message: Message, rows: Row[], decisions: Record<string, Decision>, leaveOut: string[]) => void;
  onCancel: () => void;
};

const KEEP = 'briefready-review';
function kept(text: string): { links: Record<number, string>; decisions: Record<string, Decision> } {
  try {
    const old = JSON.parse(sessionStorage.getItem(KEEP) ?? 'null');
    if (old?.text === text && old.links && old.decisions) return old;
  } catch { /* Start fresh. */ }
  return { links: {}, decisions: {} };
}

/** The newest answer is the likely one. The user still sees both before anything changes. */
const usual = (row: Row): Decision => (row.conflict ? 'later' : row.yours ? 'reject' : 'accept');

export default function Review({ session, text, asked, copied, onApply, onCancel }: Props) {
  const match = useMemo(() => matchAnswers(text, asked), [text, asked]);
  /** Which question each piece answers. The user can correct it. */
  const [links, setLinks] = useState<Record<number, string>>(() => kept(text).links);
  const [decisions, setDecisions] = useState<Record<string, Decision>>(() => kept(text).decisions);
  // Choices made here survive a refresh, like the reply itself.
  useEffect(() => {
    try { sessionStorage.setItem(KEEP, JSON.stringify({ text, links, decisions })); } catch { /* They last until a refresh. */ }
  }, [text, links, decisions]);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  const pieces = match.answers.length ? match.answers.map(({ start, end, key }) => ({ start, end, key })) : match.unclear ? [{ start: 0, end: text.length, key: '' }] : [];
  const message = useMemo<Message>(() => {
    const answers = pieces.flatMap<Answer>((p) => {
      const q = asked.find((x) => x.key === (links[p.start] ?? p.key));
      return q ? [{ ...q, start: p.start, end: p.end }] : [];
    });
    return { id: `m${session.messages.length + 1}`, text, answers, cuts: cutsFor(text, answers) };
  }, [text, asked, links, match, session.messages.length]);

  const result = useMemo(() => preview(session, message), [session, message]);
  // "Online payment" and "how customers pay" are one decision for the user.
  const twin = (key: string) => (key === 'payment' && result.rows.some((r) => r.key === 'checkout') ? 'checkout' : key);
  const decided = (row: Row) => decisions[twin(row.key)] ?? usual(row);
  const shown = result.rows.filter((r) => twin(r.key) === r.key);
  // The reply names something already on the list, and the app sees no change. It may have missed a "no".
  const quiet = result.after.points.filter((p) => p.category === 'feature' && p.key !== 'site' && !p.added && p.status !== 'excluded'
    && p.evidence.some((e) => e.quote.messageId === message.id) && p.evidence.some((e) => e.quote.messageId !== message.id)
    && !result.rows.some((r) => r.key === p.key));
  const [leaveOut, setLeaveOut] = useState<string[]>([]);
  const rejected = result.rows.filter((r) => !r.yours && decided(r) === 'reject').map((r) => r.key);
  const follow = useMemo(() => (rejected.length ? preview(session, { ...message, skip: rejected }).follow : result.follow), [session, message, result, rejected.join()]);
  const undecided = shown.filter((r) => r.conflict && decided(r) === 'open').length;
  const taking = shown.filter((r) => decided(r) === 'accept' || decided(r) === 'later').length + leaveOut.length;
  const set = (key: string, d: Decision) => setDecisions((s) => ({ ...s, [key]: d }));

  return (
    <section className="review-reply" aria-labelledby="review-h">
      <h2 id="review-h" ref={heading} tabIndex={-1}>Here’s what will change</h2>
      <p>Nothing has changed yet. Read the list, then press the blue button.</p>
      <blockquote>{text}</blockquote>

      {pieces.length > 0 && (
        <details className="matched" open={match.how !== 'numbers'}>
          <summary>{match.unclear ? 'Which question does this answer?' : `${pieces.length} ${pieces.length === 1 ? 'answer' : 'answers'} matched to your questions`}</summary>
          {!copied && <p className="small">You haven’t sent the questions from here, so this uses the ones ticked now.</p>}
          {match.how === 'order' && <p className="small">There were no numbers, so the answers were matched in order. Please check them.</p>}
          <ul>
            {pieces.map((p) => (
              <li key={p.start}>
                <q>{text.slice(p.start, p.end)}</q>
                <label>
                  <span className="sr">Question answered by “{text.slice(p.start, p.end)}”</span>
                  <select value={links[p.start] ?? p.key} onChange={(e) => setLinks((s) => ({ ...s, [p.start]: e.target.value }))}>
                    <option value="">Not an answer to a question</option>
                    {asked.map((q, i) => <option key={q.key} value={q.key}>{i + 1}. {q.text}</option>)}
                  </select>
                </label>
              </li>
            ))}
          </ul>
        </details>
      )}

      {shown.length ? (
        <ul className="changes">
          {shown.map((row) => {
            const d = decided(row);
            const name = title(row.after?.statement ?? row.before?.statement ?? '');
            const option = (value: Decision, label: string) => (
              <button aria-pressed={d === value} aria-label={`${label}: ${name}`} onClick={() => set(row.key, value)}>{label}</button>
            );
            return (
              <li key={row.key} className={d === 'reject' && !row.yours ? 'off' : ''} data-key={row.key}>
                <p className="statement">{name}</p>
                {row.before && !row.conflict && standing(row.before) === standing(row.after) ? <p className="move"><span className={`chip ${row.after?.status}`}>{standing(row.after)}</span> <span className="small">Details updated</span></p> : <p className="move">
                  <span className={`chip ${row.before?.status ?? 'none'}`}>{row.before ? standing(row.before) : 'New'}</span>
                  <span aria-hidden="true">→</span><span className="sr">changes to</span>
                  <span className={`chip ${row.conflict ? 'conflict' : row.after?.status ?? 'none'}`}>{standing(row.after)}</span>
                </p>}
                {row.before && row.after && row.before.statement !== row.after.statement && <p className="small">Was: {title(row.before.statement)}</p>}
                {row.question && <p className="small">You asked: {row.question}</p>}
                <p><q>{row.words}</q></p>
                {row.conflict && <p><strong>Earlier:</strong> {row.conflict.was}. <strong>Now:</strong> {row.conflict.now}. Which is right?</p>}
                {row.yours && <p className="alert">You edited this point. Your version stays unless you change it here.</p>}
                <div className="actions" role="group" aria-label={`Decision for ${name}`}>
                  {row.conflict ? <>{option('later', 'Use the new answer')}{option('earlier', 'Keep the earlier one')}{option('open', 'Decide later')}</>
                    : row.yours ? <>{option('reject', 'Keep my version')}{option('accept', 'Use the client’s')}</>
                    : <button aria-pressed={d === 'reject'} aria-label={`Skip this: ${name}`} onClick={() => set(row.key, d === 'reject' ? 'accept' : 'reject')}>{d === 'reject' ? 'Skipped. Tap to add it' : 'Skip this'}</button>}
                </div>
              </li>
            );
          })}
        </ul>
      ) : <p className={result.unread.length || quiet.length ? 'alert' : ''}>This reply doesn’t change any point. {result.unread.length || quiet.length ? 'Read it yourself before you go on: the app may have missed something.' : 'You can still add it to the conversation.'}</p>}

      {quiet.length > 0 && (
        <div className="aside quiet-ones">
          <h3>Also mentioned, with no change found</h3>
          <p className="small">If the client is cancelling one of these, leave it out here.</p>
          <ul>
            {quiet.map((p) => {
              const out = leaveOut.includes(p.key);
              return <li key={p.key}><span>{title(p.statement)}</span> <button aria-pressed={out} aria-label={`Leave it out: ${title(p.statement)}`} onClick={() => setLeaveOut(out ? leaveOut.filter((k) => k !== p.key) : [...leaveOut, p.key])}>Leave it out</button></li>;
            })}
          </ul>
        </div>
      )}

      {follow.length > 0 && (
        <div className="aside">
          <h3>Because of these changes</h3>
          <ul>{follow.map((f) => <li key={f.key}>{title((f.after ?? f.before)!.statement)}: {f.after ? standing(f.after).toLowerCase() : 'no longer needed'}</li>)}</ul>
        </div>
      )}
      {result.open.length > 0 && (
        <div className="aside">
          <h3>Still open</h3>
          <ul>{result.open.map((o) => <li key={o.key}><q>{o.words}</q> {o.why}. <span className="small">{o.question}</span></li>)}</ul>
        </div>
      )}
      {result.unread.length > 0 && (
        <div className="aside">
          <h3>We couldn’t place this</h3>
          <p className="small">You can sort these words yourself on the next screen.</p>
          <ul>{result.unread.map((u) => <li key={u.id}><q>{u.text}</q></li>)}</ul>
        </div>
      )}

      <div className="row next">
        <button className="primary" onClick={() => { try { sessionStorage.removeItem(KEEP); } catch { /* Nothing was kept. */ } onApply(message, result.rows, Object.fromEntries(result.rows.map((r) => [r.key, decided(r)])), leaveOut); }}>{taking ? `Yes, make ${taking === 1 ? 'this change' : `these ${taking} changes`}` : undecided ? 'Add the reply and decide later' : 'Add the reply without changes'}</button>
        <button onClick={onCancel}>Go back</button>
      </div>
    </section>
  );
}

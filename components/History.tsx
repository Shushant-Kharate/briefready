import { useMemo, useState } from 'react';
import { changeNote, compare, meaningful, moment, standing, trails, type Change, type Entry } from '@/lib/history';
import { title } from '@/lib/plain';
import type { Lang } from '@/lib/types';
import { Draft } from './Output';

function Changes({ items, words = true }: { items: Change[]; words?: boolean }) {
  return (
    <ul className="steps">
      {items.map((c) => (
        <li key={c.key}>
          <strong>{title((c.after ?? c.before)!.statement)}</strong>{' '}
          <span className="small">{!c.before ? standing(c.after) : c.after && standing(c.before) === standing(c.after) && c.before.statement !== c.after.statement ? `Was: ${title(c.before.statement)}` : `${standing(c.before)} → ${standing(c.after)}`}</span>
          {words && c.words && <q>{c.words}</q>}
        </li>
      ))}
    </ul>
  );
}

type Props = { history: Entry[]; estimate?: string; lang: Lang; onEstimate: () => void };

export default function History({ history, estimate, lang, onEstimate }: Props) {
  const last = history.length - 1;
  const sent = history.findIndex((e) => e.id === estimate);
  const [pick, setPick] = useState<{ from?: string; to?: string }>({});
  const indexOf = (id: string | undefined, fallback: number) => {
    const i = history.findIndex((e) => e.id === id);
    return i < 0 ? fallback : i;
  };
  const from = indexOf(pick.from, Math.max(sent, 0));
  const to = indexOf(pick.to, last);
  const difference = useMemo(() => meaningful(compare(history[from].points, history[to].points)), [history, from, to]);
  const back = useMemo(() => trails(history, Math.min(from, to), Math.max(from, to)), [history, from, to]);
  const name = (e: Entry, i: number) => `${i + 1}. ${e.label}${e.at ? `, ${moment(e.at)}` : ''}`;
  const select = (id: 'from' | 'to', label: string, value: number) => (
    <label>
      <span className="small">{label}</span>
      <select value={history[value].id} onChange={(e) => setPick((p) => ({ ...p, [id]: e.target.value }))}>
        {history.map((e, i) => <option key={e.id} value={e.id}>{name(e, i)}</option>)}
      </select>
    </label>
  );

  return (
    <section className="history" id="changes" aria-labelledby="changes-h">
      <h2 id="changes-h">What changed</h2>
      {sent < 0 ? (
        <div className="estimate">
          <p>Did you give the client a price? Press this, and the app will show everything the client changes after it.</p>
          <button className="second" onClick={onEstimate}>I sent my price</button>
        </div>
      ) : (
        <div className="estimate">
          <p>You sent your price {moment(history[sent].at)}. {sent === last ? 'Nothing has changed since.' : `${last - sent} ${last - sent === 1 ? 'step' : 'steps'} since then.`}</p>
          {sent !== last && <button onClick={onEstimate}>I sent a new price</button>}
        </div>
      )}

      {sent >= 0 && sent !== last && (
        <Draft id="note" title="Tell the client what changed" copyLabel="Copy note" share generated={changeNote(history[sent].points, history[last].points, history[sent].at, lang)} rows={12} />
      )}

      {last > 0 && <details className="compare" open={sent >= 0 && sent !== last}>
        <summary>Compare two versions</summary>
        <div className="pair">{select('from', 'From', from)}{select('to', 'To', to)}</div>
        {difference.length ? <Changes items={difference} /> : <p className="small">{from === to ? 'Pick two different versions.' : 'These two versions end up the same.'}</p>}
        {back.length > 0 && (
          <div className="trails">
            <h3>Changed more than once in between</h3>
            {back.map((t) => (
              <div key={t.key}>
                <strong>{title(t.statement)}</strong>
                <ol>{t.steps.map((s, i) => <li key={i}>{s.now}{s.words && <> <q>{s.words}</q></>} <span className="small">{s.label}{s.at ? `, ${moment(s.at)}` : ''}</span></li>)}</ol>
              </div>
            ))}
          </div>
        )}
      </details>}

      <details className="log">
        <summary>Full history ({history.length} {history.length === 1 ? 'step' : 'steps'})</summary>
        <p className="small">Dates show when something was added here, not when the client sent it.</p>
        <ol>
          {history.map((e, i) => (
            <li key={e.id} className={e.kind}>
              <details open={i === last}>
                <summary><strong>{e.label}</strong> <span className="small">{moment(e.at)}{e.changes.length ? ` · ${e.changes.length} ${e.changes.length === 1 ? 'change' : 'changes'}` : ''}</span></summary>
                {e.changes.length ? <Changes items={e.changes} words={e.kind === 'request' || e.kind === 'reply' || e.kind === 'choice'} /> : <p className="small">{e.kind === 'estimate' ? 'You sent your price for this version.' : 'Nothing in the brief changed.'}</p>}
              </details>
            </li>
          )).reverse()}
        </ol>
      </details>
    </section>
  );
}

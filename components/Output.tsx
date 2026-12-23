import { useEffect, useMemo, useState } from 'react';
import { buildBrief, buildMessage, defaultQuestions, questions } from '@/lib/brief';
import type { Point } from '@/lib/types';

/** Generated text the user can edit. Their version stays until they ask for a fresh one. */
function Draft({ id, title, generated, rows, children }: { id: string; title: string; generated: string; rows: number; children?: React.ReactNode }) {
  const [edit, setEdit] = useState<{ text: string; basis: string } | null>(null);
  const [copied, setCopied] = useState<'' | 'yes' | 'no'>('');
  const text = edit?.text ?? generated;
  useEffect(() => setCopied(''), [text]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied('yes');
    } catch {
      setCopied('no');
      (document.getElementById(id) as HTMLTextAreaElement | null)?.select();
    }
  }

  return (
    <section className="output" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`}>{title}</h2>
      {children}
      <label className="sr" htmlFor={id}>{title}</label>
      <textarea id={id} rows={rows} value={text} onChange={(e) => setEdit({ text: e.target.value, basis: generated })} />
      {edit && (
        <p className="alert">
          {edit.basis === generated ? 'Edited by you.' : 'The points have changed since you edited this.'}{' '}
          <button className="quiet" onClick={() => setEdit(null)}>Rebuild from the points</button>
        </p>
      )}
      <div className="row">
        <button className="primary" onClick={copy}>{copied === 'yes' ? 'Copied' : 'Copy'}</button>
        <span role="status" className="small">{copied === 'no' ? 'Copying is blocked here. The text is selected, so press Ctrl+C.' : ''}</span>
      </div>
    </section>
  );
}

export default function Output({ points, session }: { points: Point[]; session: string }) {
  const [format, setFormat] = useState<'text' | 'markdown'>('text');
  const [choice, setChoice] = useState<Record<string, boolean>>({});
  const all = useMemo(() => questions(points), [points]);
  const defaults = defaultQuestions(all);
  const picked = all.filter((q) => choice[q.key] ?? defaults.includes(q.key)).map((q) => q.key);

  return (
    <div className="outputs" key={session}>
      <Draft id="message" title="Message to send" generated={buildMessage(points, picked)} rows={12}>
        {all.length > 0 && (
          <details open>
            <summary>Questions ({picked.length} of {all.length} included)</summary>
            <ul className="questions">
              {all.map((q) => (
                <li key={q.key}>
                  <label className="check">
                    <input type="checkbox" checked={picked.includes(q.key)} onChange={(e) => setChoice((c) => ({ ...c, [q.key]: e.target.checked }))} />
                    <span>{q.text}<small>{q.effect}</small></span>
                  </label>
                </li>
              ))}
            </ul>
          </details>
        )}
      </Draft>
      <Draft id="brief" title="Draft brief" generated={buildBrief(points, format)} rows={24}>
        <div className="row" role="group" aria-label="Brief format">
          <button aria-pressed={format === 'text'} onClick={() => setFormat('text')}>WhatsApp text</button>
          <button aria-pressed={format === 'markdown'} onClick={() => setFormat('markdown')}>Markdown</button>
        </div>
      </Draft>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { asked, buildBrief, buildMessage, type Question } from '@/lib/brief';
import { encodeLink } from '@/lib/link';
import type { Lang, Point } from '@/lib/types';

type DraftProps = { id: string; title: string; generated: string; rows: number; onCopied?: () => void; children?: React.ReactNode };

/** Generated text the user can edit. Their version stays until they ask for a fresh one. */
export function Draft({ id, title, generated, rows, onCopied, children }: DraftProps) {
  const [edit, setEdit] = useState<{ text: string; basis: string } | null>(null);
  const [copied, setCopied] = useState<'' | 'yes' | 'no'>('');
  const text = edit?.text ?? generated;
  useEffect(() => setCopied(''), [text]);

  async function copy() {
    onCopied?.();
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

type Props = {
  points: Point[];
  unread: string[];
  all: Question[];
  picked: string[];
  lang: Lang;
  onPick: (key: string, on: boolean) => void;
  onLang: (lang: Lang) => void;
  onCopied: () => void;
};

/** A page the client can tap answers on. It holds the ticked questions and nothing else. */
function ReplyLink({ url, onCopied }: { url: string; onCopied: () => void }) {
  const [copied, setCopied] = useState<'' | 'yes' | 'no'>('');
  useEffect(() => setCopied(''), [url]);
  async function copy() {
    onCopied();
    try {
      await navigator.clipboard.writeText(url);
      setCopied('yes');
    } catch {
      setCopied('no');
    }
  }
  return (
    <div className="link">
      <h3>Or let the client tap their answers</h3>
      <p className="small">Send this link with your message. The client answers on their phone and sends the answers back on WhatsApp. Then paste them into “Client replied?”. The link holds these questions and nothing else.</p>
      <div className="row">
        <button className="second" onClick={copy}>{copied === 'yes' ? 'Link copied' : 'Copy reply link'}</button>
        <a href={url} target="_blank" rel="noopener">See what the client sees</a>
      </div>
      {copied === 'no' && <><p className="alert">Copying is blocked here. Copy the link below.</p><input readOnly aria-label="Reply link" value={url} onFocus={(e) => e.target.select()} /></>}
    </div>
  );
}

export default function Output({ points, unread, all, picked, lang, onPick, onLang, onCopied }: Props) {
  const [format, setFormat] = useState<'text' | 'markdown'>('text');

  const url = picked.length ? `${window.location.origin}/reply#${encodeLink(asked(points, picked, lang), lang)}` : '';

  return (
    <div className="outputs" id="outputs">
      <div className="stack">
      <Draft id="message" title="Message to send" generated={buildMessage(points, picked, lang)} rows={13} onCopied={onCopied}>
        <div className="row" role="group" aria-label="Message language">
          <button aria-pressed={lang === 'en'} onClick={() => onLang('en')}>English</button>
          <button aria-pressed={lang === 'hi'} onClick={() => onLang('hi')}>Hinglish</button>
        </div>
        {all.length > 0 && (
          <details open>
            <summary>Questions ({picked.length} of {all.length} included)</summary>
            <ul className="questions">
              {all.map((q) => (
                <li key={q.key}>
                  <label className="check">
                    <input type="checkbox" checked={picked.includes(q.key)} onChange={(e) => onPick(q.key, e.target.checked)} />
                    <span>{q.text}<small>{q.effect}</small></span>
                  </label>
                </li>
              ))}
            </ul>
          </details>
        )}
      </Draft>
      {url && <ReplyLink url={url} onCopied={onCopied} />}
      </div>
      <Draft id="brief" title="Draft brief" generated={buildBrief(points, format, unread)} rows={24}>
        <div className="row" role="group" aria-label="Brief format">
          <button aria-pressed={format === 'text'} onClick={() => setFormat('text')}>WhatsApp text</button>
          <button aria-pressed={format === 'markdown'} onClick={() => setFormat('markdown')}>Markdown</button>
        </div>
      </Draft>
    </div>
  );
}

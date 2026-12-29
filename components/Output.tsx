import { useEffect, useState } from 'react';
import { asked, buildBrief, buildMessage, type Question } from '@/lib/brief';
import { encodeLink } from '@/lib/link';
import { withLink } from '@/lib/plain';
import type { Lang, Point } from '@/lib/types';

type DraftProps = {
  id: string;
  title: string;
  generated: string;
  rows: number;
  copyLabel?: string;
  /** What is really copied or shared, such as the message with the answer link under it. */
  finish?: (text: string) => string;
  /** Adds a "Send on WhatsApp" button. */
  share?: boolean;
  /** Already sent once, so sending is no longer the main thing to do. */
  sent?: boolean;
  onCopied?: () => void;
  children?: React.ReactNode;
};

/** Generated text the user can edit. Their version stays until they ask for a fresh one. */
export function Draft({ id, title, generated, rows, copyLabel = 'Copy', finish = (t) => t, share, sent, onCopied, children }: DraftProps) {
  const [edit, setEdit] = useState<{ text: string; basis: string } | null>(null);
  const [copied, setCopied] = useState<'' | 'yes' | 'no'>('');
  const text = edit?.text ?? generated;
  useEffect(() => setCopied(''), [text]);

  async function copy() {
    onCopied?.();
    try {
      await navigator.clipboard.writeText(finish(text));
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
          <button className="quiet" onClick={() => setEdit(null)}>Write it again for me</button>
        </p>
      )}
      <div className="row big">
        {share && <a className={sent ? 'second' : 'primary'} href={`https://wa.me/?text=${encodeURIComponent(finish(text))}`} target="_blank" rel="noopener noreferrer" onClick={onCopied}>Send on WhatsApp</a>}
        <button className={share ? 'second' : 'primary'} onClick={copy}>{copied === 'yes' ? 'Copied' : copyLabel}</button>
      </div>
      <p role="status" className="small">{copied === 'no' ? 'Copying is blocked here. Select the text above and copy it yourself.' : ''}</p>
    </section>
  );
}

type AskProps = {
  points: Point[];
  all: Question[];
  picked: string[];
  lang: Lang;
  onPick: (key: string, on: boolean) => void;
  onLang: (lang: Lang) => void;
  sent: boolean;
  onCopied: () => void;
};

/** The message to the client, with a link where they can tap their answers. */
export function Ask({ points, all, picked, lang, sent, onPick, onLang, onCopied }: AskProps) {
  // The link holds the ticked questions and nothing else.
  const url = picked.length ? `${window.location.origin}/reply#${encodeLink(asked(points, picked, lang), lang)}` : '';
  return (
    <>
      <Draft id="message" title="Message to send" generated={buildMessage(points, picked, lang)} rows={11} copyLabel="Copy message" finish={(t) => withLink(t, url, lang)} share sent={sent} onCopied={onCopied}>
        <div className="row" role="group" aria-label="Message language">
          <button aria-pressed={lang === 'en'} onClick={() => onLang('en')}>English</button>
          <button aria-pressed={lang === 'hi'} onClick={() => onLang('hi')}>Hinglish</button>
        </div>
      </Draft>
      {url && <p>A link goes with the message, so your client can tap answers instead of typing. <a href={url} target="_blank" rel="noopener">See what the client sees</a></p>}
      {all.length > 0 && (
        <details>
          <summary>Change the questions ({picked.length} of {all.length} included)</summary>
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
    </>
  );
}

export function Brief({ points, unread }: { points: Point[]; unread: string[] }) {
  const [format, setFormat] = useState<'text' | 'markdown'>('text');
  return (
    <Draft id="brief" title="Everything in one place" generated={buildBrief(points, format, unread)} rows={16} copyLabel="Copy brief">
      <div className="row" role="group" aria-label="Brief format">
        <button aria-pressed={format === 'text'} onClick={() => setFormat('text')}>For WhatsApp</button>
        <button aria-pressed={format === 'markdown'} onClick={() => setFormat('markdown')}>For documents</button>
      </div>
    </Draft>
  );
}

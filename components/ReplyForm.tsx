'use client';

import { useEffect, useState } from 'react';
import { decodeLink, replyText, type LinkAnswer } from '@/lib/link';

const WORDS = {
  en: {
    title: 'A few questions about your website', lead: 'Tap or type your answers. Skip anything you’re not sure about.', own: 'Your answer', more: 'Add details (optional)',
    ready: 'Your answers', empty: 'Your answers will appear here.', send: 'Send on WhatsApp', copy: 'Copy answers', copied: 'Copied',
    note: 'WhatsApp opens with your answers filled in. Choose the person who sent you this link, then press send. This page doesn’t send or store your answers anywhere else.',
    manual: 'Copying is blocked here. Select the text above and copy it.', count: (n: number, all: number) => `${n} of ${all} answered`,
  },
  hi: {
    title: 'Aapki website ke baare mein kuch sawaal', lead: 'Tap karke ya likhkar jawab dein. Jo pakka nahi hai use chhod dein.', own: 'Aapka jawab', more: 'Aur kuch batana ho to (optional)',
    ready: 'Aapke jawab', empty: 'Aapke jawab yahan dikhenge.', send: 'WhatsApp par bhejein', copy: 'Jawab copy karein', copied: 'Copy ho gaya',
    note: 'WhatsApp aapke jawab ke saath khulega. Jisne yeh link bheja hai unhe chunein aur send dabayein. Yeh page aapke jawab kahin aur nahi bhejta.',
    manual: 'Yahan copy nahi ho raha. Upar ka text select karke copy karein.', count: (n: number, all: number) => `${all} mein se ${n} ke jawab diye`,
  },
};

export default function ReplyForm() {
  const [hash, setHash] = useState<string | null>(null);
  const [answers, setAnswers] = useState<LinkAnswer[]>([]);
  const [copied, setCopied] = useState<'' | 'yes' | 'no'>('');
  const saved = `briefready-answers-${hash?.slice(-24)}`;

  useEffect(() => {
    const load = () => {
      const next = window.location.hash;
      setHash(next);
      try {
        const old = JSON.parse(sessionStorage.getItem(`briefready-answers-${next.slice(-24)}`) ?? '[]');
        setAnswers(Array.isArray(old) ? old.map((a) => ({ option: typeof a?.option === 'string' ? a.option : undefined, text: typeof a?.text === 'string' ? a.text : undefined })) : []);
      } catch {
        setAnswers([]);
      }
    };
    load();
    window.addEventListener('hashchange', load);
    return () => window.removeEventListener('hashchange', load);
  }, []);

  if (hash === null) return null;
  const link = decodeLink(hash);
  if (!link) {
    return (
      <main className="page">
        <h1>This link is incomplete</h1>
        <p>Part of it may have been cut off when it was sent. Ask the person who sent it to share it again, or just reply to their message.</p>
      </main>
    );
  }
  const { lang, questions } = link;
  const w = WORDS[lang];
  const mine = questions.map((_, i) => answers[i] ?? {});
  const text = replyText(mine);
  const done = mine.filter((a) => a.option || a.text?.trim()).length;

  function set(i: number, patch: LinkAnswer) {
    const next = mine.map((a, k) => (k === i ? { ...a, ...patch } : a));
    setAnswers(next);
    setCopied('');
    try {
      sessionStorage.setItem(saved, JSON.stringify(next));
    } catch {
      /* The page still works without it. */
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied('yes');
    } catch {
      setCopied('no');
    }
  }

  return (
    <main className="page answer" lang={lang === 'hi' ? 'hi-Latn' : 'en'}>
      <h1>{w.title}</h1>
      <p>{w.lead}</p>
      <ol>
        {questions.map((q, i) => (
          <li key={i}>
            <p className="statement" id={`q${i}`}>{i + 1}. {q.text}</p>
            {q.options.length > 0 && (
              <div className="taps" role="group" aria-labelledby={`q${i}`}>
                {q.options.map((o) => (
                  <button key={o} aria-pressed={mine[i].option === o} onClick={() => set(i, { option: mine[i].option === o ? undefined : o })}>{o}</button>
                ))}
              </div>
            )}
            <input aria-label={`${i + 1}. ${q.options.length ? w.more : w.own}`} placeholder={q.options.length ? w.more : w.own} maxLength={300} value={mine[i].text ?? ''} onChange={(e) => set(i, { text: e.target.value })} />
          </li>
        ))}
      </ol>
      <section className="send" aria-labelledby="send-h">
        <h2 id="send-h">{w.ready}</h2>
        <p className="small" role="status">{w.count(done, questions.length)}</p>
        <blockquote>{text || w.empty}</blockquote>
        <div className="row">
          {done > 0 && <a className="primary" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">{w.send}</a>}
          <button disabled={!done} onClick={copy}>{copied === 'yes' ? w.copied : w.copy}</button>
        </div>
        {copied === 'no' && <p className="alert">{w.manual}</p>}
        <p className="small">{w.note}</p>
      </section>
    </main>
  );
}

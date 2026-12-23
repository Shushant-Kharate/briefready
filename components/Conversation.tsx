import { useState } from 'react';
import { MAX_CHARS } from '@/lib/schema';
import type { Message, Point, Sentence } from '@/lib/types';

type Props = {
  messages: Message[];
  sentences: Sentence[];
  points: Point[];
  selected: string | null;
  onSelect: (key: string) => void;
  onReply?: (text: string) => void;
  onSort: (text: string) => void;
  sorted: string[];
  sample?: string;
};

type Mark = { start: number; end: number; point: Point };

function marksFor(message: Message, points: Point[]): Mark[] {
  const all = points
    .flatMap((point) => point.evidence.map((e) => ({ ...e.quote, point })))
    .filter((q) => q.messageId === message.id)
    .sort((a, b) => a.start - b.start || b.end - a.end);
  const out: Mark[] = [];
  for (const m of all) if (!out.length || m.start >= out[out.length - 1].end) out.push(m);
  return out;
}

const tone = (p: Point) => (p.tag === 'Conflict' ? 'conflict' : p.status);
const label = { confirmed: 'confirmed', unclear: 'unclear', missing: 'missing', excluded: 'out of scope', conflict: 'conflict' };

export default function Conversation({ messages, sentences, points, selected, onSelect, onReply, onSort, sorted, sample }: Props) {
  const [reply, setReply] = useState('');
  const used = new Set(points.flatMap((p) => p.evidence.map((e) => e.quote.sentenceId)));
  const unread = sentences.filter((s) => !used.has(s.id) && !sorted.includes(s.text));

  return (
    <section className="chat" aria-label="Client’s messages">
      {messages.map((message, i) => {
        const parts: React.ReactNode[] = [];
        let from = 0;
        for (const m of marksFor(message, points)) {
          const t = tone(m.point);
          parts.push(message.text.slice(from, m.start));
          parts.push(
            <mark key={m.start} role="button" tabIndex={0} className={`${t}${selected === m.point.key ? ' on' : ''}`}
              title={`${label[t]}: ${m.point.statement}`} aria-label={`${message.text.slice(m.start, m.end)}, ${label[t]}`}
              onClick={() => onSelect(m.point.key)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(m.point.key); } }}>
              {message.text.slice(m.start, m.end)}
            </mark>,
          );
          from = m.end;
        }
        parts.push(message.text.slice(from));
        return (
          <div key={message.id} className="bubble">
            <span className="who">{i === 0 ? 'Client’s request' : `Client’s reply ${i}`}</span>
            <p>{parts}</p>
          </div>
        );
      })}

      {unread.length > 0 && (
        <details className="unread">
          <summary>{unread.length} {unread.length === 1 ? 'sentence' : 'sentences'} not sorted</summary>
          <p className="small">The rules found nothing to list here. If one matters, add it yourself.</p>
          <ul>
            {unread.map((s) => <li key={s.id}><span>{s.text}</span><button onClick={() => onSort(s.text)}>Add to Unclear</button></li>)}
          </ul>
        </details>
      )}

      {onReply ? (
        <form className="reply" onSubmit={(e) => { e.preventDefault(); if (reply.trim()) { onReply(reply.trim()); setReply(''); } }}>
          <label htmlFor="reply">Client replied?</label>
          <textarea id="reply" rows={3} maxLength={MAX_CHARS} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Paste the reply to update the lists" />
          <div className="row">
            <button className="second" disabled={!reply.trim()}>Add reply</button>
            {sample && !reply && <button type="button" className="quiet" onClick={() => setReply(sample)}>Use the example reply</button>}
          </div>
        </form>
      ) : <p className="small">This brief has reached its limit of messages.</p>}
    </section>
  );
}

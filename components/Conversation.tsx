import { MAX_CHARS } from '@/lib/schema';
import { moment } from '@/lib/history';
import type { Message, Point } from '@/lib/types';

type Props = {
  messages: Message[];
  points: Point[];
  selected: string | null;
  onSelect: (key: string) => void;
  reply: string;
  setReply: (text: string) => void;
  onReview?: () => void;
  onRestore: (message: Message) => void;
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

export default function Conversation({ messages, points, selected, onSelect, reply, setReply, onReview, onRestore, sample }: Props) {
  const over = reply.length > MAX_CHARS;
  const repeat = reply.trim() !== '' && messages.some((m) => m.text === reply.trim());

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
            <span className="who">{i === 0 ? 'Client’s request' : `Client’s reply ${i}`}{message.at ? `, added ${moment(message.at)}` : ''}</span>
            <p>{parts}</p>
            {!!message.skip?.length && (
              <p className="small">You rejected {message.skip.length} {message.skip.length === 1 ? 'change' : 'changes'} from this message. <button className="quiet" onClick={() => onRestore(message)}>Bring back</button></p>
            )}
          </div>
        );
      })}

      {onReview ? (
        <form className="reply" onSubmit={(e) => { e.preventDefault(); if (reply.trim() && !over) onReview(); }}>
          <label htmlFor="reply">Client replied?</label>
          <textarea id="reply" rows={3} value={reply} aria-invalid={over} onChange={(e) => setReply(e.target.value)} placeholder="Paste the reply. Short ones like “1 yes, 2 PDF” work too" />
          {over && <p className="alert">This reply is over {MAX_CHARS.toLocaleString('en-IN')} characters. Shorten it first.</p>}
          {repeat && <p className="alert">You’ve already added a message with exactly these words.</p>}
          <div className="row">
            <button className="second" disabled={!reply.trim() || over}>Preview changes</button>
            {sample && !reply && <button type="button" className="quiet" onClick={() => setReply(sample)}>Use the example reply</button>}
          </div>
        </form>
      ) : <p className="small">This brief has reached its limit of messages.</p>}
    </section>
  );
}

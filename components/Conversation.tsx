import { moment } from '@/lib/history';
import { title } from '@/lib/plain';
import { MAX_CHARS } from '@/lib/schema';
import type { Message, Point } from '@/lib/types';

type Props = {
  messages: Message[];
  points: Point[];
  selected: string | null;
  onSelect: (key: string) => void;
  onRestore: (message: Message) => void;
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
const label = { confirmed: 'client wants this', unclear: 'not sure yet', missing: 'still to ask', excluded: 'not in this version', conflict: 'two different answers' };

/** The client's words, coloured by what became of them. */
export default function Conversation({ messages, points, selected, onSelect, onRestore }: Props) {
  const bubbles = messages.map((message, i) => {
        const parts: React.ReactNode[] = [];
        let from = 0;
        for (const m of marksFor(message, points)) {
          const t = tone(m.point);
          parts.push(message.text.slice(from, m.start));
          parts.push(
            <mark key={m.start} role="button" tabIndex={0} className={`${t}${selected === m.point.key ? ' on' : ''}`}
              title={`${title(m.point.statement)}: ${label[t]}`} aria-label={`${message.text.slice(m.start, m.end)}, ${label[t]}`}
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
            <span className="who">{i === 0 ? 'Client’s message' : `Client’s reply ${i}`}{message.at ? `, added ${moment(message.at)}` : ''}</span>
            <p>{parts}</p>
            {!!message.skip?.length && (
              <p className="small">You skipped {message.skip.length} {message.skip.length === 1 ? 'change' : 'changes'} from this message. <button className="quiet" onClick={() => onRestore(message)}>Bring back</button></p>
            )}
          </div>
        );
      });
  // After a reply the newest message is what matters. The rest are one tap away.
  return (
    <section className="chat" aria-label="Client’s messages">
      {bubbles.length > 1 && (
        <details>
          <summary>Earlier messages ({bubbles.length - 1})</summary>
          <div className="earlier">{bubbles.slice(0, -1)}</div>
        </details>
      )}
      {bubbles[bubbles.length - 1]}
    </section>
  );
}

type ReplyProps = { messages: Message[]; reply: string; setReply: (text: string) => void; onReview?: () => void; sample?: string };

export function ReplyBox({ messages, reply, setReply, onReview, sample }: ReplyProps) {
  const over = reply.length > MAX_CHARS;
  const repeat = reply.trim() !== '' && messages.some((m) => m.text === reply.trim());
  if (!onReview) return <p>This brief has reached its limit of messages.</p>;
  return (
    <form className="reply" onSubmit={(e) => { e.preventDefault(); if (reply.trim() && !over) onReview(); }}>
      <label htmlFor="reply">Client’s reply</label>
      <textarea id="reply" rows={6} value={reply} aria-invalid={over} onChange={(e) => setReply(e.target.value)} placeholder="Copy the reply from WhatsApp and paste it here. Short ones like “1 yes, 2 PDF” work too." />
      {over && <p className="alert">This reply is over {MAX_CHARS.toLocaleString('en-IN')} characters. Shorten it first.</p>}
      {repeat && <p className="alert">You’ve already added a message with exactly these words.</p>}
      <div className="row">
        <button className="primary" disabled={!reply.trim() || over}>See what changes</button>
        {sample && !reply && <button type="button" className="quiet" onClick={() => setReply(sample)}>Use the example reply</button>}
      </div>
      <p className="small">Nothing changes until you say so.</p>
    </form>
  );
}

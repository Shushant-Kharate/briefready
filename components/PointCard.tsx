import { useEffect, useState } from 'react';
import { quoteId, spoken } from '@/lib/analyze';
import type { SinceEstimate } from '@/lib/history';
import { title, why } from '@/lib/plain';
import type { Override, Point, Status } from '@/lib/types';

type Props = {
  point: Point;
  selected: boolean;
  touched: boolean;
  since?: SinceEstimate;
  onChange: (patch: Partial<Override>) => void;
  onReset: () => void;
};

/** One line until it is tapped. Only choices the user has to make are always in view. */
export default function PointCard({ point, selected, touched, since, onChange, onReset }: Props) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  useEffect(() => { if (selected) setOpen(true); }, [selected]);

  const name = title(point.statement);
  const words = spoken(point);
  const extra = words && !name.toLowerCase().includes(words.toLowerCase()) ? words : undefined;
  const canAgree = point.tag !== 'Agreed' && point.tag !== 'Conflict' && (point.category === 'date' || point.category === 'budget');

  return (
    <li id={`point-${point.key}`} className={`point${selected ? ' on' : ''}${point.tag === 'Conflict' ? ' clash' : ''}`}>
      {editing === null ? (
        <button className="line" aria-expanded={open} onClick={(e) => { if (e.detail < 2) setOpen(!open); }}>
          <span className="statement">{name}</span>
          <span className="more" aria-hidden="true">{open ? 'Close' : 'Edit'}</span>
        </button>
      ) : (
        <form className="add" onSubmit={(e) => { e.preventDefault(); if (editing.trim() && editing.trim() !== name) onChange({ statement: editing.trim() }); setEditing(null); }}>
          <label className="sr" htmlFor={`edit-${point.key}`}>Edit point</label>
          <input id={`edit-${point.key}`} autoFocus maxLength={200} value={editing} onChange={(e) => setEditing(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setEditing(null)} />
          <button>Save</button>
        </form>
      )}
      {(since === 'new' || since === 'changed') && <p className="small"><span className={`since ${since}`}>{since === 'new' ? 'New since your price' : 'Changed since your price'}</span></p>}

      {point.conflict ? (
        <>
          <p className="small">The client said two different things. Which one is right?</p>
          <div className="sides">
            {point.conflict.map((e, i) => (
              <div key={quoteId(e)}>
                <span className="small">{i === 0 ? 'Earlier' : 'Later'}</span>
                <q>{e.clause}</q>
                {e.answers && <span className="small">You asked: {e.answers}</span>}
                <span className="small">{e.firmness === 'excluded' ? 'Leave it out of this version' : point.category === 'feature' && !e.value ? 'Include it' : e.statement}</span>
                <button aria-label={`Use this: ${e.clause}`} onClick={() => onChange({ chosen: quoteId(e), status: undefined })}>Use this</button>
              </div>
            ))}
          </div>
        </>
      ) : extra ? <q className="said">{extra}</q> : null}

      {canAgree && <button className="second" onClick={() => onChange({ agreed: true })}>I agree to this {point.category === 'date' ? 'date' : 'amount'}</button>}
      {point.tag === 'Agreed' && <p className="small">You agreed to this</p>}
      {point.newEvidence && <p className="alert">A newer message mentions this. Your edit was kept. <button className="quiet" onClick={onReset}>Use the client’s version</button></p>}

      {open && editing === null && (
        <div className="tools">
          <p className="small">{why(point.reason)}{point.source === 'ai' ? '. Found by Gemini, checked against the message' : ''}{point.edited ? '. Edited by you' : ''}</p>
          <div className="actions">
            <label>
              <span className="sr">Move “{name}” to</span>
              <select value={point.status} onChange={(e) => onChange({ status: e.target.value as Status, agreed: false })}>
                <option value="confirmed">Client wants this</option>
                <option value="unclear">Not sure yet</option>
                <option value="missing">Still to ask</option>
                <option value="excluded">Not in this version</option>
              </select>
            </label>
            <button aria-label={`Rename “${name}”`} onClick={() => setEditing(name)}>Rename</button>
            <button aria-label={`Remove “${name}”`} onClick={() => onChange({ removed: true })}>Remove</button>
            {touched && !point.newEvidence && !point.added && <button className="quiet" onClick={onReset}>Undo changes</button>}
          </div>
        </div>
      )}
    </li>
  );
}

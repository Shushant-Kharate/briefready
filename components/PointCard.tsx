import { useState } from 'react';
import { quoteId, spoken } from '@/lib/analyze';
import type { SinceEstimate } from '@/lib/history';
import type { Override, Point, Status } from '@/lib/types';

type Props = {
  point: Point;
  selected: boolean;
  touched: boolean;
  since?: SinceEstimate;
  onSelect: () => void;
  onChange: (patch: Partial<Override>) => void;
  onReset: () => void;
};

export default function PointCard({ point, selected, touched, since, onSelect, onChange, onReset }: Props) {
  const [editing, setEditing] = useState<string | null>(null);
  const words = spoken(point);
  const canAgree = point.tag !== 'Agreed' && point.tag !== 'Conflict' && (point.category === 'date' || point.category === 'budget');

  return (
    <li id={`point-${point.key}`} className={`point${selected ? ' on' : ''}${point.tag === 'Conflict' ? ' clash' : ''}`}>
      {editing === null ? (
        <p className="statement">{point.statement}</p>
      ) : (
        <form className="add" onSubmit={(e) => { e.preventDefault(); if (editing.trim()) onChange({ statement: editing.trim() }); setEditing(null); }}>
          <label className="sr" htmlFor={`edit-${point.key}`}>Edit point</label>
          <input id={`edit-${point.key}`} autoFocus maxLength={200} value={editing} onChange={(e) => setEditing(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setEditing(null)} />
          <button>Save</button>
        </form>
      )}

      {point.conflict ? (
        <div className="sides">
          {point.conflict.map((e, i) => (
            <div key={quoteId(e)}>
              <span className="small">{i === 0 ? 'Earlier' : 'Later'}</span>
              <q>{e.clause}</q>
              <span className="small">{e.firmness === 'excluded' ? 'Client said no' : point.category === 'feature' && !e.value ? 'Client asked for it' : e.statement}</span>
              <button aria-label={`Use this: ${e.clause}`} onClick={() => onChange({ chosen: quoteId(e), status: undefined })}>Use this</button>
            </div>
          ))}
        </div>
      ) : words ? (
        <button className="quote" onClick={onSelect} aria-label={`Show in message: ${words}`}><q>{words}</q></button>
      ) : null}

      <p className="small">{since && <span className={`since ${since}`}>{{ new: 'New since the estimate', changed: 'Changed since the estimate', same: 'In the estimate' }[since]}</span>}<span className="tag">{point.tag}</span> {point.reason}{point.source === 'ai' ? '. Found by Gemini, checked against the message' : ''}{point.edited ? '. Edited by you' : ''}</p>
      {point.newEvidence && <p className="alert">A newer message mentions this. Your edit was kept. <button className="quiet" onClick={onReset}>Use the client’s version</button></p>}

      <div className="actions">
        {canAgree && <button onClick={() => onChange({ agreed: true })}>I accept this {point.category === 'date' ? 'date' : 'amount'}</button>}
        <label>
          <span className="sr">Move “{point.statement}” to</span>
          <select value={point.status} onChange={(e) => onChange({ status: e.target.value as Status, agreed: false })}>
            <option value="confirmed">Confirmed</option>
            <option value="unclear">Unclear</option>
            <option value="missing">Missing</option>
            <option value="excluded">Out of scope</option>
          </select>
        </label>
        <button className="quiet" aria-label={`Edit “${point.statement}”`} onClick={() => setEditing(point.statement)}>Edit</button>
        <button className="quiet" aria-label={`Remove “${point.statement}”`} onClick={() => onChange({ removed: true })}>Remove</button>
        {touched && !point.newEvidence && !point.added && <button className="quiet" onClick={onReset}>Undo changes</button>}
      </div>
    </li>
  );
}

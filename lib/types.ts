export type Message = { id: string; text: string };

export type Sentence = {
  id: string;
  messageId: string;
  /** Position of the sentence inside its message. */
  start: number;
  end: number;
  text: string;
};

/** How firmly a clause says something. Decided by code, never by the model. */
export type Firmness = 'requested' | 'conditional' | 'question' | 'excluded';

export type Category = 'feature' | 'decision' | 'style' | 'date' | 'budget' | 'dependency';

/** What a proposer (the rules or the model) is allowed to say. */
export type Claim = {
  category: Category;
  key: string;
  statement: string;
  sentenceId: string;
  excerpt: string;
  /** Position of the excerpt inside the sentence, when the proposer knows it. */
  at?: number;
  /** Comparable value, such as "friday", used to spot conflicts. */
  value?: string;
  source: 'rules' | 'ai';
};

export type Quote = { messageId: string; sentenceId: string; start: number; end: number; text: string };

export type Evidence = {
  quote: Quote;
  /** The client's whole clause around the quote, such as "Skip ordering for now". */
  clause: string;
  firmness: Firmness;
  reason: string;
  statement: string;
  value?: string;
  source: 'rules' | 'ai';
};

export type Status = 'confirmed' | 'unclear' | 'missing' | 'excluded';

export type Tag =
  | 'Requested'
  | 'Conditional'
  | 'Question'
  | 'Vague'
  | 'Excluded'
  | 'Client asks'
  | 'Client says fixed'
  | 'Client to provide'
  | 'Conflict'
  | 'Agreed'
  | 'Not mentioned'
  | 'Added by you';

export type Point = {
  key: string;
  category: Category;
  statement: string;
  status: Status;
  tag: Tag;
  reason: string;
  evidence: Evidence[];
  /** Two pieces of evidence that disagree. The user has to choose. */
  conflict?: [Evidence, Evidence];
  question?: string;
  effect?: string;
  priority: number;
  edited?: boolean;
  added?: boolean;
  /** A later message touched a point the user had already edited. */
  newEvidence?: boolean;
  source: 'rules' | 'ai' | 'user' | 'checklist';
};

export type Override = {
  status?: Status;
  statement?: string;
  agreed?: boolean;
  removed?: boolean;
  /** Which side of a conflict the user picked, stored as the quote it came from. */
  chosen?: string;
  /** Amount of evidence the user had seen when they made this change. */
  seen: number;
};

export type AddedPoint = { key: string; statement: string; status: Status };

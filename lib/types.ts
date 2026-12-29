/** What a plain "yes" or "no" to a question means. "Can I leave ordering for later?" + "yes" = out. */
export type Outcome = 'in' | 'out' | 'fixed' | 'flexible' | 'earlier' | 'later' | 'has' | 'none';

/** A question as it was sent to the client. */
export type Asked = {
  key: string;
  text: string;
  category: Category;
  /** The work or value the question is about, such as "Take orders on the site" or "Friday". */
  statement: string;
  value?: string;
  yes?: Outcome;
  no?: Outcome;
  /** The two sides of a conflict the question asks about. */
  sides?: [Side, Side];
};

export type Side = { firmness: Firmness; statement: string; value?: string };

/** The part of a reply that answers one question. Positions are inside the message. */
export type Answer = Asked & { start: number; end: number };

export type Message = {
  id: string;
  text: string;
  /** When the message was added to the app, not when the client sent it. */
  at?: string;
  answers?: Answer[];
  /** Extra sentence starts, so "1 yes, 2 no" is read as two answers. */
  cuts?: number[];
  /** Topics the user rejected from this message. */
  skip?: string[];
};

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
  /** The words are a "no" but the point is a fact, such as "I don't have a domain". */
  open?: string;
  /** A fault the client reports. Asking "can you fix it?" is still asking for the fix. Rules only. */
  sure?: boolean;
  source: 'rules' | 'ai';
};

export type Quote = { messageId: string; sentenceId: string; start: number; end: number; text: string };

export type Evidence = {
  /** "Keep it after all": the client settles their own change of mind. */
  final?: boolean;
  quote: Quote;
  /** The client's whole clause around the quote, such as "Skip ordering for now". */
  clause: string;
  firmness: Firmness;
  reason: string;
  statement: string;
  value?: string;
  /** The question these words answered. A direct answer settles what came before it. */
  answers?: string;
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
  | 'Answered'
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
  /** The same question in Hinglish. */
  questionHi?: string;
  yes?: Outcome;
  no?: Outcome;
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

/** Words in the client's message that no rule could place. */
/** `likely` is false for background such as "we started in 2019": kept in view, but folded away. */
export type Unread = { id: string; messageId: string; start: number; end: number; text: string; likely: boolean };

export type Lang = 'en' | 'hi';

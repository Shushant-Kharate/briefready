import { DECISIONS } from './catalog';
import { isHedged } from './text';
import type { Answer, Asked, Category, Firmness, Outcome } from './types';
import { read } from './words';

/** After a number, these make it a quantity or a date and not the number of a question. */
const UNIT =
  /^(?:pages?|pagers?|days?|din|weeks?|hafte|months?|mahine|years?|saal|hours?|rounds?|revisions?|photos?|images?|videos?|items?|products?|sections?|people|log|rooms?|branches|k|hazaar|thousand|lakhs?|rupees|rs|inr|am|pm|baje|tareekh|st|nd|rd|th|jan\w*|feb\w*|mar(?:ch)?|apr\w*|may|june?|july?|aug\w*|sep\w*|oct\w*|nov\w*|dec\w*|to|se|or|ya|and|percent)\b|^[%\-–/:]?\d/i;

const LABEL = /(^|[\n,;.!?]\s*|\s)(?:(?:q|que|question|ans|answer)\.?\s*)?\(?(\d{1,2})(\s*[.):=]+\s*|\s*[-–]\s+|\s+)(?=\S)/gi;

type Piece = { n: number; start: number; end: number };

/** Finds "1 yes, 2 PDF, 3 no" in a reply. Positions are in the original text. */
function numbered(original: string, count: number): Piece[] {
  const reading = read(original);
  const text = reading.text;
  const found: { n: number; at: number; from: number; firm: boolean; unit: boolean }[] = [];
  LABEL.lastIndex = 0;
  for (let m = LABEL.exec(text); m; m = LABEL.exec(text)) {
    const at = m.index + m[1].length;
    const from = m.index + m[0].length;
    LABEL.lastIndex = from - (/\s$/.test(m[0]) ? 1 : 0);
    const n = Number(m[2]);
    if (n < 1 || n > count) continue;
    const separated = m[1] !== ' ' || at === 0;
    found.push({ n, at, from, firm: /[.):=]/.test(m[3]) && separated, unit: UNIT.test(text.slice(from)) });
  }
  const kept: typeof found = [];
  // With clear labels such as "1." and "2.", a bare number is part of an answer.
  const labels = found.filter((f) => f.firm).length > 1 ? found.filter((f) => f.firm) : found;
  labels.forEach((f, i) => {
    const previous = kept[kept.length - 1]?.n ?? 0;
    if (f.n <= previous) return;
    const fills = f.n === previous + 1 && labels.slice(i + 1).some((x) => x.n === f.n + 1 && !x.unit);
    const last = kept.length > 1 && f.n === count && f.n === previous + 1;
    if (f.unit && !f.firm && !fills && !last) return;
    // With no comma or line break before it, a number only counts if it is the next one.
    if (!/(?:^|[\n,;.!?]\s*)$/.test(text.slice(0, f.at)) && f.n !== previous + 1) return;
    if (!kept.length && !f.firm && !/(?:^|[\n,;.!?:]\s*)$/.test(text.slice(0, f.at))) return;
    kept.push(f);
  });
  return kept.map((f, i) => {
    let end = kept[i + 1]?.at ?? text.length;
    // Only the first sentence is the answer. What follows is read as a normal message.
    const stop = text.slice(f.from, end).search(/\n|[.!?](?=\s)/);
    if (stop > 0) end = f.from + stop;
    const [start] = reading.source(f.from, f.from + 1);
    const [, last] = reading.source(f.from, Math.max(f.from + 1, end));
    return { n: f.n, ...trim(original, start, last) };
  });
}

function trim(text: string, start: number, end: number) {
  while (start < end && /[\s,;]/.test(text[start])) start += 1;
  while (end > start && /[\s,;.]/.test(text[end - 1])) end -= 1;
  return { start, end };
}

export type Match = {
  answers: Answer[];
  /** How sure the match is. "order" means there were no numbers, only the same count of short answers. */
  how: 'numbers' | 'order' | 'only' | 'none';
  /** A bare "yes" or "ok" with several questions open. The user has to say which one. */
  unclear?: string;
};

const YES = /^\W*(?:yes+|yeah|yep|yup|ya|y|haan(?: ji)?|han|ha|ji(?: haan)?|sure|ok(?:ay)?|correct|right|sahi(?: hai)?|theek(?: hai)?|bilkul|of course|definitely|absolutely|zaroor|done|agreed)\b/i;
const NO = /^\W*(?:no+|nope|nah|n|nahi|na|not (?:really|now|yet|needed|required)|bilkul nahi|never)\b/i;

export function matchAnswers(text: string, asked: Asked[]): Match {
  if (!asked.length || !text.trim()) return { answers: [], how: 'none' };
  const pieces = numbered(text, asked.length);
  if (pieces.length) return { answers: pieces.filter((p) => p.end > p.start).map((p) => ({ ...asked[p.n - 1], start: p.start, end: p.end })), how: 'numbers' };

  const short = (s: string) => s.trim().split(/\s+/).length <= 8;
  if (asked.length === 1) {
    const plain = read(text).text.trim();
    const stop = text.search(/\n|[.!?](?=\s)/);
    const first = trim(text, 0, stop > 0 ? stop : text.length);
    if (YES.test(plain) || NO.test(plain) || short(text)) return { answers: [{ ...asked[0], ...first }], how: 'only' };
    return { answers: [], how: 'none' };
  }
  for (const separator of [/\n+/g, /[,;]\s*/g]) {
    const parts: { start: number; end: number }[] = [];
    let from = 0;
    for (const m of text.matchAll(separator)) {
      parts.push({ start: from, end: m.index });
      from = m.index + m[0].length;
    }
    parts.push({ start: from, end: text.length });
    const real = parts.map((p) => trim(text, p.start, p.end)).filter((p) => p.end > p.start);
    if (real.length === asked.length && real.every((p) => short(text.slice(p.start, p.end)))) {
      return { answers: real.map((p, i) => ({ ...asked[i], ...p })), how: 'order' };
    }
  }
  const words = read(text).text.replace(/[^\p{L}\s]/gu, ' ').trim();
  if ((YES.test(words) || NO.test(words)) && words.split(/\s+/).length <= 3) return { answers: [], how: 'none', unclear: text.trim() };
  return { answers: [], how: 'none' };
}

/** Where a reply has to be split so one answer's "no" can't reach the next one. */
export function cutsFor(text: string, answers: Answer[]): number[] {
  const cuts = new Set<number>();
  for (const a of answers) {
    cuts.add(a.start);
    cuts.add(a.end);
    // "No, on the page": the "no" answers the question and the rest is a request.
    const lead = text.slice(a.start, a.end).match(/^\s*[\p{L}\p{M}]+(?: (?:ji|hai|है|जी))?\s*[,;.–-]\s*/u);
    if (lead) {
      const word = read(lead[0]).text;
      if (YES.test(word) || NO.test(word)) cuts.add(a.start + lead[0].length);
    }
  }
  return [...cuts].filter((c) => c > 0 && c < text.length).sort((a, b) => a - b);
}

export type Meaning =
  | { kind: 'settled'; key: string; category: Category; firmness: Firmness; statement: string; value?: string; reason: string; overlap?: [number, number] }
  /** The words don't decide it. The question stays open. */
  | { kind: 'open'; why: string }
  /** Nothing special. The normal rules read these words. */
  | { kind: 'read' };

/** Vague words turn into one of the fixed decisions once they are answered. */
export const TARGET: Record<string, string> = { 'vague-style': 'design', 'vague-time': 'deadline', 'vague-cost': 'budget', 'vague-size': 'features' };

const OUT = /\b(?:skip|leave|later|not needed|not required|not now|no need|drop|remove|rehne|baad mein|abhi nahi|nahi chahiye|zaroorat nahi)\b/i;
const IN = /\b(?:need it|needed|include|add it|add|want it|must have|from day one|chahiye|zaroori|rakho|daalo|karo|kar do)\b/i;
const FIRST = /^\W*(?:the )?(?:first|1st|former|pehla|pehla wala|option (?:1|a|one))(?: (?:one|option|wala))?\W*$/i;
const SECOND = /^\W*(?:the )?(?:second|2nd|latter|doosra|doosra wala|option (?:2|b|two))(?: (?:one|option|wala))?\W*$/i;

/** Works out what one answer means for the question it belongs to. `has` lists the topics the rules already found in it. */
export function understand(answer: Answer, raw: string, has: Set<string>): Meaning {
  const text = read(raw).text.trim();
  const key = TARGET[answer.key] ?? answer.key;
  const decision = DECISIONS.find((d) => d.key === key);
  const settled = (firmness: Firmness, statement: string, reason: string, value?: string, overlap?: [number, number]): Meaning =>
    ({ kind: 'settled', key, category: decision ? (key === 'deadline' ? 'date' : key === 'budget' ? 'budget' : 'decision') : answer.category, firmness, statement, value, reason, overlap });

  const yes = YES.test(text);
  const no = !yes && NO.test(text);
  if (isHedged(raw) || /^\W*(?:i )?(?:dont|don't|do not) know\b|^\W*not sure\b/i.test(text)) return { kind: 'open', why: 'The answer is not firm yet' };

  // A question with named options: "PDF", "the second one".
  const choices = decision?.choices;
  if (choices) {
    if (FIRST.test(text)) return settled('requested', choices[0].statement, 'The client picked the first option', choices[0].value);
    if (SECOND.test(text)) return settled('requested', choices[1].statement, 'The client picked the second option', choices[1].value);
    const said = choices.map((c) => ({ c, m: text.match(c.say) })).filter((x) => x.m);
    // "No PDF, on the page": skip an option that is refused.
    const wanted = said.filter((x) => !/\b(?:no|not|nahi)\s+(?:a |the )?$/i.test(text.slice(0, x.m!.index)));
    if (wanted.length === 1) {
      const m = wanted[0].m!;
      return settled('requested', wanted[0].c.statement, 'The client picked this option', wanted[0].c.value, read(raw).source(m.index!, m.index! + m[0].length));
    }
    if (wanted.length > 1) return { kind: 'open', why: 'The answer names more than one option' };
    if (yes || no) return { kind: 'open', why: `“${raw.trim()}” doesn’t say which option` };
  }

  let outcome: Outcome | undefined = yes ? answer.yes : no ? answer.no : undefined;
  if (answer.category === 'feature' && !answer.sides) {
    if (has.has(key)) return { kind: 'read' };
    if (!yes && !no) outcome = OUT.test(text) ? 'out' : IN.test(text) ? 'in' : undefined;
    // "Yes, skip it" and "no, we need it" say it twice, so trust the clearer words.
    else if (IN.test(text) && !OUT.test(text)) outcome = 'in';
    if (outcome === 'in') return settled('requested', answer.statement, 'The client said to include it');
    if (outcome === 'out') return settled('excluded', answer.statement, 'The client agreed to leave it out of this version');
    return { kind: 'open', why: 'Couldn’t tell if this is a yes or a no' };
  }
  if (answer.sides) {
    // "Skip it" and "add it" name a side without a yes or no.
    const named = OUT.test(text) ? 'excluded' : IN.test(text) ? 'requested' : undefined;
    if (!outcome && named && answer.category === 'feature') outcome = answer.sides[1].firmness === named ? 'later' : 'earlier';
    if (!outcome) return has.has(key) ? { kind: 'read' } : { kind: 'open', why: 'Couldn’t tell which of the two stands' };
    const side = answer.sides[outcome === 'later' ? 1 : 0];
    return settled(side.firmness, side.statement, outcome === 'later' ? 'The client confirmed the change' : 'The client kept the earlier decision', side.value);
  }
  if (key === 'deadline') {
    if (outcome === 'fixed') return settled('requested', answer.statement, FIXED_REASON, answer.value);
    if (outcome === 'flexible' && !has.has('deadline')) return settled('requested', answer.statement, FLEXIBLE_REASON, answer.value);
    if (outcome === 'none') return { kind: 'settled', key, category: 'decision', firmness: 'requested', statement: 'No fixed launch date', reason: 'The client has no date in mind' };
    return has.has('deadline') ? { kind: 'read' } : { kind: 'open', why: yes ? 'The client said yes but gave no date' : 'No date found in the answer' };
  }
  if (key === 'budget') {
    if (outcome === 'fixed') return settled('requested', answer.statement, FULL_REASON, answer.value);
    if (outcome === 'none') return { kind: 'settled', key, category: 'decision', firmness: 'requested', statement: 'The client has no budget in mind', reason: 'Asked, and the client named no amount' };
    if (has.has('budget')) return { kind: 'read' };
    const amount = text.match(/^\W*(\d[\d,]{2,})\W*$/);
    if (amount) return settled('requested', raw.trim(), 'The amount the client gave', amount[1].replace(/,/g, ''));
    return { kind: 'open', why: yes ? 'The client said yes but gave no amount' : 'No amount found in the answer' };
  }
  if (key === 'hosting' && outcome === 'in') return settled('requested', 'Set up the domain and hosting', 'The client asked you to set it up', 'needs');
  if (key === 'hosting' && outcome === 'out') return settled('requested', 'The client will arrange the domain and hosting', 'The client said they will do it', 'client');
  if (outcome === 'has') return settled('requested', 'The client already has a domain or hosting', 'The client said yes', 'has');
  if (outcome === 'none') return settled('conditional', 'No domain or hosting yet', NONE_YET, 'none');
  // "Home, timing, contact" answers "Which pages?" as a whole. Reading only "contact" would lose the rest.
  const listed = (key === 'pages' || key === 'features') && !yes && !no && (/[,;/&]|\b(?:and|aur)\b/i.test(text) || text.split(/\s+/).length > 3);
  if (listed && !(key === 'pages' && has.has('site'))) return settled('requested', `${decision?.short ?? decision?.label}: ${raw.trim()}`, 'The client’s own words');
  if (has.has(key) || (key === 'content' && has.has('client-sends')) || (key === 'features' && has.has('*')) || (key === 'pages' && (has.has('*') || has.has('site')))) return { kind: 'read' };
  if (yes || no || text.replace(/[^\p{L}\p{N}]/gu, '').length < 2) return { kind: 'open', why: `“${raw.trim()}” doesn’t answer this question` };
  return settled('requested', `${decision?.short ?? decision?.label ?? 'Answer'}: ${raw.trim()}`, 'The client’s own words');
}

export const FIXED_REASON = 'The client says this date is fixed';
export const FLEXIBLE_REASON = 'The client says this date can move';
export const FULL_REASON = 'The client says this is the full budget';
export const NONE_YET = 'The client doesn’t have one yet';

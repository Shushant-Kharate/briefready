import { DECISIONS, FEATURES, PAGE_COUNT_RE, SITE_RE, VAGUE } from './catalog';
import { readMessage, splitSentences, type Clause } from './text';
import type { AddedPoint, Category, Claim, Evidence, Message, Override, Point, Sentence, Status, Tag } from './types';

const DAY = '(?:mon|tues?|wed(?:nes)?|thur?s?|fri|satur|sun)day|somvaar|mangalvaar|budhvaar|guruvaar|shukravaar|shukrawar|shanivaar|ravivaar';
const MONTH = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const DATE_RE = new RegExp(
  `\\b(?:(?:next |this )?(?:${DAY})|\\d{1,2}(?:st|nd|rd|th)?(?: of)? (?:${MONTH})|(?:${MONTH}) \\d{1,2}(?:st|nd|rd|th)?|\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?|tomorrow|tonight|(?:this|next) (?:week|weekend|month)|end of (?:the |this |next )?(?:week|month)|(?:in|within) (?:a|one|two|three|four|\\d+)(?:[-–]\\d+)? (?:days?|weeks?|months?)|(?:one|two|three|four|\\d+) (?:days?|weeks?|months?)|diwali|holi|christmas|new year)\\b`,
  'i',
);
const DEADLINE_CUE =
  /\b(?:live|launch(?:ed|ing)?|ready|deliver(?:ed|y)?|deadline|by|before|until|done|finish(?:ed)?|complete[d]?|must|fixed|need it|have it|online|within|tak|chahiye|date|instead|move|moved|actually|make it)\b/i;
const HOURS = /\b(?:open(?:ing)?|closed|hours|timings?|every|daily)\b/i;
const FIXED = /\b(?:must|has to|have to|hard deadline|fixed|no later than|not later than|at the latest|final|non-?negotiable|pakka|cannot move|can'?t move)\b/i;
const CLIENT_SENDS = /\b(?:i|we)(?:'ll| will| can| shall)? (?:send|share|give|provide|mail|email|supply|get you)\b/i;
const MONEY_RE =
  /(?:₹|\brs\.?|\binr|\$|\busd)\s?\d[\d,.]*\s?(?:k|lakhs?|lacs?)?\b|\b\d[\d,.]*\s?(?:k|lakhs?|lacs?|rupees|rs|inr|dollars|usd|bucks)\b/i;

const norm = (s: string) => s.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, ' ').trim();

/** Deterministic reader for website requests. Sends nothing anywhere. */
export function proposeByRules(sentences: Sentence[]): Claim[] {
  const claims: Claim[] = [];
  for (const s of sentences) {
    const text = s.text.replace(/[’]/g, "'");
    const add = (category: Category, key: string, statement: string, m: RegExpMatchArray, value?: string) => {
      const at = m.index ?? 0;
      claims.push({ category, key, statement, sentenceId: s.id, excerpt: s.text.slice(at, at + m[0].length), at, value, source: 'rules' });
    };
    const every = (re: RegExp) => [...text.matchAll(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'))];

    const count = text.match(PAGE_COUNT_RE);
    if (count) {
      const landing = /landing/i.test(count[0]);
      const n = landing ? 'one' : count[1].toLowerCase();
      const single = ['one', 'single', '1'].includes(n);
      add('feature', 'site', single ? 'Build a single page' : `Build a ${n}-page site`, count, single ? '1' : n);
    } else {
      const site = text.match(SITE_RE);
      if (site) add('feature', 'site', 'Build a website', site);
    }
    for (const f of FEATURES) for (const m of every(f.re)) add('feature', f.key, f.statement, m);
    for (const d of DECISIONS) {
      for (const o of d.options) {
        const m = text.match(o.re);
        if (m) add('decision', d.key, o.statement, m, o.value);
      }
    }
    for (const v of VAGUE) {
      const m = text.match(v.re);
      if (m) add('style', v.key, `${v.label}: “${m[0]}” can mean different things`, m, norm(m[0]));
    }
    const sends = CLIENT_SENDS.test(text);
    const date = text.match(DATE_RE);
    if (sends) {
      const m = date ?? text.match(CLIENT_SENDS)!;
      add('dependency', 'client-sends', date ? `Client will send their material: ${date[0]}` : 'Client will send their material', m, date ? norm(date[0]) : undefined);
    } else if (date && DEADLINE_CUE.test(text) && !HOURS.test(text)) {
      add('date', 'deadline', date[0], date, norm(date[0]).replace(/^(?:this|in|within) /, ''));
    }
    const money = text.match(MONEY_RE);
    if (money) add('budget', 'budget', money[0], money, norm(money[0]).replace(/[\s,]/g, ''));
  }
  return claims;
}

const FILLER = new Set(
  'a an the and or of to on in for with their our your my client customer customers wants want wanted needs need asked asks add adds build show include create provide site website web page pages section feature'.split(' '),
);

/** The model may shorten the client's words but not bring in new ones. */
export function statementIsGrounded(statement: string, sentence: string): boolean {
  const said = norm(sentence);
  return norm(statement)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w && !FILLER.has(w))
    .every((w) => said.includes(w.length > 5 ? w.slice(0, -2) : w));
}

export type Check = { evidence: Evidence; claim: Claim } | { dropped: string; claim: Claim };

/**
 * The check that decides what a claim is worth. A proposer can suggest anything;
 * only the client's own clause can make it "requested".
 */
export function checkClaim(claim: Claim, sentences: Map<string, Sentence>, clauses: Map<string, Clause[]>): Check {
  const sentence = sentences.get(claim.sentenceId);
  if (!sentence) return { dropped: 'Points to a sentence that does not exist', claim };
  const at = claim.at ?? norm2(sentence.text).indexOf(norm2(claim.excerpt));
  if (!claim.excerpt.trim() || at < 0) return { dropped: 'The quoted words are not in the client’s message', claim };
  const end = at + claim.excerpt.length;

  const touched = (clauses.get(sentence.id) ?? []).filter((c) => c.start < end && c.end > at);
  const worst =
    touched.find((c) => c.firmness === 'conditional') ??
    touched.find((c) => c.firmness === 'question') ??
    touched.find((c) => c.firmness === 'excluded') ??
    touched[0];
  let firmness = worst?.firmness ?? 'conditional';
  let reason = worst?.reason ?? 'Could not read the sentence around it';

  // "A contact form or a WhatsApp button": one of two, so neither is settled.
  if (firmness === 'requested' && claim.category === 'feature') {
    const before = sentence.text.slice(Math.max(0, at - 14), at);
    const after = sentence.text.slice(end, end + 8);
    if (/\bor\s+(?:a |an |the |our )?(?:\w+ )?$/i.test(before) || /^\s+or\b/i.test(after)) {
      firmness = 'conditional';
      reason = 'The client gave a choice between two things';
    }
  }
  let statement = claim.statement;
  if (claim.source === 'ai') {
    const vague = VAGUE.find((v) => v.re.test(claim.excerpt));
    if (vague && firmness === 'requested') {
      firmness = 'conditional';
      reason = 'Uses a word that can mean different things';
    }
    if (!statementIsGrounded(statement, sentence.text)) statement = claim.excerpt;
  }
  return {
    claim,
    evidence: {
      quote: { messageId: sentence.messageId, sentenceId: sentence.id, start: sentence.start + at, end: sentence.start + end, text: sentence.text.slice(at, end) },
      clause: sentence.text.slice(touched[0]?.start ?? at, touched[touched.length - 1]?.end ?? end).trim().replace(/[.!?,;:]+$/, ''),
      firmness, reason, statement, value: claim.value, source: claim.source,
    },
  };
}

/** Same length as the input, so positions carry over. */
function norm2(s: string): string {
  return s.toLowerCase().replace(/[’]/g, "'").replace(/\s/g, ' ');
}

const quoteId = (e: Evidence) => `${e.quote.messageId}:${e.quote.start}-${e.quote.end}`;
export { quoteId };

/** Confirmed work needs only the words that name it. Anything else needs the wording around it. */
export function shownQuote(p: Point): string | undefined {
  const last = p.evidence[p.evidence.length - 1];
  return last && (p.status === 'confirmed' && p.category !== 'date' ? last.quote.text : last.clause);
}

type Group = { key: string; category: Category; evidence: Evidence[] };

const featureOf = (key: string) => FEATURES.find((f) => f.key === key);
const nounOf = (key: string, statement: string) => featureOf(key)?.noun ?? (key === 'site' ? 'the site' : statement.charAt(0).toLowerCase() + statement.slice(1));

/** Works out where one topic stands after reading every message in order. */
function settle(group: Group, override?: Override): Point {
  const { key, category } = group;
  let evidence = group.evidence;
  const latest = evidence[evidence.length - 1];
  const base = { key, category, evidence, source: latest.source as Point['source'], priority: 10 };

  if (category === 'style') {
    const v = VAGUE.find((x) => x.key === key)!;
    return { ...base, statement: latest.statement, status: 'unclear', tag: 'Vague', reason: 'Vague word with nothing to measure it against', question: v.question, effect: v.effect, priority: v.priority };
  }

  const firm = (e: Evidence) => e.firmness === 'requested' || e.firmness === 'excluded';
  const disagree = (a: Evidence, b: Evidence): boolean => {
    if (category === 'date' || category === 'budget') return !!a.value && !!b.value && a.value !== b.value && b.firmness !== 'excluded';
    if (!firm(a) || !firm(b)) return false;
    if (a.firmness !== b.firmness) return true;
    return a.firmness === 'requested' && !!a.value && !!b.value && a.value !== b.value;
  };

  let conflict: [Evidence, Evidence] | undefined;
  if (category !== 'dependency') {
    for (let i = evidence.length - 1; i > 0 && !conflict; i -= 1) {
      for (let j = i - 1; j >= 0 && !conflict; j -= 1) if (disagree(evidence[j], evidence[i])) conflict = [evidence[j], evidence[i]];
    }
  }
  let deciding = latest;
  if (conflict && override?.chosen) {
    const picked = conflict.find((e) => quoteId(e) === override.chosen);
    if (picked) {
      deciding = picked;
      evidence = [...evidence.filter((e) => e !== picked), picked];
      conflict = undefined;
    }
  }

  if (conflict) {
    const [a, b] = conflict;
    const topic = category === 'date' ? 'the launch date' : category === 'budget' ? 'the budget' : nounOf(key, b.statement);
    const ordering = key === 'ordering' && b.firmness === 'requested';
    return {
      ...base, statement: category === 'date' ? `Launch date: ${a.value} or ${b.value}?` : category === 'budget' ? `Budget: ${a.quote.text} or ${b.quote.text}?` : b.statement,
      status: 'unclear', tag: 'Conflict', conflict,
      reason: 'The client has said two different things. Choose which one stands.',
      question: ordering
        ? DECISIONS.find((d) => d.key === 'ordering-method')!.question
        : `Earlier you said “${a.clause}”. Has that changed? I want to be sure about ${topic}.`,
      effect: featureOf(key)?.effect ?? 'Changes what you are pricing.',
      priority: category === 'date' ? 20 : 10,
    };
  }

  if (category === 'dependency') {
    const ok = deciding.firmness === 'requested';
    return { ...base, statement: deciding.statement, status: ok ? 'confirmed' : 'unclear', tag: 'Client to provide', reason: ok ? 'The client offered to do this' : deciding.reason, priority: 33, question: ok ? undefined : 'When could you send your text, photos and menu?', effect: 'Late content moves the date.' };
  }

  if (category === 'date' || category === 'budget') {
    const what = deciding.statement;
    const dated = evidence.filter((e) => e.value === deciding.value);
    const fixed = dated.some((e) => e.firmness === 'requested' && e.reason === FIXED_REASON);
    const isDate = category === 'date';
    const decision = DECISIONS.find((d) => d.key === key)!;
    return {
      ...base, status: 'unclear', tag: fixed ? 'Client says fixed' : 'Client asks',
      statement: isDate
        ? fixed ? `Client says ${what} is fixed. You have not accepted this yet.` : `Client wants ${what}. You have not accepted this yet.`
        : `Client mentioned ${what}. You have not accepted this yet.`,
      reason: isDate ? 'A date is only a deadline once you accept it' : 'An amount is only a price once you accept it',
      question: isDate ? (fixed ? undefined : `Is ${what} a hard deadline?`) : `You mentioned ${what}. Is that the full budget for this version?`,
      effect: isDate ? (fixed ? 'Only you can accept this date.' : 'Yes may need rush pricing. No leaves room to plan.') : decision.effect,
      priority: decision.priority,
    };
  }

  const decision = DECISIONS.find((d) => d.key === key);
  const effect = featureOf(key)?.effect ?? decision?.effect ?? 'Changes what you are pricing.';
  if (deciding.firmness === 'requested') {
    return { ...base, statement: deciding.statement, status: 'confirmed', tag: 'Requested', reason: deciding.reason, effect };
  }
  if (deciding.firmness === 'excluded') {
    return { ...base, statement: deciding.statement, status: 'excluded', tag: 'Excluded', reason: deciding.reason, effect };
  }
  const noun = nounOf(key, deciding.statement);
  const asked = deciding.firmness === 'question';
  return {
    ...base, statement: deciding.statement, status: 'unclear', tag: asked ? 'Question' : 'Conditional', reason: deciding.reason, effect,
    question: decision ? decision.question
      : key === 'site' ? 'What would you like me to build: a new site, or changes to one you have?'
      : asked ? `You asked about ${noun}. Should I include it in this version?`
      : deciding.reason.startsWith('The client gave a choice') ? `Which would you prefer: ${noun}, or the other option you mentioned?`
      : `Can I leave ${noun} for a later phase?`,
    priority: decision?.priority ?? (key === 'site' ? 9 : 10),
  };
}

const FIXED_REASON = 'The client says this date is fixed';

export type Analysis = { points: Point[]; sentences: Sentence[]; dropped: { claim: Claim; why: string }[] };

export function analyze(
  messages: Message[],
  aiClaims: Claim[] = [],
  overrides: Record<string, Override> = {},
  added: AddedPoint[] = [],
): Analysis {
  const sentences = splitSentences(messages);
  const byId = new Map(sentences.map((s) => [s.id, s]));
  const clauses = readMessage(sentences);
  const dropped: Analysis['dropped'] = [];
  const groups = new Map<string, Group>();
  const taken: { sentenceId: string; start: number; end: number }[] = [];

  const accept = (claim: Claim) => {
    const result = checkClaim(claim, byId, clauses);
    if ('dropped' in result) {
      dropped.push({ claim, why: result.dropped });
      return;
    }
    const { evidence } = result;
    const { start, end, sentenceId } = evidence.quote;
    // The model only fills gaps. Words the rules already read are not read twice.
    if (claim.source === 'ai' && taken.some((t) => t.sentenceId === sentenceId && t.start < end && t.end > start)) return;
    if (claim.category === 'feature') taken.push({ sentenceId, start, end });
    if (claim.category === 'date' && evidence.firmness === 'requested' && FIXED.test(byId.get(sentenceId)!.text)) evidence.reason = FIXED_REASON;
    const group = groups.get(claim.key) ?? { key: claim.key, category: claim.category, evidence: [] };
    group.evidence.push(evidence);
    groups.set(claim.key, group);
  };
  proposeByRules(sentences).forEach(accept);
  // Dates, money and vague words are the rules' job. The model may only add work items.
  aiClaims.filter((c) => c.category === 'feature').forEach(accept);

  // A choice such as "PDF is fine" only means something if the thing it is about was mentioned.
  for (const d of DECISIONS) {
    if (d.needs && !d.needs.some((k) => groups.has(k))) groups.delete(d.key);
  }
  const order = (e: Evidence) => messages.findIndex((m) => m.id === e.quote.messageId) * 1e6 + e.quote.start;
  for (const g of groups.values()) g.evidence.sort((a, b) => order(a) - order(b));

  let points = [...groups.values()].map((g) => settle(g, overrides[g.key]));
  const find = (key: string) => points.find((p) => p.key === key);

  // "One page" is itself the answer to "which pages?". So is naming several sections.
  const work = points.filter((p) => p.category === 'feature' && p.key !== 'site' && p.status !== 'excluded');
  const pagesKnown = groups.get('site')?.evidence.some((e) => e.value && e.firmness === 'requested');
  const inScope = (key: string) => {
    const o = overrides[key];
    return !o?.removed && (o?.status ?? find(key)?.status) === 'confirmed';
  };
  const answered = (key: string) =>
    !!find(key) ||
    (key === 'pages' && pagesKnown) ||
    (key === 'features' && work.length > 0) ||
    (key === 'design' && !!find('vague-style')) ||
    (key === 'deadline' && !!find('vague-time')) ||
    (key === 'budget' && !!find('vague-cost')) ||
    (key === 'payment' && inScope('checkout')) ||
    (key === 'content' && !!find('client-sends'));

  if (find('design')) points = points.map((p) => (p.key === 'vague-style' ? { ...p, question: undefined } : p));
  if (find('deadline')) points = points.map((p) => (p.key === 'vague-time' ? { ...p, question: undefined } : p));
  if (find('budget')) points = points.map((p) => (p.key === 'vague-cost' ? { ...p, question: undefined } : p));

  if (sentences.length > 0) {
    for (const d of DECISIONS) {
      if (answered(d.key) || (d.needs && !d.needs.some(inScope))) continue;
      points.push({
        key: d.key, category: 'decision', statement: d.label, status: 'missing', tag: 'Not mentioned',
        reason: 'The client has not said', evidence: [], question: d.question, effect: d.effect, priority: d.priority, source: 'checklist',
      });
    }
  }

  points = points.flatMap((p) => {
    const o = overrides[p.key];
    if (!o) return [p];
    if (o.removed) return [];
    const next = { ...p, newEvidence: p.evidence.length > o.seen };
    if (o.statement !== undefined && o.statement !== p.statement) Object.assign(next, { statement: o.statement, edited: true });
    if (o.status !== undefined && o.status !== p.status) {
      Object.assign(next, { status: o.status, edited: true, conflict: undefined, reason: 'You moved this', tag: tagFor(o.status) });
    }
    if (o.chosen && !next.conflict) Object.assign(next, { edited: true, reason: 'You chose this over the other message' });
    if (o.agreed) {
      Object.assign(next, { status: 'confirmed', tag: 'Agreed', edited: true, conflict: undefined, reason: 'You marked this as agreed by both sides' });
      if (o.statement === undefined && (p.category === 'date' || p.category === 'budget')) {
        const what = p.evidence[p.evidence.length - 1]?.statement ?? '';
        next.statement = p.category === 'date' ? `Go live: ${what}` : `Budget: ${what}`;
      }
    }
    if (next.status === 'confirmed' || next.status === 'excluded') next.question = undefined;
    return [next];
  });

  for (const a of added) {
    const o = overrides[a.key];
    if (o?.removed) continue;
    points.push({
      key: a.key, category: 'feature', statement: o?.statement ?? a.statement, status: o?.status ?? a.status,
      tag: o?.agreed ? 'Agreed' : 'Added by you', reason: 'You added this. It is not from the client’s message', evidence: [],
      priority: 10, added: true, source: 'user',
    });
  }
  points.sort((a, b) => a.priority - b.priority);
  return { points, sentences, dropped };
}

function tagFor(status: Status): Tag {
  return status === 'confirmed' ? 'Requested' : status === 'excluded' ? 'Excluded' : status === 'missing' ? 'Not mentioned' : 'Conditional';
}

export { nounOf };

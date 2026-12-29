import { FIXED_REASON, FLEXIBLE_REASON, FULL_REASON, NONE_YET, TARGET, understand } from './answers';
import { DECISIONS, FEATURES, NUMBER_WORDS, PAGE_COUNT_RE, SITE_RE, VAGUE } from './catalog';
import { ASK, HEADING, isOwn, ITEM, ownWords } from './own-words';
import { REQUEST, readMessage, splitSentences, type Clause } from './text';
import type { AddedPoint, Category, Claim, Evidence, Message, Override, Point, Sentence, Status, Tag, Unread } from './types';
import { read } from './words';

const DAY = '(?:mon|tues?|wed(?:nes)?|thur?s?|fri|satur|sun)day';
const MONTH = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const COUNT = 'one|two|three|four|ek|doo|do|teen|char|\\d+';
const FESTIVAL = 'diwali|holi|christmas|new year|eid|navratri|dussehra|ganpati|ganesh chaturthi|rakhi|onam|pongal|lohri|makar sankranti|durga puja|janmashtami|akshaya tritiya|chhath|basant panchami|vasant panchami|raksha ?bandhan|valentine\'?s? day';
const DATE_RE = new RegExp(
  `\\b(?:(?:early|mid|late|end of|start of|first week of|last week of) (?:${MONTH})|(?:${MONTH})(?: ke| ki| ka)? (?:end|mid|start|aakhir|first week|second week|last week|pehle hafte|aakhri hafte)|(?:${MONTH})(?= (?:se pehle|tak)\\b)|\\d{1,2}(?:st|nd|rd|th)(?= (?:tak|ko|se pehle)\\b)|(?:next |this |agle |iss )?(?:${DAY})|\\d{1,2}(?:st|nd|rd|th)?(?: of)? (?:${MONTH})(?:,? \\d{4})?|(?:${MONTH}) \\d{1,2}(?:st|nd|rd|th)?(?:,? \\d{4})?|\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})|\\d{1,2}/\\d{1,2}|\\d{1,2} tareekh|tomorrow|tonight|kal|parso|(?:this|next|agle|iss) (?:week|weekend|month|hafte|mahine)|end of (?:the |this |next )?(?:week|month|year)|(?:mahine|hafte) ke (?:end|aakhir)|(?:in|within) (?:a|${COUNT})(?:[-–]\\d+)? (?:days?|weeks?|months?)|(?:${COUNT})(?:[-–]\\d+)? (?:days?|weeks?|months?|din|hafte|mahine)|(?:${FESTIVAL})|(?:season|(?:board )?exams?|admissions?|mela|shaadi)(?: start| shuru)?(?: hone)?(?= se pehle\\b))\\b(?: (?:se|ke) pehle\\b)?`,
  'i',
);
const DEADLINE_CUE =
  /\b(?:live|launch(?:ed|ing)?|ready|deliver(?:ed|y)?|deadline|by|before|until|done|finish(?:ed)?|complete[d]?|must|fixed|need it|have it|online|within|tak|pehle|mein|me|andar|possible|chahiye|date|instead|move|moved|actually|make it|kar (?:do|doo|dena)|tareekh)\b/i;
const HOURS = /\b(?:open(?:ing)?(?! (?:hai|h|ho)\b)|closed|hours|timings?|every|daily|khula|band)\b/i;
const FIXED = /\b(?:must|has to|have to|hard deadline|fixed|no later than|not later than|at the latest|final|non-?negotiable|pakka|cannot move|can'?t move|har haal)\b/i;
const CLIENT_SENDS =
  /\b(?:i|we)(?:'ll| will| can| shall)? (?:send|share|give|provide|mail|email|supply|get you)\b|\b(?:i|we) (?:already )?have (?:all )?(?:the |our |my )?(?:photos|text|content|pictures|images)\b|\b(?:bhejenge|bhej denge|bhej (?:do|doo)n?ga|de denge|denge|bhej rah[aei])\b/i;
const WORD_COUNT: Record<string, number> = { ek: 1, doo: 2, do: 2, teen: 3, char: 4, five: 5, six: 6, seven: 7, eight: 8, ten: 10, paanch: 5, das: 10, gyarah: 11, barah: 12, pandrah: 15, bees: 20, pachees: 25, tees: 30, chalis: 40, pachas: 50, dedh: 1.5, dhai: 2.5 };
const UNIT = 'k|hazaar|thousand|lakhs?|rupees|rs|inr|dollars|usd|bucks';
const MONEY_RE = new RegExp(
  `(?:₹|\\brs\\.?|\\binr|\\$|\\busd)\\s?\\d[\\d,.]*\\d*\\s?(?:k|lakhs?|hazaar|thousand)?(?:\\s?(?:-|–|to|se)\\s?(?:₹|rs\\.?)?\\s?\\d[\\d,.]*\\s?(?:k|lakhs?|hazaar|thousand)?)?(?![\\d\\w])|(?<![\\d\\w])\\d[\\d,.]*\\s?(?:${UNIT})?\\s?(?:-|–|to|se)\\s?\\d[\\d,.]*\\s?(?:${UNIT})\\b|(?<![\\d\\w])\\d{1,2} \\d{1,2}\\s?(?:k|hazaar|thousand)\\b|\\b\\d[\\d,.]*\\s?(?:${UNIT})\\b|\\b(?:${Object.keys(WORD_COUNT).join('|')}) (?:hazaar|lakh)\\b`,
  'i',
);
const PLAIN_BUDGET = /(?<=\b(?:spend|pay|afford) (?:(?:around|about|up ?to|maybe|max|only|you) )?)(\d{4,6}|\d{1,2},\d{3})\b|(?<![\d,.])(\d{4,6}|\d{1,2},\d{3})(?= (?:tak|max|ke andar|mein ho|me ho|se upar nahi|se zyada nahi|denge|de denge|de sak\w+)\b)|\bbudget (?:hai )?(\d{1,3})(?= (?:ke aas ?paas|tak|ke andar)\b)|\bbudget\b[^.\d?]{0,24}?(\d[\d,]{3,})\b(?!\s?(?:%|pages?))/i;

const norm = (s: string) => s.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, ' ').trim();

/** "15,000", "15k" and "15 hazaar" are the same amount. */
function moneyValue(raw: string): string {
  const text = norm(raw);
  const scale = (unit = '') => (/^(?:k|hazaar|thousand)$/.test(unit) ? 1000 : /^lakhs?$/.test(unit) ? 100000 : 1);
  const parts = [...text.matchAll(new RegExp(`(\\d[\\d,]*(?:\\.\\d+)?|\\b(?:${Object.keys(WORD_COUNT).join('|')})\\b)\\s?(k|hazaar|thousand|lakhs?)?`, 'g'))];
  if (!parts.length) return text;
  const unit = parts[parts.length - 1][2];
  return parts.map((p) => String((WORD_COUNT[p[1]] ?? Number(p[1].replace(/,/g, ''))) * scale(p[2] ?? unit))).join('-');
}

/** "15th of January", "Jan 15" and "15 January 2027" are the same day. */
function dateValue(raw: string): string {
  const text = norm(raw).replace(/^(?:this|iss|in|within) /, '').replace(/^(?!.*(?:diwali|holi|eid|navratri|rakhi)).* (?:se|ke) pehle$/, (x) => x.replace(/ (?:se|ke) pehle$/, ''));
  const month = text.match(new RegExp(`\\b(${MONTH})\\b`));
  const day = text.match(/\b(\d{1,2})(?:st|nd|rd|th)?\b/);
  return month && day ? `${day[1]} ${month[1].slice(0, 3)}` : text;
}

/** A wedding day or meeting is not the deadline. Prefer the date with "by" or "tak" beside it. */
function pickDate(text: string): RegExpMatchArray | null {
  const all = [...text.matchAll(new RegExp(DATE_RE.source, 'gi'))];
  const due = all.find((m) => /^\s*(?:(?:ko|ke|subah|shaam|evening|morning)\s+)?(?:tak|se pehle|ke andar|ke pehle)\b/i.test(text.slice(m.index + m[0].length)) || /se pehle$/i.test(m[0]) || /\b(?:by|before)\s+(?:the\s+)?$/i.test(text.slice(0, m.index)));
  if (due) return due;
  const event = /\b(?:shaadi|wedding|function|birthday|exhibition|agm|meeting) (?:hai |is |on )/i.test(text) && !/\b(?:launch|live|ready)\b/i.test(text) && !/\b(?:usse|us se) pehle\b/i.test(text);
  return event ? null : all[0] ?? null;
}

/** The client already has a site and wants part of it changed, so a new website is not the job. */
const HAS_SITE = /\b(?:web ?)?site (?:[^\s,.]+ ){0,3}bani (?:hui|thi)\b|\b(?:purani|old) (?:web ?)?site (?:hai|h)\b|\b(?:web ?)?site (?:wordpress|wix|shopify) pe\b|\b(?:web ?)?site (?:pe|par) purana\b|\b(?:current|existing) (?:web ?)?site\b|\b(?:web ?)?site (?:pehle se|already) (?:hai|h|bani)\b|\bbaaki (?:web ?)?site\b|\b(?:web ?)?site (?:ka|ki|ke|pe|par|mein|me) (?:[^\s,.]+ ){1,5}?(?:kaam nahi|fix|theek kar|badalna|badal (?:do|dena)|(?<!roz )(?<!daily )update kar|change kar)|\b(?:shopify|wordpress|wix) (?:store|site|website)\b[^.]{0,40}\b(?:add|fix|change|update)\b/i;
const NEW_SITE = /\b(?:naya|nayi) banao\b|\b(?:naya|nayi|new) (?:(?:web ?)?site|bana\w*|design)\b|\b(?:redo|redesign|revamp)\b|\b(?:web ?)?site (?:banao|bana (?:do|dena))\b/i;

const hasSite = (text: string) => HAS_SITE.test(text) && !NEW_SITE.test(text);

function fixSite(claims: Claim[], sentences: Sentence[]): Claim[] {
  const texts = new Map<string, string>();
  for (const s of sentences) texts.set(s.messageId, `${texts.get(s.messageId) ?? ''} ${read(s.text).text}`);
  const messageOf = new Map(sentences.map((s) => [s.id, s.messageId]));
  const changes = (id: string) => HAS_SITE.test(texts.get(id) ?? '') && !NEW_SITE.test(texts.get(id) ?? '');
  const kept = claims.filter((c) => c.key !== 'site' || !changes(messageOf.get(c.sentenceId)!));
  const fresh = sentences.map((s) => ({ s, reading: read(s.text) })).map(({ s, reading }) => ({ s, reading, m: reading.text.match(/\b(?:nayi|naya) (?:bana (?:do|dena)|banao)\b/i) })).find((x) => x.m);
  if (fresh) {
    const [at, end] = fresh.reading.source(fresh.m!.index!, fresh.m!.index! + fresh.m![0].length);
    // "Forget the old one, make a new one": what was said about the old site no longer counts.
    const before = new Set(sentences.slice(0, sentences.indexOf(fresh.s)).map((s) => s.id));
    return [...kept.filter((c) => c.key !== 'site' || !before.has(c.sentenceId)), { category: 'feature', key: 'site', statement: 'Build a website', sentenceId: fresh.s.id, excerpt: fresh.s.text.slice(at, end), at, source: 'rules' }];
  }
  if (kept.some((c) => c.key === 'site') || claims.some((c) => c.key === 'site')) return kept;
  // "Website pe menu dikhana hai": what goes on the site is asked for, so the site is too.
  for (const s of sentences) {
    if (changes(s.messageId)) continue;
    const reading = read(s.text);
    const m = reading.text.match(/\b(?:web ?site|site)\b(?= (?:pe|par|mein|me)\b)/i);
    if (!m || !REQUEST.test(reading.text) && !/\b(?:dikhe|sake|likhna|jaye)\b/i.test(reading.text)) continue;
    const [at, end] = reading.source(m.index!, m.index! + m[0].length);
    return [...kept, { category: 'feature', key: 'site', statement: 'Build a website', sentenceId: s.id, excerpt: s.text.slice(at, end), at, source: 'rules' }];
  }
  return kept;
}

/** Deterministic reader for website requests. Sends nothing anywhere. */
export function proposeByRules(sentences: Sentence[]): Claim[] {
  const claims: Claim[] = [];
  for (const s of sentences) {
    const reading = read(s.text);
    const text = reading.text;
    const place = (m: RegExpMatchArray) => reading.source(m.index ?? 0, (m.index ?? 0) + m[0].length);
    const words = (m: RegExpMatchArray) => s.text.slice(...place(m)).replace(/[.,]+$/, '');
    const add = (category: Category, key: string, statement: string, m: RegExpMatchArray, value?: string, open?: string) => {
      const [at] = place(m);
      claims.push({ category, key, statement, sentenceId: s.id, excerpt: words(m), at, value, open, source: 'rules' });
    };
    const every = (re: RegExp) => [...text.matchAll(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'))];

    const count = text.match(PAGE_COUNT_RE);
    if (count) {
      const landing = /landing/i.test(count[0]);
      const said = landing ? 'one' : count[1].toLowerCase().replace(/\s?(?:–|to|se)\s?/, '-');
      const n = NUMBER_WORDS[said] ?? said;
      const single = n === 'one';
      add('feature', 'site', single ? 'Build a single page' : `Build a ${n}-page site`, count, single ? '1' : n);
    } else {
      const site = text.match(SITE_RE);
      if (site) add('feature', 'site', 'Build a website', site);
    }
    for (const f of FEATURES) for (const m of every(f.re)) add('feature', f.key, f.statement, m);
    const none = text.match(/\b(?:don'?t|do not|not) (?:yet )?have (?:a |any |the |my |our )?(?:domain|hosting)\b|\bno (?:domain|hosting)\b|\b(?:domain|hosting) (?:abhi )?nahi(?: hai)?\b(?! chahiye)/i);
    if (none) add('decision', 'hosting', 'No domain or hosting yet', none, 'none', NONE_YET);
    for (const d of DECISIONS) {
      if (d.key === 'hosting' && none) continue;
      for (const o of d.options) {
        const m = text.match(o.re);
        if (m) add('decision', d.key, o.statement, m, o.value);
      }
    }
    for (const v of VAGUE) {
      const m = text.match(v.re);
      if (m) add('style', v.key, `${v.label}: “${words(m)}” can mean different things`, m, norm(m[0]));
    }
    const money = text.match(MONEY_RE);
    const plain = money ? null : text.match(PLAIN_BUDGET);
    if (money) add('budget', 'budget', words(money), money, moneyValue(money[0]));
    else if (plain) {
      const amount = plain[1] ?? plain[2] ?? plain[3] ?? plain[4];
      const at = plain.index! + plain[0].lastIndexOf(amount);
      const m = Object.assign([amount] as unknown as RegExpMatchArray, { index: at });
      add('budget', 'budget', words(m), m, moneyValue(amount));
    }
    const sends = !money && !plain && !/\baccess\b/i.test(text) && text.match(CLIENT_SENDS);
    const date = pickDate(text);
    if (sends) {
      const m = date ?? sends;
      add('dependency', 'client-sends', date ? `Client will send their material: ${words(date)}` : 'Client will send their material', m, date ? dateValue(date[0]) : undefined);
    } else if (date && DEADLINE_CUE.test(text.replace(date[0], (x) => (/tareekh|pehle/.test(x) ? x : ' '.repeat(x.length)))) && !HOURS.test(text)) {
      add('date', 'deadline', words(date), date, dateValue(date[0]));
    } else if (date && s.text.replace(/[^\p{L}\p{N}]/gu, '').length <= date[0].replace(/[^\p{L}\p{N}]/gu, '').length + 8) {
      // A reply that is little more than a date: "Monday is fine".
      add('date', 'deadline', words(date), date, dateValue(date[0]));
    }
  }
  const broken = new Set(sentences.filter((s) => /\b(?:kaam nahi kar|not working|broken|slow (?:hai|load|chal|khul))\b/i.test(read(s.text).text)).map((s) => s.id));
  return fixSite(claims.filter((c) => c.category !== 'feature' || c.key === 'site' || !broken.has(c.sentenceId)), sentences);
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
  if (claim.sure && claim.source === 'rules') {
    firmness = 'requested';
    reason = 'Clear request about the site they have';
  }
  if (claim.open) {
    firmness = 'conditional';
    reason = claim.open;
  }

  // "A contact form or a WhatsApp button": one of two, so neither is settled.
  // "Card or UPI" is one thing, online payment, said two ways.
  if (firmness === 'requested' && claim.category === 'feature' && claim.key !== 'checkout') {
    const before = sentence.text.slice(Math.max(0, at - 14), at);
    const after = sentence.text.slice(end, end + 8);
    if (/\b(?:or|ya)\s+(?:a |an |the |our )?(?:\w+ )?$/i.test(before) || /(?:^|\s)या\s+(?:\S+ )?$/.test(before) || /^\s+(?:or|ya)\b|^\s+या(?=\s)/i.test(after)) {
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
      clause: sentence.text.slice(touched[0]?.start ?? at, touched[touched.length - 1]?.end ?? end).trim().replace(/[.!?,;:।]+$/, ''),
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

/** Words that add no detail to a request. */
const PLAIN = /^(?:the|and|our|your|with|for|need|needs|want|wants|would|like|please|add|also|have|has|show|include|site|website|page|chahiye|daalo|dikhao|banao|lagao|bhi|aur|hai|hain|hona|liye|mein|jisme|bas|sirf|dena|karo|kar|zaroor|zaroori|abhi|yaar|bhai|sir|toh|wali|wala|must|should|could|can|will|actually|now|from|that|this|zz)$/i;

/** Confirmed work needs only the words that name it. Anything else needs the wording around it. */
export function shownQuote(p: Point): string | undefined {
  const last = p.evidence[p.evidence.length - 1];
  if (!last) return undefined;
  if (p.status !== 'confirmed' || p.category === 'date' || p.category === 'dependency') return last.clause;
  // When the client said more about it than its name, show all of it. Otherwise the detail would be lost.
  const rest = read(last.clause.replace(last.quote.text, ' ')).text.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !PLAIN.test(w));
  return p.key !== 'site' && rest.length >= 2 && !last.answers ? last.clause : last.quote.text;
}

/** The same words, with the question added when a bare "yes" would mean nothing on its own. */
export function spoken(p: Point): string | undefined {
  const words = shownQuote(p);
  const question = p.evidence[p.evidence.length - 1]?.answers;
  return words && question && words.split(/\s+/).length <= 2 ? `${words}” to “${question}` : words;
}

type Group = { key: string; category: Category; evidence: Evidence[] };

const featureOf = (key: string) => FEATURES.find((f) => f.key === key);
const nounOf = (key: string, statement: string) => featureOf(key)?.noun ?? (isOwn(key) ? statement.replace(/^(?:Include|Fix:|Remove:|Leave alone:) /, '') : undefined) ?? (key === 'site' ? 'the site' : statement.charAt(0).toLowerCase() + statement.slice(1));
const nounHi = (key: string, statement: string) => nounOf(key, statement).replace(/^(?:a|an|your|the) /, '');

const firm = (e: Evidence) => e.firmness === 'requested' || e.firmness === 'excluded';
function disagree(category: Category, a: Evidence, b: Evidence): boolean {
  if (category === 'date' || category === 'budget') return !!a.value && !!b.value && a.value !== b.value && b.firmness !== 'excluded';
  if (!firm(a) || !firm(b)) return false;
  if (a.firmness !== b.firmness) return true;
  return a.firmness === 'requested' && !!a.value && !!b.value && a.value !== b.value;
}

/** Works out where one topic stands after reading every message in order. */
function settle(group: Group, override?: Override): Point {
  const { key, category } = group;
  let evidence = group.evidence;
  const latest = evidence[evidence.length - 1];
  const base = { key, category, evidence, source: latest.source as Point['source'], priority: 10 };

  if (category === 'style') {
    const v = VAGUE.find((x) => x.key === key)!;
    return { ...base, statement: latest.statement, status: 'unclear', tag: 'Vague', reason: 'Vague word with nothing to measure it against', question: v.question, questionHi: v.hi, effect: v.effect, priority: v.priority };
  }

  // A direct answer, or the user's own choice, settles everything said before it.
  let live = evidence;
  let picked: Evidence | undefined;
  const answered = evidence.map((e) => !!e.answers || !!e.final).lastIndexOf(true);
  if (answered > 0) live = evidence.slice(answered);
  if (override?.chosen) {
    picked = evidence.find((e) => quoteId(e) === override.chosen);
    if (picked) live = [picked, ...evidence.slice(Math.max(override.seen, answered)).filter((e) => e !== picked)];
  }

  let conflict: [Evidence, Evidence] | undefined;
  if (category !== 'dependency') {
    for (let i = live.length - 1; i > 0 && !conflict; i -= 1) {
      for (let j = i - 1; j >= 0 && !conflict; j -= 1) if (disagree(category, live[j], live[i])) conflict = [live[j], live[i]];
    }
  }
  let deciding = live[live.length - 1];
  // Asking for a site and later wondering about one detail of it is still asking for a site.
  if (key === 'site' && !firm(deciding)) deciding = live.find((e) => e.firmness === 'requested') ?? deciding;
  // A later "maybe" or question doesn't undo what the user already chose.
  if (picked && !conflict && !firm(deciding)) deciding = picked;
  if (deciding !== evidence[evidence.length - 1]) {
    evidence = [...evidence.filter((e) => e !== deciding), deciding];
    base.evidence = evidence;
  }

  if (conflict) {
    const [a, b] = conflict;
    const topic = category === 'date' ? 'the launch date' : category === 'budget' ? 'the budget' : nounOf(key, b.statement);
    const topicHi = category === 'date' ? 'launch date' : category === 'budget' ? 'budget' : nounHi(key, b.statement);
    return {
      ...base, statement: category === 'date' ? `Launch date: ${a.statement} or ${b.statement}?` : category === 'budget' ? `Budget: ${a.statement} or ${b.statement}?` : b.statement,
      status: 'unclear', tag: 'Conflict', conflict,
      reason: 'The client has said two different things. Choose which one stands.',
      question: a.answers && firm(a) && category === 'feature' ? `Earlier you told me to ${a.firmness === 'excluded' ? 'leave out' : 'include'} ${topic}. Has that changed?`
        : `Earlier you said “${a.clause}”. Has that changed? I want to be sure about ${topic}.`,
      questionHi: a.answers && firm(a) && category === 'feature' ? `Pehle aapne kaha tha ki ${topicHi} ${a.firmness === 'excluded' ? 'is version mein nahi chahiye' : 'chahiye'}. Kya ab yeh badal gaya hai?`
        : `Pehle aapne kaha tha “${a.clause}”. Kya ab yeh badal gaya hai? ${topicHi.charAt(0).toUpperCase() + topicHi.slice(1)} pakka karna hai.`,
      yes: 'later', no: 'earlier',
      effect: featureOf(key)?.effect ?? 'Changes what you are pricing.',
      priority: category === 'date' ? 20 : 10,
    };
  }

  if (category === 'dependency') {
    const ok = deciding.firmness === 'requested';
    const content = DECISIONS.find((d) => d.key === 'content')!;
    return { ...base, statement: deciding.statement, status: ok ? 'confirmed' : 'unclear', tag: 'Client to provide', reason: ok ? 'The client offered to do this' : deciding.reason, priority: 33, question: ok ? undefined : 'When could you send your text, photos and menu?', questionHi: content.hi, effect: 'Late content moves the date.' };
  }

  const decision = DECISIONS.find((d) => d.key === key);
  if ((category === 'date' || category === 'budget') && decision && deciding.value === undefined) {
    // "No fixed date" is an answer too.
    return { ...base, statement: deciding.statement, status: 'confirmed', tag: 'Answered', reason: deciding.reason, effect: decision.effect, priority: decision.priority };
  }
  if ((category === 'date' || category === 'budget') && decision) {
    const what = deciding.statement;
    const same = live.filter((e) => e.value === deciding.value);
    const isDate = category === 'date';
    const fixed = same.some((e) => e.firmness === 'requested' && e.reason === FIXED_REASON);
    const flexible = !fixed && same.some((e) => e.reason === FLEXIBLE_REASON);
    const full = same.some((e) => e.reason === FULL_REASON);
    const guess = isDate && /^(?:kal|parso)$/.test(deciding.value ?? '');
    return {
      ...base, status: 'unclear', tag: fixed ? 'Client says fixed' : 'Client asks',
      statement: isDate
        ? fixed ? `Client says ${what} is fixed. You have not accepted this yet.`
          : flexible ? `Client would like ${what}, but it can move. You have not accepted this yet.`
          : `Client wants ${what}. You have not accepted this yet.`
        : `Client mentioned ${what}${full ? ' as the full budget' : ''}. You have not accepted this yet.`,
      reason: guess ? 'This word can mean a day before or a day after today' : isDate ? 'A date is only a deadline once you accept it' : 'An amount is only a price once you accept it',
      question: guess ? `Which date do you mean by “${what}”?` : isDate ? (fixed || flexible ? undefined : `Is ${what} a hard deadline?`) : full ? undefined : `You mentioned ${what}. Is that the full budget for this version?`,
      questionHi: guess ? `“${what}” matlab kaunsi date?` : isDate ? `Kya ${what} pakki deadline hai?` : `Aapne ${what} bola tha. Kya yeh is version ka poora budget hai?`,
      yes: guess ? undefined : 'fixed', no: guess ? undefined : isDate ? 'flexible' : undefined,
      effect: isDate ? (fixed ? 'Only you can accept this date.' : 'Yes may need rush pricing. No leaves room to plan.') : decision.effect,
      priority: decision.priority,
    };
  }

  const effect = featureOf(key)?.effect ?? decision?.effect ?? 'Changes what you are pricing.';
  if (deciding.reason === NONE_YET) {
    return { ...base, statement: deciding.statement, status: 'unclear', tag: 'Answered', reason: 'Someone has to set it up and pay for it each year', question: 'Should I set up the domain and hosting for you?', questionHi: 'Kya domain aur hosting main set up kar doon?', yes: 'in', no: 'out', effect, priority: decision?.priority ?? 52 };
  }
  if (deciding.firmness === 'requested') {
    return { ...base, statement: deciding.statement, status: 'confirmed', tag: deciding.answers ? 'Answered' : 'Requested', reason: deciding.reason, effect };
  }
  if (deciding.firmness === 'excluded') {
    return { ...base, statement: deciding.statement, status: 'excluded', tag: 'Excluded', reason: deciding.reason, effect };
  }
  const noun = nounOf(key, deciding.statement);
  const hi = nounHi(key, deciding.statement);
  const asked = deciding.firmness === 'question';
  const either = deciding.reason.startsWith('The client gave a choice');
  const include = asked || deciding.reason.startsWith('Not clear whether');
  return {
    ...base, statement: deciding.statement, status: 'unclear', tag: asked ? 'Question' : 'Conditional', reason: deciding.reason, effect,
    question: decision ? decision.question
      : key === 'site' ? 'What would you like me to build: a new site, or changes to one you have?'
      : asked ? `You asked about ${noun}. Should I include it in this version?`
      : include ? `Do you want ${noun} in this version?`
      : either ? `Which would you prefer: ${noun}, or the other option you mentioned?`
      : `Can I leave ${noun} for a later phase?`,
    questionHi: decision ? decision.hi
      : key === 'site' ? 'Nayi site banani hai, ya purani mein changes chahiye?'
      : include ? `${hi.charAt(0).toUpperCase() + hi.slice(1)} is version mein chahiye?`
      : either ? `Aapko kya chahiye: ${hi}, ya doosra option jo aapne bola?`
      : `Kya ${hi} baad ke phase ke liye chhod doon?`,
    ...(decision || key === 'site' || either ? {} : include ? { yes: 'in' as const, no: 'out' as const } : { yes: 'out' as const, no: 'in' as const }),
    priority: decision?.priority ?? (key === 'site' ? 9 : 10),
  };
}

export type Analysis = {
  points: Point[];
  sentences: Sentence[];
  dropped: { claim: Claim; why: string }[];
  unread: Unread[];
  /** Answers that didn't settle their question, by message and question. */
  open: { messageId: string; key: string; question: string; words: string; why: string }[];
};

/** Greetings and introductions carry no work, so they don't need sorting. */
const SMALL_TALK =
  /^\W*(?:(?:hi+|hello|hey+|hii+|dear|namaste|namaskar|good (?:morning|evening|afternoon)|sir|madam|bro|bhai|yaar|thanks?(?: you| a lot| so much)?|dhanyavaad|shukriya|sorry|suno|accha|soch liya|regards|cheers|ok(?:ay)?|cool|great|please|plz|kindly|asap|yes|no|sure|haan|nahi|theek|ji|hai|there|in advance|let me know|call me|(?:please )?fix (?:it|this|that)|(?:but )?(?:i am|we are)|zz)\b[\s,!.]*)+$/i;
const INTRO = /^\W*(?:(?:hi|hello|hey)\W+)?(?:(?:i|we)(?:'m| am| are| run| own| have a| have an| sell| do| make| teach| work)\b|my name\b|this is\b|main\b|hum\b|mera\b|meri\b|hamar[aei]\b)/i;
const ASIDE = /^\s*(?:so|because|since|as|for|from|of|to|at|in|on|near|ke liye|kyunki|but|and|with|jisme|zz)?\s*$/i;

/** Clauses cut at "and", "aur" and "with", with positions in the sentence. */
function parts(s: Sentence, clauses: Clause[]): Clause[] {
  return clauses.flatMap((c) => {
    const out: Clause[] = [];
    let from = c.start;
    for (const m of s.text.slice(c.start, c.end).matchAll(/\s+(?:aur|and|plus|with|और)\s+/gi)) {
      out.push({ ...c, start: from, end: c.start + m.index });
      from = c.start + m.index + m[0].length;
    }
    return [...out, { ...c, start: from }];
  });
}

function unreadParts(sentences: Sentence[], clauses: Map<string, Clause[]>, used: { sentenceId: string; start: number; end: number }[], answered: { messageId: string; start: number; end: number }[]): Unread[] {
  const out: Unread[] = [];
  // Words that ask for something, or name something a site can hold.
  const work = (text: string) => REQUEST.test(text) || ASK.test(text) || ITEM.test(text);
  for (const s of sentences) {
    if (answered.some((a) => a.messageId === s.messageId && a.start < s.end && a.end > s.start)) continue;
    if (HEADING.test(s.text)) continue;
    const mine = used.filter((u) => u.sentenceId === s.id).map((u) => ({ start: u.start - s.start, end: u.end - s.start }));
    const plain = read(s.text).text;
    if (!mine.length) {
      if (!SMALL_TALK.test(plain) && !INTRO.test(plain) && s.text.replace(/[^\p{L}]/gu, '').length > 2) out.push({ id: `${s.messageId}:${s.start}`, messageId: s.messageId, start: s.start, end: s.end, text: s.text, likely: work(plain) });
      continue;
    }
    // Part of the sentence was read. Point out every other part, so nothing goes missing without a word.
    for (const c of parts(s, clauses.get(s.id) ?? [])) {
      if (mine.some((u) => u.start < c.end && u.end > c.start)) continue;
      const raw = s.text.slice(c.start, c.end).trim().replace(/^(?:and|aur|or|plus|also)\s+/i, '').replace(/[.!?,;:]+$/, '');
      const text = read(raw).text;
      if (/^(?:not (?:needed|required|convinced|worth it)|no longer needed|nahi chahiye|later|(?:please )?take (?:it|that) out|(?:i )?hate (?:it|that)|i(?:'d| would) rather|(?:nahi )?lag rah[aei])$/i.test(text) || s.text[c.start - 1] === '(' || HEADING.test(raw)) continue;
      if (raw.replace(/[^\p{L}]/gu, '').length < 4 || SMALL_TALK.test(text) || INTRO.test(text) || ASIDE.test(text) || /^(?:so|because|since|for|from|at|in|near|whichever|kyunki|taaki|photos? are|we are|it is|that|which)\b/i.test(text) || /\bke liye\W*$/.test(text)) continue;
      {
        const start = s.start + s.text.indexOf(raw, c.start);
        out.push({ id: `${s.messageId}:${start}`, messageId: s.messageId, start, end: start + raw.length, text: raw, likely: work(text) || c.start > 0 && raw.split(/\s+/).length <= 5 && !/^(?:we|i|he|she|they|my|but|hum|main|mera|meri|if|agar)\b/i.test(text) });
      }
    }
  }
  return out;
}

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
  const open: Analysis['open'] = [];
  const groups = new Map<string, Group>();
  const taken: { sentenceId: string; start: number; end: number }[] = [];
  const skipped = new Map(messages.map((m) => [m.id, new Set(m.skip ?? [])]));

  const push = (key: string, category: Category, evidence: Evidence) => {
    if (skipped.get(evidence.quote.messageId)?.has(key)) return;
    const group = groups.get(key) ?? { key, category, evidence: [] };
    group.evidence.push(evidence);
    groups.set(key, group);
  };

  const claims = proposeByRules(sentences);
  const ignored = new Set<Claim>();
  const settled = new Set<string>();
  const direct: { key: string; category: Category; evidence: Evidence }[] = [];
  const position = (c: Claim) => (byId.get(c.sentenceId)?.start ?? 0) + (c.at ?? 0);
  for (const m of messages) {
    for (const a of m.answers ?? []) {
      const raw = m.text.slice(a.start, a.end);
      const target = TARGET[a.key] ?? a.key;
      const here = claims.filter((c) => byId.get(c.sentenceId)?.messageId === m.id && position(c) >= a.start && position(c) < a.end);
      // "Who sends the photos?" "Me, by 5 January": that is not the launch date.
      const mine = target === 'content' ? here.filter((c) => c.key === 'deadline') : [];
      mine.forEach((c) => ignored.add(c));
      const has = new Set(here.filter((c) => !mine.includes(c)).map((c) => c.key));
      if (here.some((c) => c.category === 'feature')) has.add('*');
      const meaning = understand(a, raw, has);
      const evidenceBase = {
        quote: { messageId: m.id, sentenceId: sentences.find((s) => s.messageId === m.id && s.end > a.start)?.id ?? '', start: a.start, end: a.end, text: raw },
        clause: raw, answers: a.text, source: 'rules' as const,
      };
      if (meaning.kind === 'open') {
        open.push({ messageId: m.id, key: a.key, question: a.text, words: raw, why: meaning.why });
        // "No PDF" or "maybe PDF" in an unclear answer must not settle anything by the back door.
        here.filter((c) => c.key === target).forEach((c) => ignored.add(c));
        continue;
      }
      if (meaning.kind === 'settled') {
        const { overlap } = meaning;
        // "WhatsApp" as an answer to "where do orders go?" is not a request for a WhatsApp button.
        if (overlap) here.filter((c) => position(c) < a.start + overlap[1] && position(c) + c.excerpt.length > a.start + overlap[0]).forEach((c) => ignored.add(c));
        here.filter((c) => c.key === meaning.key && c.category !== 'date' && c.category !== 'budget').forEach((c) => ignored.add(c));
        const category = meaning.key === 'deadline' ? 'date' : meaning.key === 'budget' ? 'budget' : meaning.category;
        direct.push({ key: meaning.key, category, evidence: { ...evidenceBase, firmness: meaning.firmness, reason: meaning.reason, statement: meaning.statement, value: meaning.value } });
      } else {
        here.filter((c) => c.key === target).forEach((c) => { c.open = undefined; });
      }
      if (a.key !== target || meaning.kind === 'read') settled.add(a.key);
    }
  }
  const answerAt = (messageId: string, at: number) => messages.find((m) => m.id === messageId)?.answers?.find((a) => at >= a.start && at < a.end);

  const accept = (claim: Claim) => {
    if (ignored.has(claim)) return;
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
    if (claim.category === 'date' && evidence.firmness === 'requested' && FIXED.test(read(byId.get(sentenceId)!.text).text)) evidence.reason = FIXED_REASON;
    if (firm(evidence) && /\b(?:after all|on second thoughts?|phir bhi)\b/i.test(read(byId.get(sentenceId)!.text).text)) evidence.final = true;
    // "Need an admin panel so we can update it": the reason doesn't weaken the request.
    if (evidence.reason.startsWith('Explains a reason') && groups.get(claim.key)?.evidence.some((e) => e.firmness === 'requested' && e.quote.messageId === evidence.quote.messageId)) return;
    const answer = answerAt(evidence.quote.messageId, start);
    if (answer && ((TARGET[answer.key] ?? answer.key) === claim.key || (answer.key === 'content' && claim.key === 'client-sends'))) evidence.answers = answer.text;
    push(claim.key, claim.category, evidence);
  };
  claims.forEach(accept);
  direct.forEach((d) => push(d.key, d.category, d.evidence));
  // Dates, money and vague words are the rules' job. The model may only add work items.
  aiClaims.filter((c) => c.category === 'feature').forEach(accept);
  // Whatever the catalogue has no name for is listed in the client's own words.
  const read1 = claims.filter((c) => c.category !== 'style' && !ignored.has(c)).map((c) => ({ key: c.key, sentenceId: c.sentenceId, start: c.at ?? 0, end: (c.at ?? 0) + c.excerpt.length }));
  const ai = taken.map((t) => ({ sentenceId: t.sentenceId, start: t.start - byId.get(t.sentenceId)!.start, end: t.end - byId.get(t.sentenceId)!.start }));
  const owns = new Set(messages.filter((m) => hasSite(read(m.text).text)).map((m) => m.id));
  ownWords(sentences, clauses, [...read1, ...ai], owns, groups.has('site'))
    .filter((c) => !answerAt(byId.get(c.sentenceId)!.messageId, position(c)))
    .forEach(accept);

  // A choice such as "PDF is fine" only means something if the thing it is about was mentioned.
  for (const d of DECISIONS) {
    if (d.needs && !d.needs.some((k) => groups.has(k))) groups.delete(d.key);
  }
  const order = (e: Evidence) => messages.findIndex((m) => m.id === e.quote.messageId) * 1e6 + e.quote.start;
  for (const g of groups.values()) g.evidence.sort((a, b) => order(a) - order(b));
  const used = [...groups.values()].flatMap((g) => g.evidence.map((e) => e.quote));
  // Once "modern" has been answered with a reference, the vague word has done its job.
  for (const key of settled) if (TARGET[key] && (key === 'vague-size' || groups.has(TARGET[key]))) groups.delete(key);

  let points = [...groups.values()].map((g) => settle(g, overrides[g.key]));
  const find = (key: string) => points.find((p) => p.key === key);

  // "One page" is itself the answer to "which pages?". So is naming several sections.
  const work = points.filter((p) => p.category === 'feature' && p.key !== 'site' && p.status !== 'excluded');
  const pagesKnown = groups.get('site')?.evidence.some((e) => e.value && e.firmness === 'requested');
  const inScope = (key: string) => {
    const o = overrides[key];
    return !o?.removed && (o?.status ?? find(key)?.status) === 'confirmed';
  };
  // A repair to a site they have doesn't need a page list, a design or new hosting.
  const repair = owns.size > 0 && !groups.has('site');
  const answered = (key: string) =>
    !!find(key) || (repair && ['pages', 'features', 'design', 'content', 'hosting'].includes(key)) || settled.has(key) ||
    (key === 'pages' && pagesKnown) ||
    (key === 'features' && (work.length > 0 || settled.has('vague-size'))) ||
    (key === 'design' && !!find('vague-style')) ||
    (key === 'deadline' && !!find('vague-time')) ||
    (key === 'budget' && !!find('vague-cost')) ||
    (key === 'payment' && inScope('checkout')) ||
    (key === 'content' && !!find('client-sends'));

  const quiet = (style: string, topic: string) => {
    if (find(topic)) points = points.map((p) => (p.key === style ? { ...p, question: undefined } : p));
  };
  quiet('vague-style', 'design');
  quiet('vague-time', 'deadline');
  quiet('vague-cost', 'budget');
  // How customers pay only matters once online payment is decided.
  if (find('checkout') && find('checkout')!.status !== 'confirmed') points = points.map((p) => (p.key === 'payment' && p.status === 'unclear' ? { ...p, question: undefined } : p));

  if (points.length > 0) {
    for (const d of DECISIONS) {
      if (answered(d.key) || (d.needs && !d.needs.some(inScope))) continue;
      const known: Partial<Point> = d.key === 'hosting' ? { yes: 'has', no: 'none' } : d.key === 'deadline' || d.key === 'budget' ? { no: 'none' } : {};
      points.push({
        key: d.key, category: 'decision', statement: d.label, status: 'missing', tag: 'Not mentioned',
        reason: 'The client has not said', evidence: [], question: d.question, questionHi: d.hi, ...known, effect: d.effect, priority: d.priority, source: 'checklist',
      });
    }
  }

  points = points.flatMap((p) => {
    const o = overrides[p.key];
    if (!o) return [p];
    if (o.removed) return [];
    const edited = o.status !== undefined || o.statement !== undefined || o.agreed;
    const next = { ...p, newEvidence: !!edited && p.evidence.length > o.seen };
    if (o.statement !== undefined && o.statement !== p.statement) Object.assign(next, { statement: o.statement, edited: true });
    if (o.status !== undefined && o.status !== p.status) {
      Object.assign(next, { status: o.status, edited: true, conflict: undefined, reason: 'You moved this', tag: tagFor(o.status) });
    }
    if (o.chosen && !next.conflict) Object.assign(next, { edited: true, reason: 'You chose this over the other message' });
    if (o.agreed) {
      Object.assign(next, { status: 'confirmed', tag: 'Agreed', edited: true, conflict: undefined, reason: 'You marked this as agreed by both sides' });
      if (o.statement === undefined && (p.category === 'date' || p.category === 'budget')) {
        // What was agreed is what the user saw then, not what a newer message says.
        const what = (groups.get(p.key)?.evidence[Math.max(0, o.seen - 1)] ?? p.evidence[p.evidence.length - 1])?.statement ?? '';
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
  const answers = messages.flatMap((m) => (m.answers ?? []).map((a) => ({ messageId: m.id, start: a.start, end: a.end })));
  return { points, sentences, dropped, unread: unreadParts(sentences, clauses, used, answers), open };
}

function tagFor(status: Status): Tag {
  return status === 'confirmed' ? 'Requested' : status === 'excluded' ? 'Excluded' : status === 'missing' ? 'Not mentioned' : 'Conditional';
}

export { nounHi, nounOf };

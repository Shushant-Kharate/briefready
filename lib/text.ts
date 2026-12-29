import type { Firmness, Message, Sentence } from './types';
import { read } from './words';

const ABBREVIATION = /\b(rs|inr|no|approx|e\.g|i\.e|etc|mr|mrs|ms|dr|st|vs)\.$/i;

/** Splits messages into sentences and keeps the exact position of each one. Numbered answers are split too. */
export function splitSentences(messages: Message[]): Sentence[] {
  const out: Sentence[] = [];
  for (const message of messages) {
    const cuts = new Set(message.cuts ?? []);
    let n = 0;
    let from = 0;
    const push = (to: number) => {
      const raw = message.text.slice(from, to);
      const lead = raw.length - raw.trimStart().length;
      const text = raw.trim();
      if (/[\p{L}\p{N}]/u.test(text)) {
        n += 1;
        out.push({
          id: `${message.id}s${n}`,
          messageId: message.id,
          start: from + lead,
          end: from + lead + text.length,
          text,
        });
      }
      from = to;
    };
    for (let i = 0; i < message.text.length; i += 1) {
      if (cuts.has(i) && i > from) push(i);
      const ch = message.text[i];
      if (ch === '\n') push(i + 1);
      else if ('.!?।'.includes(ch)) {
        const next = message.text[i + 1];
        const ends = next === undefined || /\s/.test(next) || ch === '।';
        const label = ch === '.' && /(?:^|\n)\s*\d{1,2}\.$/.test(message.text.slice(0, i + 1));
        if (ends && !label && !(ch === '.' && ABBREVIATION.test(message.text.slice(from, i + 1)))) push(i + 1);
      }
    }
    push(message.text.length);
  }
  return out;
}

/** Phrases that contain a cue word but don't mean what the cue usually means. Blanked before checking. */
const NOT_CUES =
  /\b(?:no later than|not later than|sooner or later|don'?t forget(?: to)?|do not forget(?: to)?|can'?t live without|not only|not (?:too|very|that|so) \w+|no doubt|no problem|no rush|no worries|why not|later(?= this| in the (?:week|month))|bhool(?:na)? mat(?: jana| jaana)?|mat bhool(?:na|o)?|kyun nahi|nahi toh?|aur kuch nahi|(?:koi )?jaldi nahi(?: hai)?|(?<!\b(?:daalo|karna|rakho|lagao|banao|lena|dena|likhna|dikhao|chahiye) )(?:hai|h) ya nahi|kaam nahi kar(?: rah[aei](?: hai)?)?|(?:allow|diya|khult[aei](?: bhi| hi)?|chalt[aei]|lagt[aei]|hot[aei]) nahi|nahi (?:diya|khult[aei]|chalt[aei]|lagt[aei]|hot[aei]|aat[aei])|koi (?:baat|problem|dikkat|issue) nahi)\b/gi;

const HEDGE =
  /\b(?:maybe|may be|perhaps|possibly|probably|might|not sure|unsure|don'?t know|do not know|undecided|haven'?t decided|someday|eventually|at some point|later|later on|in (?:the )?future|phase (?:2|two)|optional(?:ly)?|nice to have|would be (?:nice|good|great|cool)|thinking (?:of|about)|considering|ideally|if possible|shayad|baad (?:mein|me|main)|soch(?:enge| rahe| raha| rahi)|dekhenge|dekhte hain?|dekh lenge|ho sake to?h?|ya nahi|poochna padega|(?:socha|bechna|karna|banao|daalo|lagao|rakho|chahiye|lena|likhna|dikhao)(?: bhi)? th[aei]\b|not (?:a )?must\b|toh? (?:cool|great|badhiya|mast)\W*$|toh? accha(?: hai)?\W*$|phase ?(?:2|two)|can wait|chang(?:ed|ing) (?:my|our) minds? (?:about|on)|not (?:convinced|sold on)|suggest karo|not compulsory|soch ?(?:ke|kar)? bata\w*|(?:mast|accha|badhiya|cute|nice) (?:rahega|lagega|hoga)|pata nahi|pakka nahi|sure nahi|confirm nahi|decide nahi|tay nahi|aage chal ?kar)\b/i;
/** Weak hedges lose to a clear "no": "skip it, we can do it later" is still a no for this version. */
const WEAK_HEDGE = /\b(?:later|later on|baad (?:mein|me|main)|in (?:the )?future|dekhenge|dekhte hain?|aage chal ?kar)\b/gi;
/** These contain a "no" word but mean "undecided". */
const UNSURE = /\b(?:not sure|don'?t know|do not know|haven'?t decided|(?:pata|pakka|sure|confirm|decide|tay) nahi)\b/gi;
const CONDITION = /\b(?:if|unless|depending on|depends on|provided that|in case|agar)\b|\b(?:hua|ho|lage|bolega|bolegi|bole) to(?:h)?\b/i;
/** Hindi "mat" (don't) needs a verb after it or nothing. Otherwise it is an English mat. */
const MAT = "mat(?=\\s+(?:daalo|daal|rakho|rakh|dena|dijiye|karo|karna|kar|lagao|laga|banao|bana|dikhao|likhna|add karo|add karna|bhejna|chhedo|chhedna|bolna|poochna|lena|lagwana|bechna|jodna)\\b)|(?<!\\b(?:yoga|gym|floor|door|a|the|our|this) )mat(?=\\W*$)";
const NEGATION = new RegExp(
  `^\\W*na(?=\\s)|\\b(?:don'?t|do not|does not|doesn'?t|no|not|never|none|skip|without|avoid|drop|remove|leave out|exclude|except|won'?t|cancel|forget|scrap|instead of|take (?:out|off|away)|take (?:(?:it|this|that|them|the|my|our) )?(?:[\\w-]+ ){0,3}(?:out|off|away)|hold off|on hold|no longer|get rid of|ditch|do without|rather not|don'?t bother|overkill|hate|hated|(?:isn'?t|is not|not) (?:necessary|worth)|leave (?:(?:the|a|an|this|that|my|our) )?(?:[\\w-]+ ){1,4}(?:for now|for later|out|off|aside)|nahi|${MAT}|na chahiye|rehne (?:do|doo|dena|dijiye)|chhod(?:o| (?:do|doo|dena|dijiye))|bhool ja(?:o|iye)|(?:wahi|same|waisa hi) rakho|band (?:rakh\\w*|kar\\w*)|na (?:likha|likho|dikhe|dikhao|ho|aaye|rakho|daalo)|hatao|hata (?:do|doo|dena|dijiye)|nikaal (?:do|doo|dena|dijiye)|bina)\\b`,
  'i',
);
/** A Hindi "no" comes after the thing it refuses, so it doesn't run on to the next item. */
const HINDI_NO = new RegExp(`\\b(?:nahi|${MAT}|rehne|hatao|hata|nikaal)\\b`, 'i');
const EXISTING =
  /\b(?:already (?:have|has|got|had|using)|(?:had|have had) (?:a|an|the|our|one|some)|(?:cousin|friend|brother|sister|son|daughter|wife|husband|partner|colleague|someone|everyone|people) (?:says?|said|suggest(?:s|ed)|told|thinks?)|used to have|(?:old|current|existing|previous) (?:site|website|one|page) (?:has|had)|(?:banaya|banayi|banai|bani) th[aei]|wahi se|(?:is|are|was|were) getting|nobody|no one|mostly (?:on|through|via)|(?:their|competitor'?s?|other|(?:friend|cousin|sister|brother|neighbou?r|rival)(?:'?s)?) (?:site|website|page)|(?:competitors?|others?) (?:have|has)|pehle se (?:hai|bana)|purani (?:site|website)|(?:saamne|padosi|pados|doosre|dusre)(?: \w+)? wal[aei]|(?:aat[ei]|kart[aei]|let[aei]|det[aei]|bech[t][aei]|mangwat[ei]|chalat[ei]) (?:hai|hain|hu|hun|hoon|h))\b/i;
const QUESTION_START =
  /^(?:and |so |also |but |then )?(?:can|could|would|will|is|are|do|does|did|should|shall|how|what(?! (?:i|we) (?:(?:do|really|definitely|actually|mainly|just) )*(?:had|have|want|need|mean)\b)|when|which|who|where|kya|kab|kitna)\b(?! (?:have|has|be|include|contain|show|look)\b)/i;
export const REQUEST =
  /\b(?:need|needs|needed|want|wants|add|include|build|make|create|put|show|must|should|please|require|required|would like|looking for|i'?d (?:like|love)|just|only|able to|has to|have to|chahiye|banao|bana (?:do|doo|dena|dijiye)|daalo|daal (?:do|doo|dena)|lagao|laga (?:do|doo|dena)|rakho|rakh (?:do|doo|dena)|dikhao|kar (?:do|doo|dena)|karna hai|karo|hona|zaroori|zaroor|sirf|bas)\b/i;

/** A clause that is only a cue ("maybe later", "not needed") describes the clause before it. */
const NEGATIVE_TAIL =
  /^\W*(?:(?:is|are|and|but|it'?s|we)\s+)*(?:(?:not|no longer) (?:worth it|wanted)|no longer (?:needed|required|necessary)|(?:please )?take (?:it|that|this|them) (?:out|off|away)|not (?:needed|required|necessary|now|right now|for now|this time)|no need|don'?t need(?: (?:it|that|them))?|do not need(?: (?:it|that|them))?|nahi chahiye|(?:woh |wo |vo )?abhi nahi(?: chahiye)?|nahi|(?:par |lekin )?(?:hume|hame|mujhe|hum) (?:wo|woh|vo) nahi chahiye|is baar mat \w+|skip (?:karo|kar (?:do|dena|dijiye))|(?:and )?(?:i|we) (?:really )?hate(?:d)? (?:it|that|those|them)|(?:nahi )?rehne (?:do|doo|dena)|zaroorat nahi(?: hai)?)(?: (?:for now|right now|now|yet|please|abhi))?\W*$/i;
const HEDGE_TAIL =
  /^\W*(?:(?:is|are|and|but|so|we'?re|i'?m|that'?s|woh|wo|vo)\s+)*(?:maybe|perhaps|possibly|probably|later|later on|maybe later|not sure(?: yet)?|optional|if possible|nice to have|would be nice|(?:i |we )?doubt (?:it|that)|shayad|(?:shayad )?baad (?:mein|me|main)(?: dekhenge| dekhte hain?| sochenge)?|dekhenge|sochenge|(?:(?:shayad )?baad mein )?(?:soch ?(?:ke|kar)? )?bata\w*|pata nahi|not compulsory|agar (?:possible|ho sake|budget|time)\b.{0,24}|ho sake to?h?)\W*$/i;

const BOUNDARY = new RegExp(
  [
    '[,;:()]',
    '\\s[-–—]\\s',
    '\\s(?=(?:but|however|though|and then|plus|lekin|magar|warna|kyunki)\\s)',
    "\\s(?=(?:and|or)\\s+(?:maybe|perhaps|possibly|probably|no|not|don'?t|do not|skip|we|i|please|can|could|a|an|the|our|then|later|shayad)\\b)",
    "\\s(?=(?:with no|without|maybe|perhaps|possibly|no(?! longer\\b)|not(?! (?:too|very|that|so|worth|necessary)\\b)|don'?t|do not|skip|except|because|since|so that|so (?:we|i|people|customers|visitors|users)|if|agar|jisme|jismein)\\s)",
    // "bina login" refuses what follows it. "login ke bina" refuses what came before.
    '(?<!\\bke)\\s(?=bina\\s)',
    // "Instead of a contact form just put my number"
    '\\s(?=just (?:put|add|show|have|give|use)\\b)',
    '(?<=\\bke bina)\\s',
    // Hindi puts the verb last, so a new item can start right after it with no comma.
    '(?<=\\b(?:chahiye|karo|daalo|lagao|banao|rakho|hatao|nahi|(?:kar|bana|daal|laga|rakh|hata|rehne) (?:do|doo|dena)))\\s+(?!(?:chahiye|hai|hain|hoga|hogi|ho|tha|thi|the|karo|karna|karni|kar|do|doo|dena|de|ki|ka|ke|ko|jo|jaldi|abhi|tak|ya|bhi|hota|hoti|hote|to|toh|na|nahi|mein|me|please|yaar|sir|ji|bhai|rakho|daalo|lagao|banao|zaroori|zaroorat|pata|for|by|with|on|in)\\b)(?=\\S)',
  ].join('|'),
  'gi',
);
/** Something earlier in the sentence already asks for the list, so a "nahi" at the end refuses only its own item. */
const LIST_LEAD = /\b(?:need|want|with|include|including|add|have|has|jisme|jismein|chahiye|banao|build|make|create|pages?)\b/i;

/** Somebody else's idea is not yet the client's request: "my daughter was saying we need a blog". */
const HEARSAY = /\b(?:ne|log|sab|everyone|people) (?:\w+ )?(?:bola|kaha|bolte|kehte|keh rah[aei]|bol rah[aei])\b|\b(?:bol|keh|maang|mang) rah[aei] (?:hai|hain|h|tha|thi|the)\b|\b(?:was|were|is|keeps?) (?:saying|suggesting)\b/i;
/**
 * "Show the live location, but that needs another system, so leave it for phase 2": the last clause
 * refuses or postpones something it doesn't name, so it covers what came before.
 */
const POINTS_BACK = /^\W*(?:(?:lekin|but|par|isliye|so|toh?|aur|and|abhi|filhaal|ab|ya)\s+)*(?:isko|usko|ise|use|inko|unko|wo|woh|vo|ye|yeh|it|that)\b|\b(?:so|toh?|isliye) (?:(?:wo|woh|vo|usko|isko|ye|yeh) )?(?:chhod|rehne) (?:do|dena|dijiye)\W*$|\b(?:isliye|so|toh?) (?:wo|woh|vo|usko|isko) (?:nahi|mat)\b/i;
/** "Make an iPhone page.. no, leave it": the correction is a new sentence. */
const TAKES_BACK = /^\W*(?:nahi|no|arre|sorry|actually)[\s,]+(?:nahi[\s,]+)?(?:chhod|rehne|mat|leave it|skip it|forget it)|^\W*(?:nahi[\s,]+){2}(?:\S+\s+){0,2}(?:rehne|chhod)/i;
export const pointsBack = (text: string) => POINTS_BACK.test(text);

export type Clause = { start: number; end: number; text: string; firmness: Firmness; reason: string };

type Verdict = { firmness: Firmness; reason: string };

const REQUESTED: Verdict = { firmness: 'requested', reason: 'Clear request' };
const UNSURE_NO: Verdict = { firmness: 'conditional', reason: 'Not clear whether the “no” beside it covers this too' };

const spaces = (m: string) => ' '.repeat(m.length);
const blank = (text: string) => text.replace(NOT_CUES, spaces);

/** `words` gives back what the client typed for a piece of the clause. */
function cueOf(raw: string, words: (start: number, end: number) => string): Verdict | null {
  const text = blank(raw);
  const said = (m: RegExpMatchArray) => words(m.index!, m.index! + m[0].length);
  const negated = text.replace(UNSURE, spaces).match(NEGATION);
  const strongHedge = (negated ? text.replace(WEAK_HEDGE, spaces) : text).match(HEDGE);
  const condition = text.match(CONDITION);
  if (strongHedge) return { firmness: 'conditional', reason: `Hedged with “${said(strongHedge)}”` };
  if (condition) return { firmness: 'conditional', reason: `Depends on something: “${said(condition)}”` };
  if (negated) return { firmness: 'excluded', reason: `Client said “${said(negated)}”` };
  if (/^\s*so (?:that|we|i|people|customers|visitors|users)\b/i.test(text)) return { firmness: 'conditional', reason: 'Explains a reason, so check it is part of the job' };
  const existing = text.match(EXISTING);
  if (existing) return { firmness: 'conditional', reason: 'Describes something else, not a request for this job' };
  return null;
}

/**
 * Splits one sentence into clauses and decides how firm each is.
 * When a rule is unsure, it makes a clause weaker than "requested".
 */
export function readClauses(raw: string, inherited: Verdict | null = null): Clause[] {
  const reading = read(raw);
  const sentence = reading.text;
  const cuts: { at: number; next: number; mark: string }[] = [];
  for (const m of sentence.matchAll(BOUNDARY)) {
    cuts.push({ at: m.index, next: m.index + m[0].length, mark: m[0] });
  }
  const parts: { start: number; end: number; text: string; mark: string }[] = [];
  let from = 0;
  let mark = '';
  for (const cut of [...cuts, { at: sentence.length, next: sentence.length, mark: '' }]) {
    const text = sentence.slice(from, cut.at);
    if (/[\p{L}\p{N}]/u.test(text)) parts.push({ start: from, end: cut.at, text, mark });
    from = cut.next;
    mark = cut.mark;
  }

  let carry: Verdict | null = inherited;
  let afterHindiNo = false;
  const own: boolean[] = [];
  const clauses: Clause[] = parts.map((part, i) => {
    const cue = cueOf(part.text, (a, b) => {
      const [s, e] = reading.source(part.start + a, part.start + b);
      return raw.slice(s, e);
    });
    own.push(!!cue);
    let verdict: Verdict;
    if (cue) {
      verdict = cue;
      afterHindiNo = cue.firmness === 'excluded' && HINDI_NO.test(blank(part.text));
      carry = afterHindiNo ? null : cue;
    } else if (afterHindiNo && !REQUEST.test(part.text) && !/^\s*(?:but|lekin|magar)\b/i.test(part.text)) {
      verdict = UNSURE_NO;
    } else if (carry && i > 0 && /^\s*(?:and|or)\s+(?:a|an|the|our)\b/i.test(part.text) && carry.firmness === 'excluded') {
      // "No login and a contact form": hard to say whether the "no" covers both.
      verdict = UNSURE_NO;
    } else if (i === 1 && /^\s*(?:if|unless|in case|agar)\b/i.test(parts[0].text) && !/^\s*(?:but|however|lekin)\b/i.test(part.text)) {
      // "If budget allows, add a gallery": the condition covers what follows it.
      verdict = carry ?? REQUESTED;
    } else if (carry && !REQUEST.test(part.text) && !/^\s*(?:but|however|though|because|since|lekin|magar|kyunki)\b/i.test(part.text)) {
      verdict = carry;
    } else {
      carry = null;
      afterHindiNo = false;
      verdict = REQUESTED;
    }
    return { start: part.start, end: part.end, text: part.text, ...verdict };
  });

  // "Online ordering, maybe later": the cue sits after the thing it describes.
  for (let i = clauses.length - 1; i > 0; i -= 1) {
    const previous = clauses[i - 1];
    // "The shop next door has GPS tracking, but we don't want that."
    if (/\b(?:wo|woh|vo) nahi chahiye\W*$/i.test(clauses[i].text) && NEGATIVE_TAIL.test(clauses[i].text)) previous.firmness = 'requested';
    if (previous.firmness !== 'requested') continue;
    if (HEDGE_TAIL.test(clauses[i].text)) {
      previous.firmness = 'conditional';
      previous.reason = clauses[i].reason;
    } else if (NEGATIVE_TAIL.test(clauses[i].text)) {
      previous.firmness = 'excluded';
      previous.reason = clauses[i].reason;
    } else if (
      // "Gallery, blog nahi chahiye": the "nahi" may cover the whole list.
      parts[i].mark === ',' && !own[i - 1] && !REQUEST.test(previous.text) &&
      (clauses[i].reason === UNSURE_NO.reason || (clauses[i].firmness === 'excluded' && HINDI_NO.test(blank(clauses[i].text)))) &&
      !parts.slice(0, i).some((p) => LIST_LEAD.test(p.text))
    ) {
      Object.assign(previous, UNSURE_NO);
    }
  }

  for (let i = clauses.length - 1; i > 0; i -= 1) {
    const c = clauses[i];
    if (c.firmness !== 'excluded' && c.firmness !== 'conditional' || !POINTS_BACK.test(c.text) || c.reason === UNSURE_NO.reason || c.reason.startsWith('Describes')) continue;
    // When it isn't certain how far back it reaches, a point is only made unclear.
    for (let j = i - 1; j >= 0; j -= 1) {
      if (clauses[j].firmness === 'requested') Object.assign(clauses[j], { firmness: 'conditional', reason: c.reason });
      if (REQUEST.test(clauses[j].text)) break;
    }
  }
  for (const c of clauses) {
    if (c.firmness === 'requested' && HEARSAY.test(c.text) && !/\b(?:web ?)?site (?:ban\w*|chahiye)/i.test(c.text)) Object.assign(c, { firmness: 'conditional', reason: 'Someone else’s idea, so check the client wants it' });
  }

  // A question covers the sentence from the clause where the question starts.
  const asks = /\?\s*$/.test(sentence) || /\b(?:kya|na)\W*$/i.test(sentence) && /\b(?:sakte|sakta|sakti|hoga|hogi|payega|payegi|milega)\b/i.test(sentence);
  const opener = clauses.findIndex((c) => QUESTION_START.test(c.text.trim()));
  // "Need a website, what will it cost?": only the second part is a question.
  const first = opener >= 0 ? opener : clauses.findIndex((c, i) => i > 0 && /\b(?:kitna|kitne|kab|kaise|cost|charges?|possible|price)\b/i.test(c.text) && !REQUEST.test(c.text));
  if (asks || first === 0) {
    for (let i = Math.max(first, 0); i < clauses.length; i += 1) {
      if (clauses[i].firmness === 'requested') {
        clauses[i].firmness = 'question';
        clauses[i].reason = 'The client is asking, not telling';
      }
    }
  }
  return clauses.map((c) => {
    const [start, end] = reading.source(c.start, c.end);
    return { ...c, start, end };
  });
}

/** Reads every sentence. A heading such as "Not needed:" covers the lines listed under it. */
export function readMessage(sentences: Sentence[]): Map<string, Clause[]> {
  const out = new Map<string, Clause[]>();
  let heading: { verdict: Verdict; messageId: string } | null = null;
  let last: { messageId: string; clauses: Clause[] } | null = null;
  for (const s of sentences) {
    const isItem = /^\s*(?:[-*•]|\d+[.)])\s*/.test(s.text);
    if (heading && (!isItem || heading.messageId !== s.messageId)) heading = null;
    const clauses = readClauses(s.text, isItem && heading ? heading.verdict : null);
    if (last && last.messageId === s.messageId && TAKES_BACK.test(read(s.text).text)) {
      const back = last.clauses[last.clauses.length - 1];
      if (back?.firmness === 'requested') Object.assign(back, { firmness: 'excluded', reason: 'The client took this back' });
    }
    last = { messageId: s.messageId, clauses };
    out.set(s.id, clauses);
    if (/:$/.test(s.text)) {
      const verdict = cueOf(read(s.text).text, () => s.text.replace(/:$/, ''));
      if (verdict) heading = { verdict, messageId: s.messageId };
    }
  }
  return out;
}

export const isHedged = (raw: string) => {
  const text = blank(read(raw).text);
  return HEDGE.test(text.replace(WEAK_HEDGE, spaces)) || CONDITION.test(text);
};

/** Hides emails and phone numbers without moving any other character, so quotes still line up. */
export function maskContacts(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, (m) => '*'.repeat(m.length))
    .replace(/(?<![\w])\+?\d(?:[\s-]?\d){9,12}(?![\w])/g, (m) => '*'.repeat(m.length));
}

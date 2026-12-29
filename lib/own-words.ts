import { pointsBack, type Clause } from './text';
import type { Claim, Sentence } from './types';
import { read } from './words';

/**
 * The catalogue knows about 30 kinds of website work. Clients ask for far more than that:
 * "per kg rate", "holiday list", "size filter". When a clause clearly asks for something the
 * catalogue has no name for, it is listed in the client's own words instead of being left out.
 */
export const OWN = 'said:';
export const isOwn = (key: string) => key.startsWith(OWN);

/** Words that ask for something, in English and Hindi. Weaker words such as "just" are not enough here. */
export const ASK = new RegExp(
  `\\b(?:${[
    'wal[aei] (?:web ?)?site', 'dekhe', 'kare', 'dedo', 'mile', '(?:people|customers|users|visitors|clients|members|patients|students|buyers|they) (?:can|could|should|must)', 'what (?:i|we) (?:had|have) in mind', 'needs?', 'wants?', 'add', 'include', 'show', 'display', 'require', 'required', 'would like', '(?:must|should) (?:have|show)', '(?:change|update|put|move|replace) (?:the|my|our|a|an)', "i'd (?:like|love)", 'fix', 'update', 'redesign', 'redo',
    'chahiye', 'dikhao', 'dikhe', 'daalo', 'da+l(?: bhi)? (?:do|dena|dijiye|sak\\w+)', 'lagao', 'laga(?: bhi)? (?:do|dena|dijiye)', 'rakho', 'banao', 'bana (?:do|dena|dijiye)',
    'likhna', 'likh (?:do|dena|dijiye)', 'likha (?:ho|hona|hua)', 'jodna', 'jod (?:do|dena)', 'badalna', 'badal (?:do|dena|sak\\w+)', 'poochna', 'batana hai',
    'kar(?:o|na|ni|wana)', 'karna hai', 'kar (?:do|dena|dijiye|sak\\w+)', '\\w+ sake', 'sake', 'aa ?jaye', 'aaye', 'mil ?jaye', 'ho jaye', 'jaye', 'jani chahiye',
    'bhare', 'bheje', 'dabaye', 'poochh? le', 'khule', 'lag sake', 'ho sake', 'bechna', 'lena hai', 'dena hai', 'de (?:do|dena)', 'hona', 'zaroori',
  ].join('|')})\\b|(?<!\\b(?:na|jo) )\\bho(?=\\s+(?:with|aur|and)\\b|\\W*$)`,
  'i',
);
/** A refusal of work, not just a sentence with "nahi" in it ("it does not open", "I have no one to do it"). */
const REFUSE = /\b(?:nahi (?:bhi )?(?:chahiye|lena|leni|dena|deni|rakho|likhna|daalo|dikhao|karna|karni|lagao|banao|hona)|(?:chahiye|lena|dena|likhna|daalo|dikhao|bechna|karna|rakho|banao|online) (?:bhi )?nahi|mat|rehne do|rehne dena|chhod (?:do|dena|dijiye)|zaroorat nahi|jhanjhat nahi|bina|no|without|don'?t (?:need|want|add|include|show)|do not (?:need|want|add|include|show)|not needed|skip|remove|leave out|avoid|forget|scrap|instead of|leave [^.]*(?:for now|for later|out|off|aside)|band rakh\w*|na (?:likha|likho|dikhe|dikhao|ho|rakho|daalo))\b|\bnahi\W*$/i;

/** Money, timing and small talk belong to other rules or to nobody. */
const NOT_WORK = /\b(?:cost|quotation|quote (?:bhej|do|batao|karo)|kharcha|suggest|charge \d+|kitna|kitne|loge|lagega|lagenge|paise|paisa|price batao|mehe?nga|mahanga|sasta|budget|jaldi|urgent|possible|payega|call me|let me know|confuse|monthly(?! fees)|professional|look|bhejna hai|discount|advance de|access|theme|colou?r|flexible|rather|chalega|chalegi|whichever|cheaper|design (?:theek|accha))\b/i;
const TIMING = /\b(?:se pehle|usse pehle|tak|ke andar|deadline|asap|kal|today|tomorrow|shuru|go live)\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w* (?:end|mid|start|first)\b|^\W*\d+ (?:days?|weeks?|months?|hafte|mahine|din)\b/i;
/** Something on the client's present site is broken or slow. */
const BROKEN = /\b(?:kaam nahi kar|not working|broken|toot (?:gay|rah)\w*|error|(?:bahut |very |itna )?slow (?:load|khul|chal|hai|h\b))/i;
/** Things a site can hold. A short phrase naming one is a list item even without a verb. */
export const ITEM = /\b(?:lists?|photos?|page|section|form|button|links?|rates?|timings?|info|details|number|videos?|gallery|jaankari|jankari|rules|prices?|fees|charges|policy|calendar|products?|certificates?|address|stories|dates|payment|menu|schedule|batches)\b/i;
const REMOVE = /\b(?:hatao|hata (?:do|doo|dena|dijiye)|remove|nikaal (?:do|dena))\b/i;
const LEAVE = /\b(?:(?:wahi|same|waisa hi) rakho|mat chhed\w+|haath mat|don'?t touch|do not touch)\b/i;
const HELLO = /^\W*(?:hope (?:you|all)|namaste|namaskar|pranam|hello|hi|hey|dear|thanks?|kyunki|because|since)\b/i;
/** "We sell phones", "orders come on WhatsApp": how things are today, not a request. */
const FACT = /\b(?:\w+t[eia]|rah[aei]|gay[aei]|hu[aei]|chuk[aei]) (?:hai|hain|hu|hun|hoon|hoo|h|tha|thi|the)\W*$|\b(?:hu|hun|hoon)\W*$|\bke liye\W*$|\b(?:lenge|lungi|lunga)\W*$|\bwahi se\b|\b(?:already|abhi tak|pehle se)\b|\b(?:shop|store|dukaan|business|company|firm|unit) (?:hai|hain|h)\b/i;

const LEAD = /^(?:[^\p{L}\p{N}₹]+|what (?:i|we) (?:had|have) in mind(?: is)?(?: that)?|what (?:i|we) want is(?: that)?|instead of|(?:people|customers|users|visitors|clients|buyers|they) (?:can|could|should|must)(?: be able to)?|(?:forget|scrap)(?: about)?|(?:h|hai|hain|hi|toh?|and|aur|or|ya|plus|also|bhi|jisme|jismein|jahan|jaha|jis|jisse|isliye|to|toh|so|but|lekin|par|pe|mein|me|with|ki|ka|ke|ko|ek|a|an|the|our|my|bas|sirf|just|please|pls|we|i|you|needs?|wants?|would|like|add|show|display|include|have|has|should|must|can|build|make|create|put|mujhe|hum|humko|usme|usmein|uske|unka|unki|uska|uski|baaki|bhai|haan|matlab|some|freelancer|jaise|nahi|no|not|without|bina|don't|koi|pehle socha tha)(?![\p{L}\p{M}\p{N}])|(?:web ?site|site|page|home ?page) (?:pe|par|mein|me|should|must|ka|ki|ke|to)(?![\p{L}\p{M}\p{N}]))/iu;
const TRAIL = /(?:[^\p{L}\p{M}\p{N})%]+|(?<![\p{L}\p{M}\p{N}])(?:toh? (?:mast|accha|badhiya|cute|nice) \w+|chahiye|hai|hain|h|ho|hona|hoga|hogi|jaye|jaaye|jani|jana|do|doo|dena|deni|dijiye|de|bhi|to|toh|please|pls|also|too|zaroor|zaroori|must|saath|sath|with|daalo|daal|dal|laga|lagao|dikhao|dikhe|dikh|likhna|likh|likha|rakho|rakh|karo|kar|karna|karni|banao|bana|aa|aaye|mil|sake|na|nahi|mat|rehne|chhod|needed|abhi|bilkul|isliye|bas|zaroorat|jodna|jod|jhanjhat|wo|woh|vo|ye|yeh|usko|unko|lena|leni|is baar|ke|ki|ka|in|on|for|pe|par|mein|(?<!about )me|at|to|by|abhi \w+ ne pass|padegi|padega))$/iu;
const EMPTY = new Set('website site web page pages naya nayi new purani purana old simple basic proper modern good nice accha sab sabhi all everything kuch it them this that ye yeh wo woh vo bhai option kaam work thing things chiz cheez ho online version poori pura not redo our itna hi kiya padegi likhna is baar time one ones husband wife partner sister brother cousin friend friends mother father mom dad boss beti beta bete didi mummy papa son daughter family check see call think ask tell help try start longer anymore sun suno pehle phir ab aap hum main i we you he she they my mere mera meri apna apne apni soch liya liye karke aaram upi card cards cash gpay iss agar if easy dono theek wala wali wale'.split(' '));

/** "Actually, add a blog": a piece made only of these is how people talk, not something to build. */
const CHATTER = /^\W*(?:(?:actually|basically|honestly|yes|yeah|yep|yup|no|nope|ok(?:ay)?|sure|great|perfect|cool|fine|hmm+|btw|by the way|well|wait|sorry|thanks?|thank you|first(?:ly)?|first of all|second(?:ly)?|next|last(?:ly)?|finally|one more thing|one last thing|another thing|ek aur|ek cheez|cheez|also|anyway|sir|madam|ma'?am|ji|haan|bhai(?:ya)?|bro|dear|yaar|dost|didi|suno|dekho|dekhiye|theek|arre|achh?a|acha|please|plz)\b\W*)+$/i;

/** A title over a list, not an item in it. */
export const HEADING = /^\W*(?:requirements?|features?|pages?|sections?|details?|scope|budget|deadline|timeline|notes?|must[- ]haves?|nice[- ]to[- ]haves?|content)\W*$|:\s*$/i;
/** "We talked at home and now...": what happened, not what to build. */
const STORY = /^(?:talked|spoke|discussed|thought|met|checked|heard|saw|changed (?:my|our) minds?|bol rah[aei])\b/i;

/** "Usko update", "wo bolega": it points at something said elsewhere, so on its own it names no work. */
const POINTER = /^(?:usko|isko|unko|inko|use|ise|aap|wo|woh|vo|ye|yeh|sabse pehle|pehle|ab|it|this|that|he|she)\b/i;
/** "Need to check with my husband" is about the client, not the site. */
const HOMEWORK = /\b(?:need|have|want) to (?:check|ask|think|see|talk|speak|discuss|confirm|decide)\b|\b(?:poochh?|puch|soch) ?(?:ke|kar)\b|\bi doubt\b/i;

const MAX_WORDS = 14;

/** `key` says what was read there. The words "website" and "site" don't use up what is asked for beside them. */
export type Taken = { sentenceId: string; start: number; end: number; key?: string };

/** False when only verbs and small words are left, as in "daal do". */
function says(text: string): boolean {
  let rest = text;
  for (let m = rest.match(TRAIL); m && m[0]; m = rest.match(TRAIL)) rest = rest.slice(0, -m[0].length);
  return rest.split(/\s+/).some((w) => w.replace(/[^\p{L}]/gu, '').length > 1 && !EMPTY.has(w.toLowerCase()));
}

/** `taken` is what the catalogue already read, as positions inside each sentence. */
export function ownWords(sentences: Sentence[], clauses: Map<string, Clause[]>, taken: Taken[], hasSite: Set<string> = new Set(), newSite = false): Claim[] {
  const out: Claim[] = [];
  for (const s of sentences) {
    if (HEADING.test(s.text)) continue;
    const item = /^\s*(?:[-*•]|\d+[.)])\s/.test(s.text);
    const list = clauses.get(s.id) ?? [];
    const mine = taken.filter((t) => t.sentenceId === s.id);
    const asks = list.map((c) => c.firmness === 'requested' && ASK.test(read(s.text.slice(c.start, c.end)).text));
    // "Tour packages, enquiry form, reviews": beside something the catalogue knows, short neighbours are items too.
    const listy = newSite && list.length > 1 && mine.some((t) => t.key && t.key !== 'site') && !/^\W*(?:we|i|hum|main|my|our|mer[aei]|hamar[aei])\b/i.test(read(s.text).text) && list.every((c) => s.text.slice(c.start, c.end).trim().split(/\s+/).length <= 9);
    const lead = asks.some(Boolean) || listy || /:/.test(s.text);
    const whole = (c: Clause, statement: string, sure: boolean) => {
      const raw = s.text.slice(c.start, c.end);
      const excerpt = raw.trim();
      const at = c.start + raw.indexOf(excerpt);
      out.push({ category: 'feature', key: `${OWN}${s.messageId}:${s.start + at}`, statement: `${statement} “${excerpt}”`, sentenceId: s.id, excerpt, at, source: 'rules', ...(sure ? { sure } : {}) });
    };
    list.forEach((c, i) => {
      const raw = s.text.slice(c.start, c.end);
      const reading = read(raw);
      const text = reading.text;
      const refused = c.firmness === 'excluded';
      const after = list[i + 1] ? read(s.text.slice(list[i + 1].start, list[i + 1].end)).text : '';
      if (HELLO.test(text) || HOMEWORK.test(text)) return;
      if (LEAVE.test(text)) return whole(c, 'Leave alone:', false);
      if (BROKEN.test(text) && !/\b(?:purani|old)\b/i.test(text) && (c.firmness !== 'conditional' || c.reason.startsWith('Describes'))) return whole(c, 'Fix:', true);
      if (c.reason.startsWith('Describes something else') || c.reason.startsWith('Explains a reason')) return;
      if (c.reason.startsWith('Not clear whether') || /\bko nahi\W*$/i.test(text)) return;
      if (refused && /\bbina\W*$/i.test(text) && !lead) return;
      if (refused && (pointsBack(text) || /\b\w+eg[ai] nahi\b|\bsocha\b|\bkisi ne\b|\bnahi kiya\W*$/i.test(text))) return;
      const count = raw.trim().split(/\s+/).length;
      const named = newSite && count <= 10 && ITEM.test(text) && !/\b(?:hai|hain|h|tha|thi|kitna|kya)\b/i.test(text);
      const listed = c.firmness === 'requested' && (lead && count <= 10 || named || item && count <= MAX_WORDS) && !/^\W*nahi toh?\b|^\W*\S+ wal[aei]\W*$/i.test(text);
      const removes = refused && hasSite.has(s.messageId) && REMOVE.test(text);
      const tail = !/\bnahi\b/i.test(text) && c.reason === list[i + 1]?.reason && REFUSE.test(after);
      // "Not needed: mortgage calculator"
      const under = refused && /^\W*(?:not (?:needed|required|wanted)|don'?t need|nahi chahiye)\s*:/i.test(read(s.text).text) || i > 0 && c.reason === list[i - 1].reason && REFUSE.test(read(s.text.slice(list[i - 1].start, list[i - 1].end)).text) && s.text.slice(list[i - 1].end, c.start).includes(':');
      if (removes || under) void 0;
      else if (refused ? !REFUSE.test(text) && !tail : !ASK.test(text) && !listed) return;
      if (!item && (FACT.test(text) || !ASK.test(text) && /\b(?:hai|hain|h|hu|tha|thi|i'm|i am|we are)\b/i.test(text.replace(/\bhai ya nahi\b/i, ''))) && !refused) return;
      if (c.firmness === 'question' && !/\b(?:kar|add|laga|option|bana|daal|dal|have|include|show|can (?:we|you))\b/i.test(text)) return;

      const pieces: [number, number][] = [];
      let from = 0;
      for (const m of text.matchAll(/\s+(?:aur|and|plus|with|ya|or|ke saa?th)\s+|\s*[&+/]\s+/gi)) {
        pieces.push([from, m.index]);
        from = m.index + m[0].length;
      }
      pieces.push([from, text.length]);

      if (item && s.text.slice(0, c.start).endsWith('(')) return;
      // "EMI calculator wali site chahiye", "photos daalni hai website pe": keep what stands before the word "site".
      for (const p of pieces) {
        // "Hamare school ki website mein notice board": what comes after belongs on the site.
        const on = text.slice(...p).match(/^.*?\b(?:web ?)?site (?:pe|par|mein|me|on|in) +(?=\S)/i);
        if (on && says(text.slice(p[0] + on[0].length, p[1]))) p[0] += on[0].length;
        const m = text.slice(...p).match(/^(.*?)\s+(?:wal[aei]\s+(?:web ?)?site\b|(?:web ?)?site (?:pe|par|mein|me)\W*$)/i);
        if (m && !/^\W*(?:mer[aei]|hamar[aei]|humar[aei]|my|our|purani|purana)\b/i.test(m[1]) && (/wal[aei]\s+(?:web ?)?site\b/i.test(m[0]) || ASK.test(m[1]))) {
          const after = m[1].match(/^.*\b(?:ke|k) liye\s+/i)?.[0].length ?? 0;
          if (m[1].length > after) { p[1] = p[0] + m[1].length; p[0] += after; }
        }
      }
      for (let [a, b] of pieces) {
        const open = a;
        const close = b;
        for (let m = text.slice(a, b).match(LEAD); m && m[0]; m = text.slice(a, b).match(LEAD)) a += m[0].length;
        const refersBack = i > 0 && /\b(?:unk[aie]|usk[aie])\b/i.test(text.slice(open, a));
        for (let m = text.slice(a, b).match(TRAIL); m && m[0]; m = text.slice(a, b).match(TRAIL)) b -= m[0].length;
        const piece = text.slice(a, b);
        const words = piece.split(/\s+/).filter(Boolean);
        if (!words.length || words.length > MAX_WORDS) continue;
        if (!words.some((w) => w.replace(/[^\p{L}]/gu, '').length > 1 && !EMPTY.has(w.toLowerCase()))) continue;
        if ((POINTER.test(piece) && words.length <= 3 || /^sabse pehle\b/i.test(piece))) continue;
        if (NOT_WORK.test(piece) || TIMING.test(piece) || CHATTER.test(piece) || STORY.test(piece) || /^call$/i.test(piece)) continue;
        const short = i > 0 && words.length <= 5 && /^(?:change|update|theek|fix)\b/i.test(piece);
        // "The form is broken, will you fix it?" is one request.
        if (short && i > 0 && BROKEN.test(read(s.text.slice(list[i - 1].start, list[i - 1].end)).text)) continue;
        const removing = removes && REMOVE.test(text.slice(open, close));
        if (removing) a += text.slice(a, b).match(/^(?:remove|hatao)\s+(?:the\s+)?/i)?.[0].length ?? 0;
        const verb = removing ? 'Remove:' : 'Include';
        const [x, y] = reading.source(a, b);
        // "I sell used phones, unki listing dalni hai": "their" needs the words before it.
        const back = (refersBack || short) && !mine.some((t) => t.start < c.start && t.end > list[i - 1].start) ? list[i - 1].start + s.text.slice(list[i - 1].start).search(/\S/) : -1;
        const start = c.start + x;
        const end = c.start + y;
        if (mine.some((t) => t.start < end && t.end > start)) continue;
        const excerpt = s.text.slice(start, end);
        // "Not needed" on its own says nothing about what.
        if (excerpt.replace(/[^\p{L}]/gu, '').length < 3) continue;
        out.push({ category: 'feature', key: `${OWN}${s.messageId}:${s.start + start}`, ...(removes ? { sure: true } : {}), statement: `${verb} “${back >= 0 ? s.text.slice(back, end) : excerpt}”`, sentenceId: s.id, excerpt, at: start, source: 'rules' });
      }
    });
  }
  return out;
}

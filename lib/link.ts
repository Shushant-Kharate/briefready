import { z } from 'zod';
import { DECISIONS, VAGUE } from './catalog';
import type { Asked, Lang } from './types';

/** One question as the client sees it. `options` are taps; every question also takes typed words. */
export type LinkQuestion = { text: string; options: string[] };

const YES_NO: Record<Lang, string[]> = { en: ['Yes', 'No', 'Not sure'], hi: ['Haan', 'Nahi', 'Pakka nahi'] };

/** Tap labels for questions that offer a choice. Each one is a word the reply reader knows. */
const OPTIONS: Record<string, Record<Lang, string[]>> = {
  'ordering-method': { en: ['WhatsApp', 'Checkout on the site'], hi: ['WhatsApp', 'Site par checkout'] },
  payment: { en: ['Online', 'On delivery or pickup'], hi: ['Online', 'Order milne par'] },
  'form-destination': { en: ['Email', 'WhatsApp', 'Sheet'], hi: ['Email', 'WhatsApp', 'Sheet'] },
  'booking-method': { en: ['Automatically', 'I will confirm each one'], hi: ['Apne aap', 'Main khud confirm karunga'] },
  'menu-format': { en: ['PDF link', 'On the page'], hi: ['PDF link', 'Page par'] },
};

const shape = z.object({
  v: z.literal(1),
  l: z.enum(['en', 'hi']),
  // A question the app knows is sent as its key. Any other is sent as [text, 1 if it is a yes or no question].
  q: z.array(z.union([z.string().max(40), z.tuple([z.string().min(1).max(400), z.union([z.literal(0), z.literal(1)])])])).min(1).max(20),
});

const standard = (key: string, lang: Lang) => {
  const known = DECISIONS.find((d) => d.key === key) ?? VAGUE.find((v) => v.key === key);
  return known && (lang === 'hi' ? known.hi : known.question);
};

/** The link holds only the questions, after the #, which browsers never send to a server. */
export function encodeLink(asked: Asked[], lang: Lang): string {
  const q = asked.map((a) => (standard(a.key, lang) === a.text ? a.key : [a.text.slice(0, 400), a.yes || a.no ? 1 : 0]));
  const bytes = new TextEncoder().encode(JSON.stringify({ v: 1, l: lang, q }));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeLink(hash: string): { lang: Lang; questions: LinkQuestion[] } | null {
  try {
    const raw = hash.replace(/^#/, '').replace(/-/g, '+').replace(/_/g, '/');
    if (!raw || raw.length > 12_000) return null;
    const { l, q } = shape.parse(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(raw), (c) => c.charCodeAt(0)))));
    const questions = q.map((item) => {
      if (Array.isArray(item)) return { text: item[0], options: item[1] ? YES_NO[l] : [] };
      const text = standard(item, l);
      if (!text) throw new Error('Unknown question');
      const yesNo = item === 'hosting';
      return { text, options: OPTIONS[item]?.[l] ?? (yesNo ? YES_NO[l] : []) };
    });
    return { lang: l, questions };
  } catch {
    return null;
  }
}

export type LinkAnswer = { option?: string; text?: string };

/** The client's answers as a short numbered message, in the form the reply box reads. */
export function replyText(answers: LinkAnswer[]): string {
  return answers
    .map((a, i) => {
      const typed = a.text?.replace(/\s+/g, ' ').trim();
      const words = [a.option, typed].filter(Boolean).join(', ');
      return words && `${i + 1}. ${words}`;
    })
    .filter(Boolean)
    .join('\n');
}

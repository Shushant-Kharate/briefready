/** Everyday wording for the screen. The brief and the history keep the full statements. */

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** 'Include “timing”' reads as "Timing", and 'Client mentioned 20k. You have not…' as "Budget: 20k". */
export function title(statement: string): string {
  return statement
    .replace(/^Include “([\s\S]+)”$/, (_, words) => upper(words))
    .replace(/ You have not accepted this yet\.$/, '')
    .replace(/^Client mentioned (.+)\.$/, 'Budget: $1')
    .replace(/^(Client .+)\.$/, '$1');
}

export const why = (reason: string) => reason.replace(/^Hedged with/, 'Not definite. The client said').replace(/^Depends on something:/, 'It depends. The client said');

/** The message with the tap-to-answer link under it, as it goes to the client. */
export const withLink = (text: string, url: string, lang: 'en' | 'hi') => (url ? `${text}\n\n${lang === 'hi' ? 'Ya yahan tap karke jawab dein:' : 'Or tap your answers here:'}\n${url}` : text);

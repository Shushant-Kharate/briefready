/** Scores shown on the results page. Copied from test runs, never typed in from memory. See tests/evaluate.test.ts. */
export type Score = { supported: [number, number]; found: [number, number]; keptOut: [number, number] };

export const ENGLISH: { name: string; score: Score; note: string }[] = [
  { name: '15 requests kept apart, first run (Round 2)', score: { supported: [36, 39], found: [36, 36], keptOut: [11, 13] }, note: 'The fair score' },
  { name: '25 requests used for tuning, first run (Round 2)', score: { supported: [51, 54], found: [51, 54], keptOut: [25, 25] }, note: 'Partly tuned' },
  { name: 'All 40 after fixes (Round 3)', score: { supported: [92, 92], found: [92, 92], keptOut: [38, 38] }, note: 'Shows the misses were fixed' },
];

export type MixedRun = { name: string; note: string; unseen: boolean; messages: number; score: Score; facts: [number, number]; quotes: [number, number] };

/** Mixed Hindi and English, 29 December 2026. tests/fair holds every message, answer, output and mark behind these. */
export const MIXED: MixedRun[] = [
  { name: 'Set 1, first run', note: 'New messages, rules as first built', unseen: true, messages: 40, score: { supported: [50, 61], found: [43, 123], keptOut: [34, 36] }, facts: [21, 37], quotes: [118, 118] },
  { name: 'Set 1, after fixes', note: 'Not a fair score: the fixes were written from these messages', unseen: false, messages: 40, score: { supported: [139, 142], found: [104, 123], keptOut: [36, 36] }, facts: [33, 37], quotes: [227, 227] },
  { name: 'Set 2, first run', note: 'New messages. The fixes had made refusals worse, so those rules were rewritten', unseen: true, messages: 40, score: { supported: [95, 123], found: [82, 122], keptOut: [25, 37] }, facts: [24, 37], quotes: [206, 206] },
  { name: 'Set 3, first run', note: 'New messages, before an independent review of the app', unseen: true, messages: 40, score: { supported: [96, 119], found: [80, 114], keptOut: [33, 38] }, facts: [28, 37], quotes: [205, 205] },
  { name: 'Set 4, first run', note: 'New messages, before two more reviews of the app', unseen: true, messages: 40, score: { supported: [89, 116], found: [79, 110], keptOut: [26, 37] }, facts: [27, 38], quotes: [194, 194] },
  { name: 'Set 5, first run', note: 'New messages. The fair score for the app as it is today', unseen: true, messages: 40, score: { supported: [114, 135], found: [90, 118], keptOut: [33, 34] }, facts: [27, 35], quotes: [218, 218] },
];

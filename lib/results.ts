/** Scores shown on the results page. Copied from test runs, never typed in from memory. See tests/evaluate.test.ts. */
export type Score = { supported: [number, number]; found: [number, number]; keptOut: [number, number] };

export const ENGLISH: { name: string; score: Score; note: string }[] = [
  { name: '15 requests kept apart, first run (Round 2)', score: { supported: [36, 39], found: [36, 36], keptOut: [11, 13] }, note: 'The fair score' },
  { name: '25 requests used for tuning, first run (Round 2)', score: { supported: [51, 54], found: [51, 54], keptOut: [25, 25] }, note: 'Partly tuned' },
  { name: 'All 40 after fixes (Round 3)', score: { supported: [92, 92], found: [92, 92], keptOut: [38, 38] }, note: 'Shows the misses were fixed' },
];

export type MixedRun = { date: string; messages: number; fromPeople: number; fromAi: number; score: Score; refused: [number, number]; facts: [number, number]; quotes: [number, number] };

/** Set once, by the first run on messages the rules had never seen. */
export const MIXED: { first?: MixedRun; after?: MixedRun } = {};

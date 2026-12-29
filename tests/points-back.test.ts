import { describe, expect, it } from 'vitest';
import { analyze } from '../lib/analyze';

const points = (text: string) => analyze([{ id: 'm1', text }]).points;
const confirmed = (text: string) => points(text).filter((p) => p.status === 'confirmed').map((p) => p.statement);
const status = (text: string, key: string) => points(text).find((p) => p.key === key)?.status;

/** All of these were once confirmed by mistake. A refused or undecided item must never reach the checklist. */
describe('a refusal that only says "it" or "that"', () => {
  it.each([
    ['Website chahiye. Live tracking bhi dikhao, lekin wo alag system hai, isko phase 2 me rakhte hai.', /tracking/i],
    ['Website chahiye. Matching automatic hona chahiye ya manual, ye abhi decide nahi kiya.', /matching|manual/i],
    ['Website chahiye. iPhone ka alag page bana do.. nahi chhodo alag page nahi.', /iphone|alag/i],
    ['Website chahiye. Pickup ka form bhi... nahi nahi pickup rehne do.', /pickup/i],
    ['I want a website. Payment can wait, maybe phase 2.', /payment/i],
  ])('%s', (text, never) => {
    expect(confirmed(text)).toContain('Build a website');
    expect(confirmed(text).filter((s) => never.test(s))).toEqual([]);
  });
  it('leaves the rest of the list alone', () => {
    expect(confirmed('Website chahiye jisme route list aur gallery ho. Tracking bhi dikhao, lekin isko phase 2 me rakhte hai.')).toEqual(expect.arrayContaining(['Include “route list”', 'Add a photo gallery']));
  });
});

describe('wishes that are not the client’s request', () => {
  it.each([
    ['Website chahiye. Blog section my daughter was saying, but nobody will write so chhod do.', 'blog'],
    ['Website चाहिए। बेटी ने बोला online order भी रखो, फिर सोचा अभी नहीं।', 'ordering'],
    ['Website chahiye. Video daalna hai ya nahi, wo baad mein batayenge.', 'video'],
    ['Website chahiye. Logo wahi rakhna, usko mat chhedna.', 'logo'],
  ])('%s', (text, key) => expect(status(text, key)).not.toBe('confirmed'));
});

describe('changes to an old site', () => {
  it('lists what to remove, not a new website', () => {
    const got = confirmed('Purani website hai lekin clinic wala page hatana hai aur charges add karne hai.');
    expect(got.some((s) => s.startsWith('Remove:') && /clinic wala page/.test(s))).toBe(true);
    expect(got).not.toContain('Build a website');
  });
  it('knows that "forget the old one, make a new one" is a new website', () => {
    expect(status('एक website है पर उसका password किसी के पास नहीं है। वो वाली भूल जाओ, नई बनाओ।', 'site')).toBe('confirmed');
  });
});

describe('everyday Hindi ways to say no or not sure, from the fourth fair test', () => {
  it.each([
    ['Portfolio site chahiye. Blog vlog kuch nahi.', /blog/i],
    ['Website chahiye. Aam public ke liye kuch nahi chahiye.', /public/i],
    ['Site chahiye. Diet plan bechna bhi tha but chhod do.', /diet/i],
    ['Website chahiye, na testimonials.', /review/i],
    ['Website chahiye. Saamne wale ne site banwayi hai usme app bhi hai.', /app/i],
    ['Website chahiye. Meri beti bol rahi thi ki video bhi daalo.', /video/i],
    ['Website chahiye. Insta feed auto aa jaye to cool but not must.', /insta|social/i],
  ])('%s', (text, never) => {
    expect(confirmed(text)).toContain('Build a website');
    expect(confirmed(text).filter((s) => never.test(s))).toEqual([]);
  });
  it('"aur kuch nahi" still means nothing else, not a refusal of the list', () => {
    expect(confirmed('Website chahiye. Bas gallery chahiye, aur kuch nahi.')).toContain('Add a photo gallery');
  });
});

import { describe, expect, it } from 'vitest';
import { analyze } from '../lib/analyze';
import { buildBrief, buildMessage } from '../lib/brief';

const points = (text: string) => analyze([{ id: 'm1', text }]).points;
const own = (text: string, status: string) => points(text).filter((p) => p.key.startsWith('said:') && p.status === status).map((p) => p.statement);
const at = (text: string, key: string) => points(text).find((p) => p.key === key);

describe('work the catalogue has no name for', () => {
  it.each([
    ['Gym ke liye website chahiye, timing aur fees dikhani hai, login nahi chahiye, 20k tak', 'confirmed', ['Include “timing”', 'Include “fees”']],
    ['Website chahiye. Fees mat likhna.', 'excluded', ['Include “Fees”']],
    ['Need a website with a gallery, loyalty cards.', 'confirmed', ['Include “loyalty cards”']],
    ['योगा class के लिए website चाहिए, timing और fees के साथ', 'confirmed', ['Include “timing”', 'Include “fees”']],
  ])('%s [%s]', (text, status, expected) => expect(own(text, status)).toEqual(expected));

  it.each([
    'Hello, main ek teacher hoon, website chahiye.',
    'Website chahiye. Hum ghar se kaam karte hain.',
    'Website chahiye, 20k ke andar, 2 hafte mein.',
    'Website chahiye. Monthly nahi, one time cost batao.',
  ])('does not turn introductions, facts, money or timing into work: %s', (text) => {
    expect([...own(text, 'confirmed'), ...own(text, 'excluded')]).toEqual([]);
  });

  it.each(['Actually, add a blog.', 'Yes please, add a blog.', 'Btw, we need a blog.', 'Hmm, one more thing, add a blog.', 'Ji sir, blog laga dijiye.', 'First of all, blog chahiye.'])('does not list how people talk as work: %s', (reply) => {
    const got = analyze([{ id: 'm1', text: 'Website chahiye.' }, { id: 'm2', text: reply }]).points.filter((p) => p.status === 'confirmed').map((p) => p.statement);
    expect(got.sort()).toEqual(['Add a blog', 'Build a website']);
  });

  it('is quoted once in the brief and named in the message', () => {
    const p = points('Website chahiye jisme per kg rate dikhe.');
    expect(buildBrief(p, 'text')).toContain('- Include “per kg rate”\n');
    expect(buildMessage(p, [], 'hi')).toContain('website, “per kg rate”');
  });
});

describe('work on a site that already exists', () => {
  it('lists the fault and does not add a new form or site', () => {
    const p = points('site ka contact form kaam nahi kar raha, fix kar doge?');
    expect(p.filter((x) => x.status === 'confirmed').map((x) => x.statement)).toEqual(['Fix: “site ka contact form kaam nahi kar raha”']);
  });
  it('keeps "do not touch" as out of scope', () => {
    expect(own('Current site ka banner change kar do. Baaki site ko haath mat lagana.', 'excluded')).toEqual(['Leave alone: “Baaki site ko haath mat lagana.”']);
  });
});

describe('undecided work is never confirmed', () => {
  it.each([
    ['Website chahiye. Video ka option abhi daalein ya nahi, soch ke bataunga.', 'video'],
    ['Site chahiye. Reviews Google se aa jaye agar possible ho toh.', 'testimonials'],
  ])('%s', (text, key) => expect(at(text, key)?.status).toBe('unclear'));
});

describe('dates and amounts', () => {
  it.each([
    ['Website May se pehle chahiye.', 'deadline'],
    ['Website April mid tak live chahiye.', 'deadline'],
    ['Website October end tak chahiye.', 'deadline'],
    ['Website chahiye, 15th tak ho jaye.', 'deadline'],
    ['Website chahiye. 6000 tak ho jayega?', 'budget'],
    ['Website chahiye, 20 22 hazar me.', 'budget'],
    ['Website चाहिए, budget ग्यारह हज़ार', 'budget'],
  ])('%s', (text, key) => expect(at(text, key)?.tag).toBe('Client asks'));
  it('does not take the wedding day as the deadline', () => {
    expect(at('Shaadi hai 14 February ko, website chahiye. January first week tak ready chahiye.', 'deadline')?.statement).toContain('January first week');
  });
});

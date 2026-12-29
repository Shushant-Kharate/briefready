import { describe, expect, it } from 'vitest';
import { analyze, quoteId } from '../lib/analyze';
import { cutsFor, matchAnswers } from '../lib/answers';
import { asked, defaultQuestions, questions } from '../lib/brief';
import type { Asked, Message, Override } from '../lib/types';

const CAFE = 'We need a one-page site with our menu and a WhatsApp button. Make it modern. Maybe online ordering later. Can we go live by Friday?';

/** Sends the five default questions, then reads the reply the way the app does. */
function converse(request: string, reply: string, overrides: Record<string, Override> = {}) {
  const first: Message = { id: 'm1', text: request };
  const before = analyze([first], [], overrides).points;
  const list = asked(before, defaultQuestions(questions(before)));
  const match = matchAnswers(reply, list);
  const second: Message = { id: 'm2', text: reply, answers: match.answers, cuts: cutsFor(reply, match.answers) };
  const result = analyze([first, second], [], overrides);
  return { list, match, ...result, at: (key: string) => result.points.find((p) => p.key === key) };
}
const said = (reply: string, list: Asked[]) => matchAnswers(reply, list).answers.map((a) => [a.key, reply.slice(a.start, a.end)]);
const five = ['ordering', 'deadline', 'menu-format', 'content', 'vague-style'];

describe('five answers in one short message', () => {
  it('asks the five questions the replies below answer', () => {
    expect(converse(CAFE, 'x').list.map((q) => q.key)).toEqual(five);
  });
  it('settles all five without retyping', () => {
    const r = converse(CAFE, '1 yes, 2 no, 3 PDF, 4 I will send them Thursday, 5 zomato.com');
    expect(r.match.how).toBe('numbers');
    expect(r.open).toEqual([]);
    expect(r.at('ordering')).toMatchObject({ status: 'excluded' });
    expect(r.at('deadline')?.statement).toMatch(/Friday, but it can move/);
    expect(r.at('menu-format')).toMatchObject({ status: 'confirmed', statement: 'Link to the supplied PDF' });
    expect(r.at('client-sends')).toMatchObject({ status: 'confirmed', statement: 'Client will send their material: Thursday' });
    expect(r.at('design')).toMatchObject({ status: 'confirmed', statement: 'Design reference: zomato.com' });
    expect(r.at('vague-style')).toBeUndefined();
    for (const key of five) expect(questions(r.points).map((q) => q.key)).not.toContain(key);
  });
  it('reads the same answers in Hindi and in Devanagari', () => {
    for (const reply of ['1 haan, 2 nahi, 3 pdf, 4 main Thursday ko bhej dunga, 5 zomato.com', '१ हाँ, २ नहीं, ३ पीडीएफ, ४ गुरुवार को भेज दूंगा, ५ zomato.com']) {
      const r = converse(CAFE, reply);
      expect(r.open).toEqual([]);
      expect(r.at('ordering')?.status).toBe('excluded');
      expect(r.at('menu-format')?.statement).toBe('Link to the supplied PDF');
      expect(r.at('client-sends')?.status).toBe('confirmed');
      expect(r.at('design')?.status).toBe('confirmed');
    }
  });
});

describe('what yes and no mean depends on the question', () => {
  it('"yes, leave it" puts work out and "no" brings it in', () => {
    expect(converse(CAFE, '1 yes').at('ordering')?.status).toBe('excluded');
    expect(converse(CAFE, '1 no, we need it from day one').at('ordering')?.status).toBe('confirmed');
  });
  it('"yes" to "should I include it?" brings it in', () => {
    const r = converse('Need a website. Can we add a gallery?', '1 yes');
    expect(r.list[0]).toMatchObject({ key: 'gallery', yes: 'in' });
    expect(r.at('gallery')?.status).toBe('confirmed');
  });
  it('"yes" to a choice settles nothing', () => {
    const r = converse(CAFE, '3 yes');
    expect(r.at('menu-format')?.status).toBe('missing');
    expect(r.open[0].why).toMatch(/doesn’t say which option/);
  });
  it('"the second one" picks the second option', () => {
    expect(converse(CAFE, '3 second one').at('menu-format')?.statement).toBe('Lay the menu out on the page');
    expect(converse(CAFE, '3. No PDF, on the page').at('menu-format')?.statement).toBe('Lay the menu out on the page');
  });
  it('"maybe" stays open', () => {
    const r = converse(CAFE, '1 maybe, 3 PDF');
    expect(r.at('ordering')?.status).toBe('unclear');
    expect(r.open.map((o) => o.key)).toEqual(['ordering']);
    expect(r.at('menu-format')?.status).toBe('confirmed');
  });
  it('a new date in the answer replaces the old one without a conflict', () => {
    const p = converse(CAFE, '2 no, Monday is fine').at('deadline')!;
    expect(p.tag).toBe('Client asks');
    expect(p.statement).toMatch(/Client wants Monday/);
  });
  it('"no domain" is a fact and keeps the question about who sets it up', () => {
    const p = analyze([{ id: 'm1', text: 'Need a website. I dont have a domain.' }]).points.find((x) => x.key === 'hosting')!;
    expect(p).toMatchObject({ status: 'unclear', statement: 'No domain or hosting yet' });
  });
});

describe('numbers that are not answers', () => {
  const list = converse(CAFE, 'x').list;
  it.each([
    ['3 pages please', []],
    ['We need it in 2 weeks', []],
    ['15 January is fine', []],
    ['2 din mein chahiye', []],
    ['1 yes, 2 no', [['ordering', 'yes'], ['deadline', 'no']]],
    ['1. yes\n2. no\n3. pdf', [['ordering', 'yes'], ['deadline', 'no'], ['menu-format', 'pdf']]],
    ['1) Yes 2) No', [['ordering', 'Yes'], ['deadline', 'No']]],
    ['1 yes 2 no 3 pdf', [['ordering', 'yes'], ['deadline', 'no'], ['menu-format', 'pdf']]],
    ['Hi! 1. yes. 3. pdf. Also add a blog.', [['ordering', 'yes'], ['menu-format', 'pdf']]],
    ['yes, no, pdf, thursday, zomato.com', [['ordering', 'yes'], ['deadline', 'no'], ['menu-format', 'pdf'], ['content', 'thursday'], ['vague-style', 'zomato.com']]],
  ])('%s', (reply, expected) => expect(said(reply, list)).toEqual(expected));
  it('asks which question a bare yes belongs to', () => {
    expect(matchAnswers('Haan', list)).toMatchObject({ answers: [], unclear: 'Haan' });
  });
  it('reads new work after the last answer', () => {
    expect(converse(CAFE, '1. yes. 3. pdf. Also add a blog.').at('blog')?.status).toBe('confirmed');
  });
});

describe('changing their mind twice', () => {
  const texts = ['We need a one-page site. Add online ordering.', 'Skip online ordering.', 'Actually, add online ordering.'];
  const msgs = (n: number): Message[] => texts.slice(0, n).map((text, i) => ({ id: `m${i + 1}`, text }));
  const ordering = (n: number, o?: Override) => analyze(msgs(n), [], o ? { ordering: o } : {}).points.find((p) => p.key === 'ordering')!;
  it('asks again after an earlier choice', () => {
    const first = ordering(2);
    expect(first.tag).toBe('Conflict');
    const choice = { chosen: quoteId(first.conflict![1]), seen: 2 };
    expect(ordering(2, choice).status).toBe('excluded');
    const again = ordering(3, choice);
    expect(again.tag).toBe('Conflict');
    expect(again.conflict!.map((e) => e.quote.messageId)).toEqual(['m2', 'm3']);
    expect(ordering(3, { chosen: quoteId(again.conflict![1]), seen: 3 }).status).toBe('confirmed');
  });
  it('keeps an accepted date when a new one arrives, and says so', () => {
    const p = analyze([{ id: 'm1', text: 'Site must be live by Friday.' }, { id: 'm2', text: 'Make it live by Monday.' }], [], { deadline: { agreed: true, seen: 1 } }).points.find((x) => x.key === 'deadline')!;
    expect(p).toMatchObject({ statement: 'Go live: Friday', newEvidence: true });
  });
  it('drops a topic the user rejected from a message', () => {
    const [a, b] = msgs(2);
    expect(analyze([a, { ...b, skip: ['ordering'] }]).points.find((p) => p.key === 'ordering')?.status).toBe('confirmed');
  });
});

describe('requests the Round 2 version missed or misread', () => {
  const status = (text: string, key: string) => analyze([{ id: 'm1', text }]).points.find((p) => p.key === key)?.status;
  it.each([
    ['We need a yoga studio website. People should be able to book classes online and pay by UPI.', 'booking', 'confirmed'],
    ['We need a yoga studio website. People should be able to book classes online and pay by UPI.', 'checkout', 'confirmed'],
    ['Patients should be able to book appointments online.', 'booking', 'confirmed'],
    ['Can you also handle the logo?', 'logo', 'unclear'],
    ['Maybe a mobile app later.', 'app', 'unclear'],
    ['We don’t need a mobile app.', 'app', 'excluded'],
    ['Add teacher profiles.', 'team', 'confirmed'],
    ['Need a website. No site in mind for reference.', 'site', 'confirmed'],
    ['login nhi chaiye', 'login', 'excluded'],
    ['मुझे website चाहिए, online ordering अभी नहीं।', 'ordering', 'excluded'],
    ['वेबसाइट चाहिए। गैलरी चाहिए, ब्लॉग नहीं।', 'site', 'confirmed'],
    ['वेबसाइट चाहिए। गैलरी चाहिए, ब्लॉग नहीं।', 'gallery', 'confirmed'],
    ['वेबसाइट चाहिए। गैलरी चाहिए, ब्लॉग नहीं।', 'blog', 'excluded'],
    ['Contact form dalna bhool mat jana.', 'contact-form', 'confirmed'],
    ['Gallery kyun nahi, daal do.', 'gallery', 'confirmed'],
    ['Site for yoga studio, gallery of our mat range.', 'gallery', 'confirmed'],
  ])('%s [%s] -> %s', (text, key, expected) => expect(status(text, key)).toBe(expected));
  it('keeps both ends of a budget range', () => {
    expect(analyze([{ id: 'm1', text: 'Budget is 20-25k.' }]).points.find((p) => p.key === 'budget')?.statement).toContain('20-25k');
  });
  it('points out words it could not sort', () => {
    expect(analyze([{ id: 'm1', text: 'Need a website with a gallery, loyalty cards. It should play whale sounds.' }]).unread.map((u) => u.text)).toEqual(['It should play whale sounds.']);
  });
  it('finds nothing in nonsense', () => expect(analyze([{ id: 'm1', text: 'asdf qwer zxcv' }]).points).toEqual([]));
});

it('keeps the whole list when the client names the pages', () => {
  const text = 'Home, timing, fees, trainers, contact';
  const { points } = analyze([
    { id: 'm1', text: 'Gym ke liye website chahiye.' },
    { id: 'm2', text, answers: [{ key: 'pages', text: 'Which pages do you need?', category: 'decision', statement: 'Pages', start: 0, end: text.length }] },
  ]);
  expect(points.find((p) => p.key === 'pages')).toMatchObject({ status: 'confirmed', statement: `Pages: ${text}` });
});

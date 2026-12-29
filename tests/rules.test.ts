import { describe, expect, it } from 'vitest';
import { analyze, quoteId, statementIsGrounded } from '../lib/analyze';
import { buildBrief, buildMessage, defaultQuestions, deliverables, questions } from '../lib/brief';
import { maskContacts, splitSentences } from '../lib/text';
import type { Claim, Message } from '../lib/types';

const CAFE = 'We need a one-page site with our menu and a WhatsApp button. Make it modern. Maybe online ordering later. Can we go live by Friday?';
const REPLY = "PDF is fine. I'll send it Thursday. Skip ordering for now. Friday is a must.";
const REVERSAL = 'Actually, customers need to place orders on the site from day one.';

const msgs = (...texts: string[]): Message[] => texts.map((text, i) => ({ id: `m${i + 1}`, text }));
const run = (...texts: string[]) => analyze(msgs(...texts)).points;
const at = (points: ReturnType<typeof run>, key: string) => points.find((p) => p.key === key);
const status = (text: string, key: string) => at(run(text), key)?.status;

describe('the four checkout sentences', () => {
  it.each([
    ['Add checkout.', 'confirmed'],
    ["Don't add checkout.", 'excluded'],
    ['Maybe add checkout later.', 'unclear'],
    ['Can we add checkout?', 'unclear'],
  ])('%s -> %s', (text, expected) => {
    expect(status(text, 'checkout')).toBe(expected);
    expect(deliverables(run(text)).some((p) => p.key === 'checkout')).toBe(expected === 'confirmed');
  });
});

describe('clause check', () => {
  it.each([
    ['We need a gallery and maybe a blog.', 'gallery', 'confirmed'],
    ['We need a gallery and maybe a blog.', 'blog', 'unclear'],
    ['No login, blog or gallery.', 'gallery', 'excluded'],
    ['No login, we need a gallery.', 'gallery', 'confirmed'],
    ['We want a site without login.', 'site', 'confirmed'],
    ['We want a site without login.', 'login', 'excluded'],
    ['Online ordering, maybe later.', 'ordering', 'unclear'],
    ['A blog is not needed.', 'blog', 'excluded'],
    ['We need a gallery, not urgent.', 'gallery', 'confirmed'],
    ["Don't forget the contact form.", 'contact-form', 'confirmed'],
    ['Not sure if we need a blog.', 'blog', 'unclear'],
    ['A blog would be nice.', 'blog', 'unclear'],
    ['Add a contact form or a WhatsApp button.', 'whatsapp', 'unclear'],
    ['Add a contact form or a WhatsApp button.', 'contact-form', 'unclear'],
    ['No login and a contact form.', 'contact-form', 'unclear'],
    ['We already have a booking system.', 'booking', 'unclear'],
    ['If budget allows, add a gallery.', 'gallery', 'unclear'],
    ['can we add a gallery', 'gallery', 'unclear'],
    ['Not needed:\n- blog\n- gallery', 'gallery', 'excluded'],
    ['We don’t need a blog.', 'blog', 'excluded'],
    ['We don’t need a blog, just a contact form.', 'contact-form', 'confirmed'],
  ])('%s [%s] -> %s', (text, key, expected) => expect(status(text, key)).toBe(expected));
});

describe('the café request from the plan', () => {
  const points = run(CAFE);
  it('confirms only the three requested items', () => {
    expect(deliverables(points).map((p) => p.key).sort()).toEqual(['menu', 'site', 'whatsapp']);
  });
  it('quotes the exact words for every point that has a source', () => {
    for (const p of points) for (const e of p.evidence) expect(CAFE.slice(e.quote.start, e.quote.end)).toBe(e.quote.text);
  });
  it('keeps style, ordering and Friday unclear', () => {
    expect(at(points, 'vague-style')?.status).toBe('unclear');
    expect(at(points, 'ordering')?.tag).toBe('Conditional');
    expect(at(points, 'deadline')).toMatchObject({ status: 'unclear', tag: 'Client asks', statement: 'Client wants Friday. You have not accepted this yet.' });
  });
  it('lists what nobody decided', () => {
    const missing = points.filter((p) => p.status === 'missing').map((p) => p.key);
    expect(missing).toEqual(expect.arrayContaining(['menu-format', 'content', 'budget', 'hosting', 'done']));
    expect(missing).not.toContain('pages');
  });
  it('asks about scope first and sends at most five questions', () => {
    const all = questions(points);
    const picked = defaultQuestions(all);
    expect(all[0].key).toBe('ordering');
    expect(picked.length).toBe(5);
    const text = buildMessage(points, picked);
    expect(text).toContain('one page with your menu and a WhatsApp button');
    expect(text).toContain('Is Friday a hard deadline?');
  });
  it('never lists ordering or Friday as scope in the brief', () => {
    const scope = buildBrief(points, 'text').split('*Still to decide')[0];
    expect(scope).not.toMatch(/order|friday/i);
  });
});

describe('client replies', () => {
  const points = run(CAFE, REPLY);
  it('uses the reply to settle open points', () => {
    expect(at(points, 'menu-format')).toMatchObject({ status: 'confirmed', statement: 'Link to the supplied PDF' });
    expect(at(points, 'ordering')?.status).toBe('excluded');
    expect(at(points, 'client-sends')?.statement).toContain('Thursday');
    expect(at(points, 'vague-style')?.status).toBe('unclear');
  });
  it('marks Friday as fixed by the client but not agreed', () => {
    expect(at(points, 'deadline')).toMatchObject({ status: 'unclear', tag: 'Client says fixed' });
  });
  it('shows both sides when the client reverses, and leaves ordering out until the user chooses', () => {
    const p = at(run(CAFE, REPLY, REVERSAL), 'ordering')!;
    expect(p.tag).toBe('Conflict');
    expect(p.conflict!.map((e) => e.quote.messageId)).toEqual(['m2', 'm3']);
    expect(p.conflict![0].clause).toBe('Skip ordering for now');
    expect(p.question).toMatch(/Earlier you said “Skip ordering for now”\. Has that changed\?/);
    const chosen = analyze(msgs(CAFE, REPLY, REVERSAL), [], { ordering: { chosen: quoteId(p.conflict![1]), seen: 3 } }).points;
    expect(at(chosen, 'ordering')?.status).toBe('confirmed');
    expect(at(chosen, 'payment')?.status).toBe('missing');
  });
  it('shows two launch dates side by side', () => {
    const p = at(run(CAFE, 'We need it live by Monday.'), 'deadline')!;
    expect(p.tag).toBe('Conflict');
    expect(p.conflict!.map((e) => e.value)).toEqual(['friday', 'monday']);
  });
});

describe('user control', () => {
  it('only the user can make a date agreed', () => {
    const p = at(analyze(msgs(CAFE), [], { deadline: { agreed: true, seen: 1 } }).points, 'deadline')!;
    expect(p).toMatchObject({ status: 'confirmed', tag: 'Agreed', statement: 'Go live: Friday' });
  });
  it('keeps a manual edit after a reply and flags the new message', () => {
    const o = { ordering: { status: 'confirmed' as const, statement: 'Order form that opens WhatsApp', seen: 1 } };
    const p = at(analyze(msgs(CAFE, REPLY), [], o).points, 'ordering')!;
    expect(p).toMatchObject({ statement: 'Order form that opens WhatsApp', status: 'confirmed', edited: true, newEvidence: true });
  });
});

describe('Hinglish phrases', () => {
  it.each([
    ['Website chahiye, menu bhi chahiye.', 'menu', 'confirmed'],
    ['Online ordering abhi nahi.', 'ordering', 'excluded'],
    ['Shayad blog baad mein.', 'blog', 'unclear'],
    ['Jaldi chahiye.', 'vague-time', 'unclear'],
    ['Ekdum badhiya design.', 'vague-style', 'unclear'],
  ])('%s [%s] -> %s', (text, key, expected) => expect(status(text, key)).toBe(expected));
});

describe('claims from the model', () => {
  const ai = (statement: string, excerpt: string, sentenceId = 'm1s1'): Claim => ({ category: 'feature', key: 'ai-x', statement, excerpt, sentenceId, source: 'ai' });
  const text = 'We need a loyalty card page. Maybe a table-side quiz later. We want a modern hero banner.';
  it('accepts a grounded claim', () => {
    expect(at(analyze(msgs(text), [ai('Add a loyalty card page', 'loyalty card page')]).points, 'ai-x')?.status).toBe('confirmed');
  });
  it('drops invented quotes and unknown sentences', () => {
    const r = analyze(msgs(text), [ai('Five pages', 'five responsive pages'), ai('Loyalty', 'loyalty', 'm9s9')]);
    expect(r.dropped).toHaveLength(2);
    expect(at(r.points, 'ai-x')).toBeUndefined();
  });
  it('cannot promote a hedged clause or a vague excerpt', () => {
    expect(at(analyze(msgs(text), [ai('Add a quiz', 'table-side quiz', 'm1s2')]).points, 'ai-x')?.status).toBe('unclear');
    expect(at(analyze(msgs(text), [ai('Add a hero banner', 'modern hero banner', 'm1s3')]).points, 'ai-x')?.status).toBe('unclear');
  });
  it('replaces a statement that adds facts with the client’s words', () => {
    expect(statementIsGrounded('Responsive loyalty card page in two weeks', text)).toBe(false);
    expect(at(analyze(msgs(text), [ai('Responsive loyalty card app in two weeks', 'loyalty card page')]).points, 'ai-x')?.statement).toBe('loyalty card page');
  });
});

describe('text handling', () => {
  it('keeps sentence positions exact', () => {
    const text = 'Budget is Rs. 15,000.\n\nSite: https://a.com/x.html please!  OK';
    for (const s of splitSentences(msgs(text))) expect(text.slice(s.start, s.end)).toBe(s.text);
    expect(splitSentences(msgs(text))[0].text).toBe('Budget is Rs. 15,000.');
  });
  it('masks contacts without moving text', () => {
    const text = 'Mail me at a.b@shop.in or +91 98765 43210 about 15000.';
    const masked = maskContacts(text);
    expect(masked).toHaveLength(text.length);
    expect(masked).not.toMatch(/shop|98765/);
    expect(masked).toContain('15000');
  });
  it('handles an empty message', () => expect(run('')).toEqual([]));
});

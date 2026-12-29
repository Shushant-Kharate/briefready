import { describe, expect, it } from 'vitest';
import { analyze } from '../lib/analyze';
import { questions } from '../lib/brief';

/** Mistakes an independent reviewer found by writing their own messages. */
const read = (...texts: string[]) => analyze(texts.map((text, i) => ({ id: `m${i + 1}`, text })));
const at = (key: string, ...texts: string[]) => read(...texts).points.find((p) => p.key === key);
const list = (status: string, ...texts: string[]) => read(...texts).points.filter((p) => p.status === status).map((p) => p.statement);

describe('taking something back', () => {
  it.each([
    ['Sorry, forget the online payment, we will take cash.', 'checkout'],
    ['Forget the blog.', 'blog'],
    ['Changed my mind about the blog.', 'blog'],
    ['Scrap the gallery.', 'gallery'],
  ])('%s', (reply, key) => expect(at(key, 'Need a site with a gallery, a blog and online payment.', reply)?.status).toBe('unclear'));
  it('still reads "don’t forget" as a request', () => expect(at('contact-form', 'Website please. Don’t forget the contact form.')?.status).toBe('confirmed'));
  it('lets "after all" settle it', () => {
    expect(at('map', 'Need a site with a gallery and a map.', 'Please drop the map.', 'Keep the map after all.')?.status).toBe('confirmed');
  });
});

it('reads "if it is not too expensive" as a condition, not a refusal', () => {
  expect(at('login', 'Build us a site for our gym. If it is not too expensive add a member login.')?.status).toBe('unclear');
});

it('reads a bulleted list without turning the heading into work', () => {
  const text = 'Requirements:\n- Property listings\n- Each listing has photos and a floor plan\n- Not needed: mortgage calculator\n- Later: mobile app';
  expect(list('confirmed', text)).toEqual(expect.arrayContaining(['Include “Each listing has photos”', 'Include “floor plan”']));
  expect(list('confirmed', text).join()).not.toMatch(/Requirements/);
  expect(list('excluded', text)).toEqual(['Include “mortgage calculator”']);
});

it('keeps what people should be able to see and do', () => {
  expect(list('confirmed', 'Website for our shop. What I had in mind is people can see all the candles with prices.').join()).toMatch(/candles.*prices/);
});

describe('jobs on a site they already have', () => {
  const text = 'The checkout on our current Shopify store is broken, please fix it. Also change the banner on the home page and remove the old Diwali offer.';
  it('names each job correctly', () => {
    expect(list('confirmed', text)).toEqual(['Fix: “The checkout on our current Shopify store is broken”', 'Include “change the banner on the home page”', 'Remove: “old Diwali offer”']);
  });
  it('does not ask which pages the site needs', () => {
    expect(questions(read(text).points).map((q) => q.key)).not.toContain('pages');
  });
});

it('does not list what happened at home as work, and trims the amount', () => {
  expect(list('confirmed', 'Need a site.', 'We talked at home and now we want a blog.')).not.toContain('Include “talked at home”');
  expect(at('budget', 'Need a site. Our budget is Rs 45,000.')?.statement).toBe('Client mentioned Rs 45,000. You have not accepted this yet.');
});

describe('found by the second review', () => {
  const start = 'Need a site with a gallery and a blog.';
  it.each([
    ['Actually we do want online payment.', 'Leave the online payment for now.', 'checkout'],
    [start, 'Leave the blog for now.', 'blog'],
    [start, 'ब्लॉग हटा दीजिए।', 'blog'],
  ])('%s then %s', (first, second, key) => {
    const point = at(key, first, second);
    expect(point?.tag).toBe('Conflict');
    expect(point?.conflict?.[1].firmness).toBe('excluded');
  });
  it('"instead of a contact form" does not ask for one', () => {
    const text = 'Website chahiye. Instead of a contact form just put my phone number.';
    expect(at('contact-form', text)?.status).not.toBe('confirmed');
    expect(list('confirmed', text).join()).toMatch(/phone number/i);
  });
  it.each([
    ['Need a site. The old one is there but nobody can log in to it lol.', 'login'],
    ['Need a site. We sell mostly on Instagram.', 'social'],
  ])('%s', (text, key) => expect(at(key, text)?.status).not.toBe('confirmed'));
  it('does not take the day photos arrive as the launch date', () => {
    const text = 'Me, by 5 January';
    const { points } = analyze([{ id: 'm1', text: 'Need a website live by 10 February.' }, { id: 'm2', text, answers: [{ key: 'content', text: 'Who will send the text and photos?', category: 'decision', statement: 'Text and photos', start: 0, end: text.length }] }]);
    expect(points.find((p) => p.key === 'deadline')?.statement).toContain('10 February');
    expect(points.find((p) => p.key === 'deadline')?.tag).not.toBe('Conflict');
  });
});

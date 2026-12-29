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

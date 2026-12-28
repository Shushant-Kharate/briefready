import { describe, expect, it } from 'vitest';
import { analyze } from '../lib/analyze';
import { cutsFor, matchAnswers } from '../lib/answers';
import { asked, defaultQuestions, questions } from '../lib/brief';
import { DECISIONS } from '../lib/catalog';
import { decodeLink, encodeLink, replyText, type LinkAnswer } from '../lib/link';
import type { Lang, Message } from '../lib/types';

const CAFE = 'We need a one-page site with our menu and a WhatsApp button. Make it modern. Maybe online ordering later. Can we go live by Friday?';

/** Freelancer makes a link, client answers it, freelancer pastes the reply. */
function loop(request: string, answers: LinkAnswer[], lang: Lang = 'en') {
  const first: Message = { id: 'm1', text: request };
  const before = analyze([first]).points;
  const list = asked(before, defaultQuestions(questions(before, lang)), lang);
  const link = decodeLink(`#${encodeLink(list, lang)}`)!;
  const text = replyText(answers);
  const match = matchAnswers(text, list);
  const result = analyze([first, { id: 'm2', text, answers: match.answers, cuts: cutsFor(text, match.answers) }]);
  return { list, link, text, match, ...result, at: (key: string) => result.points.find((p) => p.key === key) };
}

describe('reply link', () => {
  it('shows the client the same questions in the same order, in both languages', () => {
    for (const lang of ['en', 'hi'] as const) {
      const { list, link } = loop(CAFE, [], lang);
      expect(link.lang).toBe(lang);
      expect(link.questions.map((q) => q.text)).toEqual(list.map((q) => q.text));
    }
  });
  it('holds the questions only, never the client’s message or the user’s notes', () => {
    const { list } = loop(CAFE, []);
    const inside = atob(encodeLink(list, 'en').replace(/-/g, '+').replace(/_/g, '/'));
    expect(inside).not.toMatch(/one-page|WhatsApp button|confirmed|estimate/i);
    expect(encodeLink(list, 'en').length).toBeLessThan(500);
  });
  it('settles all five questions from taps', () => {
    const r = loop(CAFE, [{ option: 'Yes' }, { option: 'No', text: 'Monday is fine' }, { option: 'PDF link' }, { text: 'I will send them Thursday' }, { text: 'zomato.com' }]);
    expect(r.text).toBe('1. Yes\n2. No, Monday is fine\n3. PDF link\n4. I will send them Thursday\n5. zomato.com');
    expect(r.match.answers).toHaveLength(5);
    expect(r.open).toEqual([]);
    expect(r.at('ordering')?.status).toBe('excluded');
    expect(r.at('deadline')?.statement).toMatch(/Client wants Monday/);
    expect(r.at('menu-format')?.statement).toBe('Link to the supplied PDF');
    expect(r.at('design')?.statement).toBe('Design reference: zomato.com');
  });
  it('settles the same questions from Hinglish taps', () => {
    const r = loop(CAFE, [{ option: 'Haan' }, { option: 'Nahi' }, { option: 'Page par' }, { text: 'main Thursday ko bhej dunga' }, {}], 'hi');
    expect(r.at('ordering')?.status).toBe('excluded');
    expect(r.at('menu-format')?.statement).toBe('Lay the menu out on the page');
    expect(r.at('client-sends')?.status).toBe('confirmed');
  });
  it('keeps “not sure” open and leaves skipped questions alone', () => {
    for (const [lang, option] of [['en', 'Not sure'], ['hi', 'Pakka nahi']] as const) {
      const r = loop(CAFE, [{ option }, {}, { option: 'PDF link' }], lang);
      expect(r.at('ordering')?.status).toBe('unclear');
      expect(r.open.map((o) => o.key)).toEqual(['ordering']);
      expect(r.at('deadline')?.statement).toMatch(/Client wants Friday/);
    }
  });
  it('is not confused by numbers inside an answer', () => {
    const r = loop('Build a website.', [{ text: '2 pages, home and contact us' }, { text: 'book a table' }, { text: '3 weeks' }]);
    expect(r.match.answers.map((a) => r.text.slice(a.start, a.end))).toEqual(['2 pages, home and contact us', 'book a table', '3 weeks']);
  });
  it('gives every choice a label the reply reader understands', () => {
    for (const lang of ['en', 'hi'] as const) {
      for (const d of DECISIONS.filter((x) => x.choices)) {
        const one = { key: d.key, text: lang === 'hi' ? d.hi : d.question, category: 'decision' as const, statement: d.label };
        const { questions: [q] } = decodeLink(encodeLink([one], lang))!;
        expect(q.options).toHaveLength(d.choices!.length);
        q.options.forEach((option, i) => {
          const hits = d.choices!.filter((c) => c.say.test(option)).map((c) => c.value);
          expect([d.key, option, hits]).toEqual([d.key, option, [d.choices![i].value]]);
        });
      }
    }
  });
  it.each(['', '#', '#abc', '#%%%', `#${btoa('{"v":1,"l":"en","q":[]}')}`, `#${btoa('{"v":1,"l":"en","q":["nope"]}')}`, `#${btoa('{"v":2}')}`])('rejects a damaged link: %s', (hash) => expect(decodeLink(hash)).toBeNull());
});

it('settles who sets up the domain', () => {
  for (const [option, statement] of [['Yes', 'Set up the domain and hosting'], ['No', 'The client will arrange the domain and hosting']]) {
    const first: Message = { id: 'm1', text: 'Need a one-page site. I dont have a domain.' };
    const list = asked(analyze([first]).points, ['hosting']);
    expect(decodeLink(encodeLink(list, 'en'))!.questions[0].options).toEqual(['Yes', 'No', 'Not sure']);
    const text = replyText([{ option }]);
    const { answers } = matchAnswers(text, list);
    expect(analyze([first, { id: 'm2', text, answers, cuts: cutsFor(text, answers) }]).points.find((p) => p.key === 'hosting')).toMatchObject({ status: 'confirmed', statement });
  }
});

describe('answers to a contradiction', () => {
  const messages: Message[] = [{ id: 'm1', text: 'We need a one-page site. Skip online ordering.' }, { id: 'm2', text: 'Actually, add online ordering.' }];
  const reply = (text: string) => {
    const list = asked(analyze(messages).points, ['ordering']);
    const { answers } = matchAnswers(text, list);
    const r = analyze([...messages, { id: 'm3', text, answers, cuts: cutsFor(text, answers) }]);
    return { list, point: r.points.find((p) => p.key === 'ordering')!, open: r.open };
  };
  it('asks a question that yes and no can answer', () => {
    expect(reply('yes').list[0].text).toMatch(/Earlier you said “Skip online ordering”\. Has that changed\?/);
    expect(reply('yes').point.status).toBe('confirmed');
    expect(reply('no').point.status).toBe('excluded');
    expect(reply('skip it').point.status).toBe('excluded');
    expect(reply('add it please').point.status).toBe('confirmed');
  });
  it('stays open when the answer doesn’t say', () => {
    const r = reply('call me');
    expect(r.point.tag).toBe('Conflict');
    expect(r.open).toHaveLength(1);
  });
});

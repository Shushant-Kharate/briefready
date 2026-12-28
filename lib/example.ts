import { cutsFor, matchAnswers } from './answers';
import { asked, defaultQuestions, questions } from './brief';
import { apply, EMPTY, preview, record, run, type Decision, type Session } from './session';
import type { Message } from './types';

export const SAMPLES = [
  { name: 'Café', text: 'We need a one-page site with our menu and a WhatsApp button. Make it modern. Maybe online ordering later. Can we go live by Friday?' },
  { name: 'Two vague words', text: 'Build a modern website quickly.' },
  { name: 'Hinglish', text: 'Website chahiye salon ke liye. Gallery chahiye, online ordering abhi nahi. Blog shayad baad mein. Jaldi chahiye.' },
  { name: 'हिंदी', text: 'हमें योगा स्टूडियो के लिए वेबसाइट चाहिए। ऑनलाइन बुकिंग चाहिए, ब्लॉग अभी नहीं। बजट २० हज़ार है।' },
];

/** The café client's next messages, for trying the reply box one step at a time. */
export const REPLIES = [
  '1 yes, 2 no, 3 PDF, 4 I will send them Thursday, 5 zomato.com',
  'Actually, customers need to place orders on the site from day one. Blog bhi chahiye.',
  'Online ordering rehne do abhi ke liye.',
];

export function replyTo(session: Session, text: string): Message {
  const { points } = run(session);
  const { answers } = matchAnswers(text, session.asked ?? asked(points, defaultQuestions(questions(points))));
  return { id: `m${session.messages.length + 1}`, text, answers, cuts: cutsFor(text, answers) };
}

/** A finished conversation, built with the same steps a user would take. */
export function example(now = Date.now()): Session {
  const at = (minutes: number) => new Date(now + minutes * 60_000).toISOString();
  let s = record(EMPTY, { ...EMPTY, messages: [{ id: 'm1', text: SAMPLES[0].text, at: at(-60) }] }, 'request', 'Client’s request', at(-60));
  const reply = (text: string, minutes: number, decisions: Record<string, Decision> = {}) => {
    const message = replyTo(s, text);
    s = apply(s, message, preview(s, message).rows, decisions, at(minutes));
  };
  reply(REPLIES[0], -45);
  s = record(s, s, 'estimate', 'Estimate sent', at(-40));
  reply(REPLIES[1], -20, { ordering: 'later' });
  reply(REPLIES[2], -5, { ordering: 'later' });
  return s;
}

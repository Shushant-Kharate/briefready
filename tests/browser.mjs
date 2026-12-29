// Runs the main journeys in a real browser. URL and SHOTS can be set to test the live site.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { AxeBuilder } from '@axe-core/playwright';
import { chromium, devices } from '@playwright/test';

const url = process.env.URL || 'http://localhost:5210/';
const shots = process.env.SHOTS || 'test-results';
mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' });

/** The computer has one clipboard and these tests run together, so only the reply link test uses the real one. */
async function open(options = {}, realClipboard = false) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  if (!realClipboard) await page.addInitScript(() => { let text = ''; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { text = t; }, readText: async () => text } }); });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return { context, page, errors };
}
const list = (page, status) => page.locator(`section.${status}`);
const point = (page, key) => page.locator(`#point-${key}`);
async function accessible(page, where) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  assert.deepEqual(violations.map((v) => `${v.id}: ${v.nodes[0].html}`), [], where);
}
async function fits(page, where) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(over <= 0, `${where} is ${over}px too wide`);
}

/** The four steps: Check, Ask, Reply, Brief. */
const go = (page, step) => page.getByRole('navigation', { name: 'Steps' }).getByRole('button', { name: step }).click();
const openPoint = async (page, key) => { const line = point(page, key).locator('.line'); if ((await line.getAttribute('aria-expanded')) === 'false') await line.click(); };

async function reply(page, text, choose) {
  await go(page, 'Reply');
  if (text) await page.getByRole('textbox', { name: 'Client’s reply' }).fill(text);
  else await page.getByRole('button', { name: 'Use the example reply' }).click();
  await page.getByRole('button', { name: 'See what changes' }).click();
  await page.getByRole('heading', { name: 'Here’s what will change' }).waitFor();
  if (choose) await choose();
  await page.getByRole('button', { name: /^(Yes, make .*|Add the reply (without changes|and decide later))$/ }).click();
}
const row = (page, key) => page.locator(`.changes > li[data-key="${key}"]`);

/** Promise 1 and promise 2, start to finish. */
async function journey(name, options) {
  const { context, page, errors } = await open(options);
  const shot = (n) => page.screenshot({ path: `${shots}/${name}-${n}.png`, fullPage: true });
  await page.goto(url);
  await fits(page, `${name} start`);
  await accessible(page, `${name} start`);
  await shot('start');
  await page.getByRole('button', { name: 'Café' }).click();
  await page.getByRole('button', { name: 'Sort this request' }).click();
  assert.equal(await list(page, 'confirmed').locator('.point').count(), 3);
  assert.match(await list(page, 'decide').innerText(), /You haven’t agreed to it yet[\s\S]*Client wants Friday/);
  const size = await page.evaluate(() => document.documentElement.scrollHeight / innerHeight);
  assert.ok(size < 3, `${name}: the first result is ${size.toFixed(1)} screens long`);
  await fits(page, `${name} review`);
  await accessible(page, `${name} review`);
  await shot('sorted');

  // Five answers in one short message, accepted without retyping.
  await page.getByRole('button', { name: 'Next: ask the client' }).click();
  await fits(page, `${name} ask`);
  await accessible(page, `${name} ask`);
  await shot('ask');
  const sent = new URL(await page.getByRole('link', { name: 'Send on WhatsApp' }).getAttribute('href')).searchParams.get('text');
  assert.match(sent, /Before I give you a price[\s\S]*tap your answers here:\nhttps?:\/\/\S+\/reply#/);
  await page.getByRole('button', { name: 'Copy message' }).click();
  await page.getByRole('button', { name: 'Next: add the client’s reply' }).click();
  await accessible(page, `${name} reply`);
  await page.getByRole('textbox', { name: 'Client’s reply' }).fill('1 yes, 2 no, 3 PDF, 4 I will send them Thursday, 5 zomato.com');
  await page.getByRole('button', { name: 'See what changes' }).click();
  assert.equal(await page.locator('.changes > li').count(), 5);
  assert.match(await row(page, 'ordering').innerText(), /Not sure yet[\s\S]*Not in this version[\s\S]*You asked: Can I leave online ordering[\s\S]*yes/);
  await fits(page, `${name} preview`);
  await accessible(page, `${name} preview`);
  await shot('preview');
  await page.reload();
  assert.equal(await page.locator('.changes > li').count(), 5, 'the preview survives a refresh');
  const applyButton = page.getByRole('button', { name: 'Yes, make these 5 changes' });
  await applyButton.dblclick();
  assert.equal(await page.locator('.bubble').count(), 2, 'a double click adds one reply');
  assert.match(await point(page, 'menu-format').innerText(), /Link to the supplied PDF/);
  assert.match(await list(page, 'excluded').innerText(), /Take orders on the site/);
  assert.match(await point(page, 'design').innerText(), /zomato\.com/);

  // The client changes their mind twice after the estimate.
  await go(page, 'Brief');
  await page.getByRole('button', { name: 'I sent my price' }).click();
  await reply(page, '', async () => {
    assert.match(await row(page, 'ordering').innerText(), /Earlier: leave it out of this version\. Now: include it\. Which is right\?/);
    await row(page, 'ordering').getByRole('button', { name: /Use the new answer/ }).click();
    await page.reload();
    assert.equal(await row(page, 'ordering').getByRole('button', { name: /Use the new answer/ }).getAttribute('aria-pressed'), 'true', 'a choice survives a refresh');
  });
  assert.match(await point(page, 'ordering').innerText(), /Changed since your price/);
  assert.match(await point(page, 'blog').innerText(), /New since your price/);
  await reply(page, '', async () => {
    assert.equal(await row(page, 'ordering').getByRole('button', { name: /Use the new answer/ }).getAttribute('aria-pressed'), 'true', 'the newest answer is ready to accept');
    await row(page, 'ordering').getByRole('button', { name: /Decide later/ }).click();
  });
  assert.match(await point(page, 'ordering').innerText(), /two different things/);
  assert.doesNotMatch((await page.locator('#brief').inputValue()).split('*Not in this version*')[0].split('*Still to decide')[0], /orders on the site/i);
  await fits(page, `${name} conflict`);
  await accessible(page, `${name} conflict`);
  await shot('conflict');
  await point(page, 'ordering').getByRole('button', { name: /^Use this/ }).last().click();
  assert.match(await list(page, 'excluded').innerText(), /Take orders on the site/);
  await go(page, 'Brief');
  const note = await page.locator('#note').inputValue();
  assert.match(note, /Added\*\n- Add a blog \(you said: “Blog bhi chahiye”\)/);
  assert.match(await page.locator('.trails').innerText(), /from day one|place orders/);
  assert.match(await page.locator('.trails').innerText(), /Online ordering rehne do/);
  await go(page, 'Check');
  await point(page, 'deadline').getByRole('button', { name: 'I agree to this date' }).click();
  assert.match(await page.locator('#brief').inputValue(), /\*Agreed\*\n- Go live: Friday/);
  await page.getByRole('button', { name: 'Undo last change' }).click();
  assert.doesNotMatch(await page.locator('#brief').inputValue(), /\*Agreed\*/);
  await go(page, 'Brief');
  await page.getByText(/^Full history/).click();
  assert.match(await page.locator('.log').innerText(), /Undid: You agreed to the date/);
  await fits(page, `${name} history`);
  await accessible(page, `${name} history`);
  await shot('history');

  await page.reload();
  assert.match(await point(page, 'blog').innerText(), /New since your price/);
  assert.equal(await page.locator('.log > ol > li').count(), 8);
  assert.equal(await page.getByRole('heading', { name: 'Your brief' }).count(), 1, 'a refresh stays on the same step');
  await page.goBack();
  assert.equal(await page.getByRole('navigation', { name: 'Steps' }).count(), 1, 'Back stays in the app');
  assert.deepEqual(errors, []);
  await context.close();
  console.log(`${name}: five short answers, preview, estimate, two changes of mind, note, undo and reload OK`);
}

/** Things a judge will try: bad input, repeats, damaged storage, two tabs. */
async function rough() {
  const { context, page, errors } = await open();
  await page.goto(url);
  assert.equal(await page.getByRole('button', { name: 'Sort this request' }).isDisabled(), true);
  const box = page.getByLabel('Client’s message');
  await box.fill('   ');
  assert.equal(await page.getByRole('button', { name: 'Sort this request' }).isDisabled(), true);
  for (const text of ['asdf qwer zxcv', '😀😀😀', '12345', 'Can you edit my wedding video by next Saturday?', 'Can you fix my leaking tap and paint the hall this week?']) {
    await box.fill(text);
    await page.getByRole('button', { name: 'Sort this request' }).click();
    await page.getByText('This doesn’t look like a website request').waitFor();
  }
  await box.fill('We need a gallery. '.repeat(600));
  await page.getByText(/The limit is 10,000/).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Sort this request' }).isDisabled(), true);
  await box.fill('We need a gallery. '.repeat(500));
  await page.getByRole('button', { name: 'Sort this request' }).dblclick();
  assert.equal(await page.locator('.tools').count(), 0, 'a double click opens nothing by accident');
  assert.match(await list(page, 'confirmed').innerText(), /photo gallery/);

  // Typed text survives a refresh, and a repeated reply is pointed out.
  await go(page, 'Reply');
  await page.getByRole('textbox', { name: 'Client’s reply' }).fill('Also add a blog.');
  await page.waitForTimeout(50);
  await page.reload();
  assert.equal(await page.getByRole('textbox', { name: 'Client’s reply' }).inputValue(), 'Also add a blog.');
  await reply(page, 'Also add a blog.');
  await go(page, 'Reply');
  await page.getByRole('textbox', { name: 'Client’s reply' }).fill('Also add a blog.');
  await page.getByText('already added a message with exactly these words').waitFor();
  await page.getByRole('textbox', { name: 'Client’s reply' }).fill('ok thanks');
  await page.getByRole('button', { name: 'See what changes' }).click();
  await page.getByText('This reply doesn’t change any point').waitFor();
  await page.getByRole('button', { name: 'Go back' }).click();
  assert.equal(await page.getByRole('textbox', { name: 'Client’s reply' }).inputValue(), 'ok thanks');

  // A "no" the app can't read: it says so, and one tap leaves the point out.
  await go(page, 'Reply');
  await page.getByRole('textbox', { name: 'Client’s reply' }).fill('The gallery would only confuse our old customers.');
  await page.getByRole('button', { name: 'See what changes' }).click();
  await page.getByText('the app may have missed something').waitFor();
  await page.getByRole('button', { name: /^Leave it out/ }).click();
  await accessible(page, 'a reply with no change found');
  await page.getByRole('button', { name: 'Yes, make this change' }).click();
  assert.match(await list(page, 'excluded').innerText(), /Add a photo gallery/);
  await page.getByRole('button', { name: 'Undo last change' }).click();
  await go(page, 'Reply');

  // A second tab changes the brief. The first one must not write over it.
  const other = await context.newPage();
  await other.goto(url);
  await go(other, 'Check');
  await other.getByText('Add something yourself').click();
  await other.getByLabel('Add your own point').fill('From the other tab');
  await other.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByText('changed in another tab').waitFor();
  await page.getByRole('button', { name: 'Load the newer version' }).click();
  await go(page, 'Check');
  await page.getByText('From the other tab').first().waitFor();
  await other.close();

  // Saved work from the Round 2 version, and damaged data.
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('briefready-session-v1', JSON.stringify({ messages: [{ id: 'm1', text: 'Need a website with a gallery.' }, { id: 'm2', text: 'No gallery.' }], overrides: {}, added: [], ai: [], useAi: false })); });
  await page.reload();
  await go(page, 'Brief');
  await page.getByText(/^Full history/).click();
  assert.match(await page.locator('.log').innerText(), /Date not recorded/);
  await page.evaluate(() => { localStorage.setItem('briefready-session-v2', '{"messages":[{"id":3}]}'); });
  await page.reload();
  await box.waitFor();
  assert.deepEqual(errors, []);
  await context.close();

  // Storage and clipboard blocked.
  const blocked = await open();
  await blocked.page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('blocked')) } });
  });
  await blocked.page.goto(url);
  await blocked.page.getByRole('button', { name: 'Café' }).click();
  await blocked.page.getByRole('button', { name: 'Sort this request' }).click();
  await blocked.page.getByText('isn’t letting this page save').waitFor();
  await go(blocked.page, 'Ask');
  await blocked.page.getByRole('button', { name: 'Copy message' }).click();
  await blocked.page.getByText('Copying is blocked here').waitFor();
  assert.deepEqual(blocked.errors, []);
  await blocked.context.close();
  console.log('Nonsense, long text, repeats, refresh, two tabs, old and damaged saves, blocked storage OK');
}

/** The freelancer copies a link, the client answers it on a phone, and the answers come back through the preview. */
async function replyLink() {
  const clip = { permissions: ['clipboard-read', 'clipboard-write'] };
  const desk = await open(clip, true);
  const page = desk.page;
  await page.goto(url);
  await page.getByRole('button', { name: 'Café' }).click();
  await page.getByRole('button', { name: 'Sort this request' }).click();
  await go(page, 'Ask');
  await page.getByRole('button', { name: 'Copy message' }).click();
  await page.getByText('Copied').waitFor();
  const message = await page.evaluate(() => navigator.clipboard.readText());
  const link = message.trim().split(/\s+/).pop();
  assert.match(link, /\/reply#[\w-]+$/);
  assert.ok(link.length < 500, `the link has ${link.length} characters`);

  const client = await open({ ...devices['Pixel 7'], ...clip }, true);
  const phone = client.page;
  const requests = [];
  phone.on('request', (r) => requests.push(r.url()));
  await phone.goto(link);
  assert.equal(await phone.locator('.answer li').count(), 5);
  await fits(phone, 'reply link');
  await accessible(phone, 'reply link');
  assert.equal(await phone.getByRole('button', { name: 'Copy answers' }).isDisabled(), true);
  assert.equal(await phone.getByRole('link', { name: 'Send on WhatsApp' }).count(), 0);
  await phone.getByRole('button', { name: 'Yes' }).first().click();
  await phone.getByRole('button', { name: 'No', exact: true }).nth(1).click();
  await phone.getByRole('button', { name: 'PDF link' }).click();
  await phone.getByRole('textbox', { name: /^4\./ }).fill('I will send them Thursday');
  await phone.getByRole('textbox', { name: /^5\./ }).fill('zomato.com');
  await phone.reload();
  await phone.getByText('5 of 5 answered').waitFor();
  await accessible(phone, 'answered reply link');
  await phone.screenshot({ path: `${shots}/reply-link.png`, fullPage: true });
  const whatsapp = new URL(await phone.getByRole('link', { name: 'Send on WhatsApp' }).getAttribute('href'));
  assert.equal(whatsapp.host, 'wa.me');
  await phone.getByRole('button', { name: 'Copy answers' }).click();
  const answers = await phone.evaluate(() => navigator.clipboard.readText());
  assert.equal(whatsapp.searchParams.get('text'), answers.replace(/\r/g, ''));
  assert.ok(requests.every((r) => !r.includes(link.split('#')[1]) && !/zomato/.test(r)), 'questions and answers never reach a server');
  await phone.goto(`${link.slice(0, -9)}`);
  await phone.reload();
  await phone.getByText('This link is incomplete').waitFor();
  assert.deepEqual(client.errors, []);
  await client.context.close();

  await go(page, 'Reply');
  await page.getByRole('textbox', { name: 'Client’s reply' }).fill(answers);
  await page.getByRole('button', { name: 'See what changes' }).click();
  assert.equal(await page.locator('.changes > li').count(), 5);
  await page.getByRole('button', { name: 'Yes, make these 5 changes' }).click();
  assert.match(await list(page, 'excluded').innerText(), /Take orders on the site/);
  await accessible(page, 'after the reply link');
  assert.deepEqual(desk.errors, []);
  await desk.context.close();
  console.log('Reply link: copied, answered on a phone, pasted back and applied OK');
}

/** The public scores and limits. */
async function resultsPage() {
  for (const options of [{}, { ...devices['Pixel 7'] }]) {
    const { context, page, errors } = await open(options);
    await page.goto(url);
    await page.getByRole('link', { name: 'Results and limits' }).click();
    await page.getByRole('heading', { name: 'What it can’t do' }).waitFor();
    await fits(page, 'results');
    await accessible(page, 'results');
    assert.deepEqual(errors, []);
    await context.close();
  }
  console.log('Results page OK');
}

/** Promise 3 in the interface, and the finished example. */
async function languages() {
  const { context, page, errors } = await open({ ...devices['Pixel 7'] });
  await page.goto(url);
  await page.getByRole('button', { name: 'हिंदी' }).click();
  await page.getByRole('button', { name: 'Sort this request' }).click();
  assert.match(await list(page, 'confirmed').innerText(), /Build a website[\s\S]*वेबसाइट/);
  assert.match(await list(page, 'confirmed').innerText(), /Take bookings/);
  assert.match(await list(page, 'excluded').innerText(), /Add a blog[\s\S]*ब्लॉग अभी नहीं/);
  assert.match(await point(page, 'budget').innerText(), /२० हज़ार/);
  assert.match(await page.locator('#message').inputValue(), /Message ke liye shukriya/);
  await fits(page, 'hindi');
  await accessible(page, 'hindi');
  await page.screenshot({ path: `${shots}/hindi.png`, fullPage: true });
  await go(page, 'Ask');
  await page.getByRole('button', { name: 'English', exact: true }).click();
  assert.match(await page.locator('#message').inputValue(), /Thanks for the message/);
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Start over' }).click();
  await page.getByRole('button', { name: 'open a finished conversation' }).click();
  assert.equal(await page.locator('.bubble').count(), 4);
  assert.match(await page.locator('#note').inputValue(), /Add a blog/);
  assert.match(await page.locator('.trails').innerText(), /Take orders on the site/);
  await fits(page, 'example');
  await accessible(page, 'example');
  assert.deepEqual(errors, []);
  await context.close();
  console.log('Devanagari request, Hinglish message and the finished example OK');
}

async function editing() {
  const { context, page, errors } = await open();
  await page.goto(url);
  await page.getByLabel('Client’s message').fill('Need a website with a gallery. Thanks! <img src=x onerror=alert(1)> Maybe a blog.');
  await page.getByRole('button', { name: 'Sort this request' }).click();
  assert.equal(await page.locator('.bubble img').count(), 0);
  await openPoint(page, 'gallery');
  await point(page, 'gallery').getByRole('button', { name: /^Rename/ }).click();
  await page.getByLabel('Edit point').fill('Gallery of 12 photos');
  await page.keyboard.press('Enter');
  assert.match(await page.locator('#brief').inputValue(), /Gallery of 12 photos/);
  await openPoint(page, 'blog');
  await point(page, 'blog').getByRole('combobox').selectOption('confirmed');
  await openPoint(page, 'blog');
  assert.match(await list(page, 'confirmed').innerText(), /Add a blog[\s\S]*Edited by you/);
  await reply(page, 'No blog. No gallery either.', async () => {
    assert.match(await row(page, 'gallery').innerText(), /You edited this point/);
    await row(page, 'blog').getByRole('button', { name: /^Use the client/ }).click();
  });
  assert.match(await point(page, 'gallery').innerText(), /Gallery of 12 photos/);
  assert.equal(await page.locator('.clashes #point-blog, .excluded #point-blog').count(), 1);
  await openPoint(page, 'gallery');
  await point(page, 'gallery').getByRole('button', { name: /^Remove/ }).click();
  assert.equal(await point(page, 'gallery').count(), 0);
  await page.getByRole('button', { name: 'Restore 1 removed point' }).click();
  assert.equal(await point(page, 'gallery').count(), 1);
  await page.getByText('Add something yourself').click();
  await page.getByLabel('Add your own point').fill('Two rounds of changes');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  assert.match(await page.locator('#brief').inputValue(), /Two rounds of changes \(added by me\)/);

  await go(page, 'Ask');
  await page.locator('#message').fill('My own message');
  await page.reload();
  assert.equal(await page.locator('#message').inputValue(), 'My own message', 'an edited message survives a refresh');
  await go(page, 'Check');
  await openPoint(page, 'site');
  await point(page, 'site').getByRole('button', { name: /^Remove/ }).click();
  assert.equal(await page.locator('#message').inputValue(), 'My own message');
  await go(page, 'Ask');
  await page.getByText('points have changed since you edited').waitFor();
  await page.getByRole('button', { name: 'Copy message' }).click();
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /^My own message\s+Or tap your answers here:/);
  await go(page, 'Check');

  await page.getByText(/^Earlier messages/).click();
  await page.locator('mark').first().focus();
  await page.keyboard.press('Enter');
  await page.locator('.point.on').waitFor();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Start over' }).click();
  await page.getByLabel('Client’s message').waitFor();
  assert.equal(await page.evaluate(() => localStorage.length), 0);
  assert.deepEqual(errors, []);
  await context.close();
  console.log('Editing, undo, copy, keyboard and clearing OK');
}

async function model() {
  const { context, page, errors } = await open();
  let mode = 'good';
  await page.route('**/api/analyze', async (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { available: true } });
    if (mode === 'bad') return route.fulfill({ status: 502, json: { error: 'x' } });
    const claim = (key, statement, sentenceId, excerpt) => ({ category: 'feature', key, statement, sentenceId, excerpt, source: 'ai' });
    return route.fulfill({ json: { claims: [
      claim('ai-1', 'Add a loyalty card page', 'm1s1', 'loyalty card page'),
      claim('ai-2', 'Add a quiz', 'm1s2', 'quiz'),
      claim('ai-3', 'Five responsive pages', 'm1s1', 'five responsive pages'),
    ] } });
  });
  await page.goto(url);
  await page.getByLabel('Client’s message').fill('We need a loyalty card page. Maybe a quiz later.');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Sort this request' }).click();
  await page.getByText('2 extra points passed the check').waitFor();
  assert.match(await list(page, 'confirmed').innerText(), /loyalty card page/);
  assert.match(await list(page, 'unclear').innerText(), /quiz/);
  assert.doesNotMatch(await page.locator('main').innerText(), /responsive/);
  mode = 'bad';
  await reply(page, 'Add a gallery.');
  await page.getByText('Gemini didn’t answer').waitFor();
  assert.match(await list(page, 'confirmed').innerText(), /photo gallery/);
  assert.deepEqual(errors, []);
  await context.close();
  console.log('Simulated Gemini answers, invented quote and failure OK');
}

try {
  const results = await Promise.allSettled([
    journey('desktop', { viewport: { width: 1280, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] }),
    journey('phone', { ...devices['Pixel 7'] }),
    editing(),
    model(),
    rough(),
    languages(),
    resultsPage(),
    replyLink(),
  ]);
  const failed = results.filter((r) => r.status === 'rejected');
  for (const f of failed) console.error(f.reason?.stack?.split('\n').slice(0, 12).join('\n'), '\n');
  if (failed.length) process.exitCode = 1;
} finally {
  await browser.close();
}

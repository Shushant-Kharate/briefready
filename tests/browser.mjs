// Runs the main journeys in a real browser. URL and SHOTS can be set to test the live site.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { AxeBuilder } from '@axe-core/playwright';
import { chromium, devices } from '@playwright/test';

const url = process.env.URL || 'http://localhost:5210/';
const shots = process.env.SHOTS || 'test-results';
mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' });

async function open(options = {}) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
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
  assert.match(await point(page, 'deadline').innerText(), /You have not accepted this yet/);
  await fits(page, `${name} review`);
  await accessible(page, `${name} review`);
  await shot('cafe');

  await page.getByRole('button', { name: 'Use the example reply' }).click();
  await page.getByRole('button', { name: 'Add reply' }).click();
  assert.match(await list(page, 'excluded').innerText(), /Take orders on the site/);
  assert.match(await point(page, 'deadline').innerText(), /Client says fixed/);
  await page.getByRole('button', { name: 'Use the example reply' }).click();
  await page.getByRole('button', { name: 'Add reply' }).click();
  assert.match(await point(page, 'ordering').innerText(), /Conflict/);
  assert.doesNotMatch((await page.locator('#brief').inputValue()).split('*Out of scope*')[0].split('*Open decisions')[0], /orders/i);
  await fits(page, `${name} conflict`);
  await accessible(page, `${name} conflict`);
  await shot('conflict');
  await point(page, 'ordering').getByRole('button', { name: 'Use this' }).last().click();
  assert.match(await list(page, 'confirmed').innerText(), /Take orders on the site/);
  await point(page, 'deadline').getByRole('button', { name: 'I accept this date' }).click();
  assert.match(await page.locator('#brief').inputValue(), /\*Agreed\*\n- Go live: Friday/);

  await page.reload();
  assert.match(await list(page, 'confirmed').innerText(), /Go live: Friday/);
  assert.deepEqual(errors, []);
  await context.close();
  console.log(`${name}: request, two replies, conflict, accepted date and reload OK`);
}

async function editing() {
  const { context, page, errors } = await open({ permissions: ['clipboard-read', 'clipboard-write'] });
  await page.goto(url);
  await page.getByLabel('Client’s message').fill('Need a website with a gallery. Thanks! <img src=x onerror=alert(1)> Maybe a blog.');
  await page.getByRole('button', { name: 'Sort this request' }).click();
  assert.equal(await page.locator('.bubble img').count(), 0);
  await point(page, 'gallery').getByRole('button', { name: 'Edit' }).click();
  await page.getByLabel('Edit point').fill('Gallery of 12 photos');
  await page.keyboard.press('Enter');
  assert.match(await page.locator('#brief').inputValue(), /Gallery of 12 photos/);
  await point(page, 'blog').getByRole('combobox').selectOption('confirmed');
  assert.match(await list(page, 'confirmed').innerText(), /Add a blog[\s\S]*Edited by you/);
  await page.getByLabel('Client replied?').fill('No blog. No gallery either.');
  await page.getByRole('button', { name: 'Add reply' }).click();
  assert.match(await point(page, 'gallery').innerText(), /Your edit was kept/);
  await point(page, 'blog').getByRole('button', { name: 'Use the client’s version' }).click();
  assert.match(await point(page, 'blog').innerText(), /Conflict|Excluded/);
  await point(page, 'gallery').getByRole('button', { name: 'Remove' }).click();
  assert.equal(await point(page, 'gallery').count(), 0);
  await page.getByRole('button', { name: 'Restore 1 removed point' }).click();
  assert.equal(await point(page, 'gallery').count(), 1);
  await page.getByLabel('Add your own point').fill('Two rounds of changes');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  assert.match(await page.locator('#brief').inputValue(), /Two rounds of changes \(added by me\)/);

  await page.locator('#message').fill('My own message');
  await point(page, 'site').getByRole('button', { name: 'Remove' }).click();
  assert.equal(await page.locator('#message').inputValue(), 'My own message');
  assert.match(await page.locator('.outputs').innerText(), /points have changed since you edited/);
  await page.locator('section.output').first().getByRole('button', { name: 'Copy' }).click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'My own message');

  await page.locator('mark').first().focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('.point.on').count(), 1);
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Clear and start over' }).click();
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
  await page.getByLabel('Client replied?').fill('Add a gallery.');
  await page.getByRole('button', { name: 'Add reply' }).click();
  await page.getByText('Gemini didn’t answer').waitFor();
  assert.match(await list(page, 'confirmed').innerText(), /photo gallery/);
  assert.deepEqual(errors, []);
  await context.close();
  console.log('Simulated Gemini answers, invented quote and failure OK');
}

try {
  await Promise.all([
    journey('desktop', { viewport: { width: 1280, height: 900 } }),
    journey('phone', { ...devices['Pixel 7'] }),
    editing(),
    model(),
  ]);
} finally {
  await browser.close();
}

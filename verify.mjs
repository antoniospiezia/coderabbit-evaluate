import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(new URL('./app-a-host/package.json', import.meta.url));
const { chromium } = require('playwright');
const dev = process.argv.includes('--dev');
const originA = process.env.ORIGIN_A ?? `http://127.0.0.1:${dev ? 4200 : 8080}`;
const originB = process.env.ORIGIN_B ?? `http://127.0.0.1:${dev ? 4300 : 8080}`;
const browser = await chromium.launch({ channel: 'chrome' });
try {
  console.log(`Chrome ${browser.version()}`);
  const errors = [];
  async function open(url, watchedPath) {
    const page = await browser.newPage();
    const requests = [];
    page.on('request', request => {
      if (new URL(request.url()).pathname.startsWith(watchedPath)) requests.push(request.url());
    });
    page.on('requestfailed', request => errors.push(`Richiesta fallita: ${request.url()}`));
    page.on('response', response => {
      if (response.status() >= 400) errors.push(`HTTP ${response.status()}: ${response.url()}`);
    });
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.goto(url, { waitUntil: 'networkidle' });
    assert.deepEqual(requests, [], 'Nessuna richiesta all’altra app all’apertura');
    return { page, requests };
  }

  const { page: a } = await open(`${originA}/app-a/`, '/app-b/');
  await a.getByRole('heading', { name: 'App A' }).waitFor();
  const entry = a.waitForResponse(reply => reply.url() === `${originA}/app-b/main.js?widget=1`);
  await a.getByRole('button', { name: 'Carica il componente di B' }).press('Enter');
  const reply = await entry;
  assert.equal(reply.status(), 200);
  assert.match(reply.headers()['content-type'], /^text\/javascript\b/);
  const widget = a.locator('saluto-da-b');
  await widget.getByRole('button', { name: 'Saluta da B' }).press('Enter');
  await a.getByText('Ciao da B!', { exact: true }).waitFor();
  assert.equal(await widget.count(), 1);
  assert.deepEqual(await a.evaluate(() => [customElements.get('saluto-da-a') !== undefined, customElements.get('saluto-da-b') !== undefined]), [false, true]);
  assert.equal(await a.getByRole('heading', { name: 'App B', exact: true }).count(), 0);
  console.log('OK A: carica solo il widget B al clic e riceve il saluto; non registra widget propri.');

  const { page: b, requests } = await open(`${originB}/app-b/`, '/app-a/');
  await b.getByRole('heading', { name: 'App B' }).waitFor();
  await b.locator('app-b-saluto').getByRole('button', { name: 'Saluta da B' }).press('Enter');
  await b.getByText('Ciao da B!', { exact: true }).waitFor();
  assert.deepEqual(requests, []);
  assert.equal(await b.locator('saluto-da-b').count(), 0);
  assert.deepEqual(errors, []);
  console.log('OK B: prova il componente direttamente come componente Angular, senza contattare A.');
} finally {
  await browser.close();
}

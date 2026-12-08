import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const runtime = process.argv[2];
if (!runtime || process.argv.length !== 3) throw new Error('Pass an existing absolute Playwright module entry file');
if (!path.isAbsolute(runtime)) throw new Error('Expected absolute Playwright entry');
const { chromium } = await import(pathToFileURL(runtime));
const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1100, height: 750 }, offline: true });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(new URL('../examples/dashboard/index.html', import.meta.url).href);
  await page.getByRole('link', { name: 'Open import queue' }).click();
  assert.equal(await page.getByRole('heading', { name: 'Import queue' }).count(), 1);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  const focusedRetry = () => page.evaluate(() => document.activeElement?.id === 'retry');
  assert.equal(await focusedRetry(), true);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#job-status').textContent(), 'Retrying');
  assert.equal(await page.locator('#retry').getAttribute('aria-disabled'), 'true');
  await page.getByRole('status').getByText('Import 1042 failed again. You can retry.', { exact: true }).waitFor();
  assert.equal(await focusedRetry(), true);
  assert.equal(await page.locator('#retry').getAttribute('aria-disabled'), null);
  await page.keyboard.press('Enter');
  await page.getByRole('status').getByText('Import 1042 is queued.', { exact: true }).waitFor();
  assert.equal(await page.locator('#job-status').textContent(), 'Queued');
  assert.equal(await focusedRetry(), true);
  assert.deepEqual(errors, []);
  console.log('Dashboard browser PASS: page navigation, keyboard focus, duplicate suppression, error/retry, queued state');
} finally {
  await browser.close();
}

// node --import tsx --test tests/form-host.browser.ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { chromium } from 'playwright';

test('standalone host validates wizard steps and submits a single response', async t => {
  const { outputFiles } = await build({
    entryPoints: ['formserver/src/main.tsx'], bundle: true, write: false, outdir: 'out',
    jsx: 'automatic', alias: { react: 'react', 'react-dom': 'react-dom' },
    loader: { '.svg': 'dataurl', '.webp': 'dataurl' }, external: ['/fonts/*'],
    define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
  });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const responses: unknown[] = [];
  const elements = [
    { id: 'info', type: 'label', label: 'About your visit' },
    { id: 'count', type: 'number-input', label: 'Guests', required: true },
    { id: 'date', type: 'datetime-picker', label: 'Visit date', joinPrevious: true },
    { id: 'rating', type: 'rate-scale', label: 'Rating', required: true },
    { id: 'stars', type: 'rate-scale', label: 'Service', required: true, rateVariant: 'stars', validation: { max: 5 } },
    { id: 'email', type: 'email-input', label: 'Email', required: true },
  ];
  await page.route('**/*', route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === '/form/abc') return route.fulfill({ contentType: 'text/html', body: '<div id="root"></div>' });
    if (path === '/api/forms/abc') return route.fulfill({ json: {
      id: 'abc', title: 'Feedback', theme: 'modern', companyName: 'Fennel', logoUrl: 'https://assets.example/missing.png',
      formData: { elements, settings: { layout: 'wizard', logo: { placement: 'header' }, successMessage: 'Thanks, <strong>guest</strong>!' } },
    } });
    if (path === '/api/forms/abc/submit') {
      responses.push(request.postDataJSON().responseData);
      return route.fulfill({ json: {} });
    }
    return route.abort();
  });
  await page.goto('http://localhost/form/abc');
  await page.addScriptTag({ content: outputFiles.find(file => file.path.endsWith('.js'))!.text });
  const next = page.getByRole('button', { name: 'Next' });
  await page.getByText('About your visit').waitFor();
  await page.locator('.tf-header .tf-form-logo').getByText('Fennel').waitFor();
  await next.click();
  await page.getByLabel('Guests').fill('3');
  await page.getByLabel('Visit date').fill('2026-10-25');
  await next.click();
  await page.getByRole('radio', { name: '8' }).check();
  await next.click();
  await next.click();
  await page.getByRole('radio', { name: '3 / 5' }).check();
  assert.equal(await page.locator('.rate-star[data-active=true] > svg').count(), 3);
  await next.click();
  assert.deepEqual(responses, []);
  await page.getByRole('textbox', { name: 'Email' }).fill('visitor@example.org');
  await page.getByRole('button', { name: 'Submit Form' }).click();
  await page.getByText('Success!').waitFor();
  await page.getByText('Thanks, <strong>guest</strong>!', { exact: true }).waitFor();
  assert.deepEqual(responses, [{ count: '3', date: '2026-10-25', rating: 8, stars: 3, email: 'visitor@example.org' }]);
});

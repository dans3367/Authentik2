// node --import tsx --test tests/form-host.browser.ts
import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { build } from 'esbuild';
import { chromium } from 'playwright';

async function openHost(t: TestContext, form: object) {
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
  await page.route('**/*', route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === '/form/abc') return route.fulfill({ contentType: 'text/html', body: '<div id="root"></div>' });
    if (path === '/api/forms/abc') return route.fulfill({ json: {
      id: 'abc', ...form,
    } });
    if (path === '/api/forms/abc/submit') {
      responses.push(request.postDataJSON().responseData);
      return route.fulfill({ json: {} });
    }
    return route.abort();
  });
  await page.goto('http://localhost/form/abc');
  await page.addStyleTag({ content: outputFiles.find(file => file.path.endsWith('.css'))!.text });
  await page.addScriptTag({ content: outputFiles.find(file => file.path.endsWith('.js'))!.text });
  return { page, responses };
}

test('standalone host validates wizard steps and submits a single response', async t => {
  const elements = [
    { id: 'info', type: 'label', label: 'About your visit' },
    { id: 'count', type: 'number-input', label: 'Guests', required: true },
    { id: 'date', type: 'datetime-picker', label: 'Visit date', joinPrevious: true },
    { id: 'rating', type: 'rate-scale', label: 'Rating', required: true },
    { id: 'stars', type: 'rate-scale', label: 'Service', required: true, rateVariant: 'stars', validation: { max: 5 } },
    { id: 'email', type: 'email-input', label: 'Email', required: true },
  ];
  const { page, responses } = await openHost(t, {
    title: 'Feedback', theme: 'modern', companyName: 'Fennel', logoUrl: 'https://assets.example/missing.png',
    formData: { elements, settings: { layout: 'wizard', logo: { placement: 'header' }, successMessage: 'Thanks, <strong>guest</strong>!' } },
  });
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

test('Fox Post flight controls respect reduced motion and leave newsletter submission to the form', async t => {
  const { page, responses } = await openHost(t, {
    title: 'The Sunday Post', theme: JSON.stringify({ id: 'fox-post' }), category: 'email-signup',
    formData: { elements: [{ id: 'email', type: 'email-input', label: 'Email address', required: true }], settings: {} },
  });
  await page.setViewportSize({ width: 375, height: 800 });
  const scene = page.locator('.fp-scene');
  const launch = page.getByRole('button', { name: 'Send the fox flying' });
  await page.getByRole('textbox', { name: 'Email address' }).fill('reader@example.org');
  const sizes = await scene.evaluate(el => [el.clientHeight, parseFloat(getComputedStyle(el.parentElement!, '::before').height)]);
  assert.ok(sizes[0] > 100 && Math.abs(sizes[0] - sizes[1]) < 1);
  await launch.click();
  await page.locator('.fp-scene[data-flying=true]').waitFor();
  await page.getByRole('button', { name: 'Pause animation' }).click();
  assert.ok(await launch.isDisabled());
  const states = await scene.evaluate(el => el.getAnimations({ subtree: true }).map(a => a.playState));
  assert.ok(states.length && states.every(state => state === 'paused'));
  await page.getByRole('button', { name: 'Play animation' }).click();
  await page.locator('.fp-scene[data-flying=false]').waitFor();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await scene.locator('button:visible').count(), 0);
  assert.equal(await scene.evaluate(el => el.getAnimations({ subtree: true }).length), 0);
  assert.deepEqual(responses, []);
  await page.getByRole('button', { name: 'Submit Form' }).click();
  await page.getByText('Success!').waitFor();
  assert.deepEqual(responses, [{ email: 'reader@example.org' }]);
});

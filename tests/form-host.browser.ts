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

for (const [id, title, action] of [
  ['fox-post', 'The Sunday Post', 'Send the fox flying'],
  ['moon-jelly', 'The Night Dive', 'Light up the reef'],
  ['true-colors', 'The Color Letter', 'Feed the chameleon'],
  ['lucky-cat', 'The Regulars Club', 'Bring good fortune'],
  ['snow-globe', 'The Winter Market', 'Shake the snow globe'],
  ['hocus-pocus', 'Magic Club', 'Perform the trick'],
  ['sunny-side', 'The Breakfast List', 'Make the toast'],
  ['canyon-cruise', 'The Scenic Route', 'Send the camper down the road'],
  ['after-hours', 'On Rotation', 'Drop the needle'],
  ['paper-bloom', 'The Garden Letter', 'Turn the page and grow the garden'],
  ['pixel-loot', 'Side Quest', 'Open the treasure chest'],
  ['minty-molar', 'The Smile Club', 'Brush the smiling tooth'],
  ['rose-atelier', 'The Beauty Edit', 'Spritz the perfume'],
  ['pizza-presto', 'The Supper Club', 'Lift a slice of pizza'],
  ['power-paws', 'The Weekly Rep', 'Press the barbell overhead'],
  ['palm-keys', 'The Home List', 'Flip the sign to sold'],
  ['brew-bear', 'The Morning Pour', 'Make the latte bear wave'],
  ['fluff-buff', 'The Groom Room', 'Blow-dry the puppy'],
  ['golden-crust', 'Fresh from the Oven', 'Bake the sourdough loaf'],
  ['petal-parcel', 'The Flower Letter', 'Open the flower box'],
  ['pit-stop', 'Garage Notes', 'Lift the car and tighten the wheel'],
  ['dapper-mane', 'The Chair List', 'Give the lion a trim'],
  ['fresh-stripes', 'The Yard Report', 'Mow the lawn'],
  ['clean-sweep', 'The Tidy Times', 'Vacuum the paw prints'],
  ['pipe-works', 'The Pipe Report', 'Turn the water valve'],
  ['bright-spark', 'The Current', 'Light up the city'],
  ['comfort-zone', 'The Comfort Club', 'Turn on the heat pump'],
]) {
  test(`${id} controls respect reduced motion and leave newsletter submission to the form`, async t => {
    const { page, responses } = await openHost(t, {
      title, theme: JSON.stringify({ id }), category: 'email-signup',
      formData: { elements: [{ id: 'email', type: 'email-input', label: 'Email address', required: true }], settings: {} },
    });
    await page.setViewportSize({ width: 375, height: 800 });
    const scene = page.locator('.tf-motion');
    const launch = page.getByRole('button', { name: action });
    await page.getByRole('textbox', { name: 'Email address' }).fill('reader@example.org');
    const sizes = await scene.evaluate(el => [el.clientHeight, parseFloat(getComputedStyle(el.parentElement!, '::before').height)]);
    assert.ok(sizes[0] > 100 && Math.abs(sizes[0] - sizes[1]) < 1);
    await launch.click();
    await page.locator('.tf-motion[data-active=true]').waitFor();
    await page.getByRole('button', { name: 'Pause animation' }).click();
    assert.ok(await launch.isDisabled());
    const states = await scene.evaluate(el => el.getAnimations({ subtree: true }).map(a => a.playState));
    assert.ok(states.length && states.every(state => state === 'paused'));
    await page.getByRole('button', { name: 'Play animation' }).click();
    await page.locator('.tf-motion[data-active=false]').waitFor();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(await scene.locator('button:visible').count(), 0);
    assert.equal(await scene.evaluate(el => el.getAnimations({ subtree: true }).length), 0);
    assert.deepEqual(responses, []);
    await page.getByRole('button', { name: 'Submit Form' }).click();
    await page.getByText('Success!').waitFor();
    assert.deepEqual(responses, [{ email: 'reader@example.org' }]);
  });
}

test('mobile wizard dots allow revisiting answers but never skip required steps', async t => {
  const elements = Array.from({ length: 7 }, (_, index) => ({
    id: `q${index}`, type: 'text-input', label: `Pregunta ${index + 1}`, required: index === 0,
  }));
  const { page, responses } = await openHost(t, {
    title: 'Encuesta', description: 'Tu visita', theme: 'elegant',
    formData: { elements, settings: { layout: 'wizard', wizardType: 'dots', language: 'es', showProgressBar: true } },
  });
  await page.setViewportSize({ width: 320, height: 640 });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const footer = page.locator('.tf-step-actions');
  await footer.waitFor();
  assert.equal(await footer.locator('.tf-step-markers button').count(), 5);
  assert.ok(await footer.evaluate(el => el.scrollWidth <= el.clientWidth &&
    el.getBoundingClientRect().top > document.querySelector('.tf-step-fields')!.getBoundingClientRect().bottom));
  // A line with space on both sides separates the description from the first question.
  const form = page.locator('form');
  assert.equal(await form.evaluate(el => getComputedStyle(el).borderTopWidth), '1px');
  const [introEnd, lineAt, stepStart] = await page.evaluate(() => [
    document.querySelector('.tf-description')!.getBoundingClientRect().bottom,
    document.querySelector('form')!.getBoundingClientRect().top,
    document.querySelector('.tf-step-fields')!.getBoundingClientRect().top,
  ]);
  assert.ok(lineAt - introEnd >= 20 && stepStart - lineAt >= 20);
  assert.ok(await button('Anterior').isDisabled());
  assert.ok(await button('Paso 3').isDisabled());
  await button('Paso 2').click();
  assert.equal(await button('Paso 1').getAttribute('aria-current'), 'step');
  await page.getByLabel('Pregunta 1').fill('A');
  await button('Paso 2').click();
  await page.getByLabel('Pregunta 2').fill('B');
  await button('Siguiente').click();
  await button('Paso 1').click();
  assert.equal(await page.getByLabel('Pregunta 1').inputValue(), 'A');
  for (let i = 1; i < elements.length; i++) await button('Siguiente').click();
  assert.equal(await button('Paso 7').getAttribute('aria-current'), 'step');
  assert.equal(await footer.locator('.tf-progress > div').evaluate(el => el.style.width), '100%');
  assert.deepEqual(responses, []);
  await button('Enviar Formulario').click();
  await page.getByText('Success!').waitFor();
  assert.deepEqual(responses, [{ q0: 'A', q1: 'B', q2: '', q3: '', q4: '', q5: '', q6: '' }]);
});

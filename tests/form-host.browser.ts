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
    if (path === '/standard.png' || path === '/white.png') return route.fulfill({ path: 'attached_assets/logo.png' });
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

test('standalone forms use white artwork and fall back when a logo fails', async t => {
  for (const white of ['white.png', 'missing.png']) {
    const { page } = await openHost(t, {
      title: 'Feedback', theme: 'modern', companyName: 'Fennel',
      logoUrl: 'http://localhost/standard.png', darkLogoUrl: 'http://localhost/' + white,
      formData: { elements: [], settings: { logo: { variant: 'white' } } },
    });
    const expected = white === 'missing.png' ? 'standard.png' : 'white.png';
    await page.locator('.tf-form-logo img[src$="' + expected + '"]').waitFor();
    await page.close();
  }
});

test('standalone photo form removes the logo backing even with a saved custom color', async t => {
  const { page } = await openHost(t, {
    title: 'Feedback', theme: 'alpine-lake', companyName: 'Fennel',
    formData: { elements: [], settings: { logo: { background: 'transparent', backgroundColor: '#123456' } } },
  });
  const name = page.locator('.tf-photo .tf-form-logo span');
  assert.equal(await name.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)');
});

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
    formData: { elements, settings: {
      layout: 'wizard', logo: { placement: 'header', background: 'custom', backgroundColor: '#123456' },
      successMessage: 'Thanks, <strong>guest</strong>!',
    } },
  });
  const next = page.getByRole('button', { name: 'Next' });
  await page.getByText('About your visit').waitFor();
  const fallback = page.locator('.tf-header .tf-form-logo').getByText('Fennel');
  assert.deepEqual(await fallback.evaluate(el => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color]),
    ['rgb(18, 52, 86)', 'rgb(255, 255, 255)']);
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
  const finalStep = await page.locator('.tf-sheet').boundingBox();
  await page.getByRole('button', { name: 'Submit Form' }).click();
  await page.getByText('Success!').waitFor();
  assert.equal((await page.locator('.tf-sheet').boundingBox())?.width, finalStep?.width);
  assert.ok(await fallback.isVisible());
  await page.getByText('Thanks, <strong>guest</strong>!', { exact: true }).waitFor();
  assert.deepEqual(responses, [{ count: '3', date: '2026-10-25', rating: 8, stars: 3, email: 'visitor@example.org' }]);
});

for (const [id, title, action] of [
  ['fox-post', 'The Sunday Post', 'Send the fox flying'],
  ['moon-jelly', 'The Night Dive', 'Light up the reef'],
  ['balloon-voyage', 'Sunrise Flights', 'Lift off with the bear'],
  ['dream-dragon', 'Pajama Storytime', 'Blow star bubbles'],
  ['aurora-express', 'The Northern Line', 'Send the train across the bridge'],
  ['puddle-jump', 'Little Explorers', 'Splash in the puddle'],
  ['velvet-rouge', 'Find Your Shade', 'Draw a lipstick heart'],
  ['kind-care', 'Request a Visit', 'Draw a heart on the monitor'],
  ['cherry-on-top', 'Plan Your Cake', 'Bounce the strawberry on the cake'],
  ['donut-parade', 'Pick your dozen', 'Roll the donuts across the counter'],
  ['candy-carnival', 'Candy club', 'Pop the candies out of the bag'],
  ['vanilla-drizzle', 'Design your box', 'Pipe vanilla icing on the donut'],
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
  ['say-cheese', 'The Photo Booth', 'Snap a heart photo'],
  ['island-hopper', 'The Island Edit', 'Fly the seaplane'],
  ['starbound', 'The Night Watch', 'Find the whale in the stars'],
  ['clay-bloom', 'Studio Notes', 'Glaze the vase and grow flowers'],
  ['octave', 'The Practice Room', 'Play the big finale'],
  ['woolly-jumper', 'The Yarn Letter', 'Knit the sheep a jumper'],
  ['penny-wise', 'The Ledger', 'Drop a coin into the piggy bank'],
  ['rush-delivery', 'On the Move', 'Deliver the parcel'],
]) {
  test(`${id} respects reduced motion and plays once on successful submission`, async t => {
    const { page, responses } = await openHost(t, {
      title, theme: JSON.stringify({ id }), category: 'email-signup',
      formData: { elements: [{ id: 'email', type: 'email-input', label: 'Email address', required: true }], settings: {} },
    });
    await page.setViewportSize({ width: 375, height: 800 });
    const scene = page.locator('.tf-motion');
    const launch = page.getByRole('button', { name: action });
    await page.getByRole('textbox', { name: 'Email address' }).fill('reader@example.org');
    assert.equal(await scene.locator('[data-effect]').evaluate(el => el.getAnimations().length), 0);
    const sizes = await scene.evaluate(el => [el.clientHeight, parseFloat(getComputedStyle(el.parentElement!, '::before').height)]);
    assert.ok(sizes[0] > 100 && Math.abs(sizes[0] - sizes[1]) < 1);
    await launch.click();
    await page.locator('.tf-motion[data-active=true]').waitFor();
    await page.getByRole('button', { name: 'Pause animation' }).click();
    assert.ok(await launch.isDisabled());
    const states = await scene.evaluate(el => el.getAnimations({ subtree: true }).map(a => a.playState));
    assert.ok(states.length && states.every(state => state === 'paused'));
    // A full theme sequence can include repeated movements, such as a mower's vibration.
    const duration = await scene.locator('[data-effect]').evaluate(el =>
      el.getAnimations()[0].effect!.getComputedTiming().endTime);
    assert.ok(typeof duration === 'number' && duration > 0 && Number.isFinite(duration));
    await scene.evaluate(el => el.getAnimations({ subtree: true }).forEach(a => a.playbackRate = 8));
    await page.getByRole('button', { name: 'Play animation' }).click();
    await page.locator('.tf-motion[data-active=false]').waitFor();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(await scene.locator('button:visible').count(), 0);
    assert.equal(await scene.evaluate(el => el.getAnimations({ subtree: true }).length), 0);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    assert.deepEqual(responses, []);
    await page.getByRole('button', { name: 'Submit Form' }).click();
    await page.getByText('Success!').waitFor();
    const success = page.getByRole('status').locator('.tf-motion');
    assert.deepEqual(await success.locator('[data-effect]').evaluate(el =>
      el.getAnimations().map(a => [a.playState, a.effect!.getComputedTiming().endTime])
    ), [['running', duration]]);
    await success.evaluate(el => el.getAnimations({ subtree: true }).forEach(a => a.playbackRate = 8));
    await success.locator('.tf-motion-toggle').waitFor({ state: 'hidden' });
    assert.equal(await success.evaluate(el => el.getAnimations({ subtree: true }).length), 0);
    assert.deepEqual(responses, [{ email: 'reader@example.org' }]);
  });
}

test('standalone form can start paused and still animate on success', async t => {
  const { page } = await openHost(t, {
    title: 'Feedback', theme: JSON.stringify({ id: 'fox-post' }),
    formData: { elements: [], settings: { animationAutoplay: false } },
  });
  const launch = page.getByRole('button', { name: 'Send the fox flying' });
  assert.ok(await launch.isDisabled());
  const states = await page.locator('.tf-motion').evaluate(el => el.getAnimations({ subtree: true }).map(a => a.playState));
  assert.ok(states.length && states.every(state => state === 'paused'));
  await page.getByRole('button', { name: 'Play animation' }).click();
  assert.ok(await launch.isEnabled());
  await page.getByRole('button', { name: 'Pause animation' }).click();
  await page.getByRole('button', { name: 'Submit Form' }).click();
  assert.ok(await page.getByRole('status').locator('[data-effect]').evaluate(el =>
    el.getAnimations().some(a => a.playState === 'running')));
});

test('a failed submission never starts the completion effect', async t => {
  const { page } = await openHost(t, {
    title: 'Feedback', theme: JSON.stringify({ id: 'fox-post' }),
    formData: { elements: [{ id: 'visit', type: 'text-input', label: 'Visit' }], settings: {} },
  });
  await page.route('**/abc/submit', route => route.fulfill({ status: 500 }));
  await page.getByRole('button', { name: 'Submit Form' }).click();
  await page.getByText('Failed to submit form. Please try again.').waitFor();
  assert.equal(await page.locator('[data-effect]').evaluate(el => el.getAnimations().length), 0);
});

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

test('standalone host renders an offer with the default confirmation and inline terms', async t => {
  const { page } = await openHost(t, {
    title: 'Your visit', theme: 'modern',
    formData: { elements: [{ id: 'comments', type: 'text', label: 'Comments' }], settings: {} },
  });
  await page.route('**/api/forms/abc/submit', route => route.fulfill({ json: {
    promotion: { title: 'Free admission', type: 'event', contentHtml: '<p>See you Friday</p>', termsHtml: 'While supplies last.' },
  } }));
  await page.getByRole('button', { name: 'Submit Form' }).click();
  await page.getByText(/Your response has been recorded/).waitFor();
  await page.locator('[data-promotion-type=event]').getByText('Free admission').waitFor();
  await page.getByText('Terms and Conditions').click();
  await page.getByText('While supplies last.').waitFor();
});

test('a matched design covers a saved photo on the standalone form', async t => {
  const { page } = await openHost(t, {
    title: 'Morning coffee',
    theme: JSON.stringify({ id: 'morning-roast', backgroundImageUrl: 'https://images.example.org/coffee.webp',
      customColors: { backgroundDesign: 'theme-dots' } }),
    formData: { elements: [], settings: {} },
  });
  const background = page.locator('.tf-background.tf-morning-roast');
  await background.waitFor();
  assert.match(await background.evaluate(el => getComputedStyle(el).backgroundImage), /radial-gradient/);
  assert.equal(await background.locator('.tf-scene').evaluate(el => getComputedStyle(el).display), 'none');
  const card = background.locator('.container');
  const bounds = await card.boundingBox();
  assert.ok(bounds && Math.abs(bounds.x + bounds.width / 2 - page.viewportSize()!.width / 2) < 1);
  await page.setViewportSize({ width: 375, height: 760 });
  assert.equal(await card.evaluate(el => getComputedStyle(el).marginTop), '0px');
});

test('standalone forms apply appearance to fields and success without replacing animated art', async t => {
  const { page } = await openHost(t, {
    title: 'Feedback',
    theme: JSON.stringify({ id: 'fox-post', customColors: {
      backgroundDesign: 'confetti',
      header: '#123456', inputBorder: '#ff0000', button: '#ffffff', borderRadius: 'small', progressBar: '#008800', animationSpeed: 'fast',
    } }),
    formData: { elements: [{ id: 'email', label: 'Email', type: 'email-input' }], settings: { showProgressBar: true } },
  });
  await page.locator('.tf-motion').waitFor();
  const pageFill = () => page.locator('.tf-background').evaluate(el => getComputedStyle(el).backgroundImage);
  const confetti = await pageFill();
  assert.match(confetti, /radial-gradient/);
  assert.match(await page.locator('.tf-background').evaluate(el => getComputedStyle(el).backgroundSize), /54px 54px/);
  await page.waitForFunction(() => document.querySelector('.tf-motion')
    ?.getAnimations({ subtree: true }).some(animation => animation.playbackRate === 1.5));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await page.locator('.tf-motion').evaluate(el => el.getAnimations({ subtree: true }).length), 0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const heading = page.locator('.tf-title');
  assert.equal(await heading.evaluate(el => getComputedStyle(el).color), 'rgb(18, 52, 86)');
  assert.equal(await page.locator('.tf-input').evaluate(el => getComputedStyle(el).borderTopColor), 'rgb(255, 0, 0)');
  assert.equal(await page.locator('.tf-progress > div').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(0, 136, 0)');
  const submit = page.getByRole('button', { name: 'Submit Form' });
  assert.deepEqual(await submit.evaluate(el => [getComputedStyle(el).borderRadius, getComputedStyle(el).color]), ['4px', 'rgb(0, 0, 0)']);
  await page.getByRole('textbox', { name: 'Email' }).fill('visitor@example.org');
  await submit.click();
  await page.getByRole('status').locator('.tf-motion').waitFor();
  assert.equal(await pageFill(), confetti);
  assert.equal(await heading.evaluate(el => getComputedStyle(el).color), 'rgb(18, 52, 86)');
});

test('standalone forms keep half-width fields side by side and leave a lone one at half width', async t => {
  const field = (id: string, rowLayout?: string) => ({ id, type: 'text-input', label: id, rowLayout });
  const { page } = await openHost(t, {
    title: 'Feedback', theme: 'modern',
    formData: { elements: [field('City', 'half'), field('Zip', 'half'), field('Notes'), field('Code', 'half')], settings: {} },
  });
  await page.locator('form input').nth(3).waitFor();
  const rows = await page.locator('form').evaluate(form =>
    [...form.querySelectorAll('.md\\:grid-cols-2')].map(row => row.querySelectorAll('input').length));
  assert.deepEqual(rows, [2, 1]);
});

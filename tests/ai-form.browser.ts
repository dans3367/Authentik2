// node --import tsx --test tests/ai-form.browser.ts
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test, { type TestContext } from 'node:test';
import { build } from 'esbuild';
import { chromium, type Page } from 'playwright';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import { formStyles, photoIcons, photoStyleIds, styleCategories, type StyleCategory } from '../shared/form-themes';
import { illustrationGallery } from '../shared/form-themes/illustrations/catalog';
import translations from '../client/src/locales/en/translation.json';

const illustrations = Object.values(illustrationGallery);

/** The artwork of an illustrated sheet, which each layout draws in a different place. */
const readArt = (sheet: Element, layout: string) => {
  const footer = layout === 'footer';
  const owner = footer ? sheet : sheet.querySelector('.tf-header')!;
  const art = getComputedStyle(owner, layout === 'banner' ? '::before' : '::after');
  return { image: art.backgroundImage, width: parseFloat(art.width), height: parseFloat(art.height), sheet: sheet.clientWidth };
};
const hasPhoto = (el: Element) => [null, '::before'].some(pseudo =>
  getComputedStyle(el, pseudo).backgroundImage.includes('data:image/webp'));

async function openForms(t: TestContext) {
  const { outputFiles } = await build({
    stdin: {
      contents: `
        import { createRoot } from 'react-dom/client';
        import { QueryClientProvider } from '@tanstack/react-query';
        import { queryClient } from '@/lib/queryClient';
        import { Route } from 'wouter';
        import '@/i18n';
        import '@/components/newsletter/newsletter.css';
        // Match a direct visit to Edit, where shared theme CSS loads after the wizard CSS.
        import Edit from '@/pages/forms/edit';
        import Forms from '@/pages/forms';
        import Add from '@/pages/forms/add';
        import PublicForm from '@/pages/public-form';
        createRoot(document.querySelector('main')).render(<QueryClientProvider client={queryClient}>
          <Route path="/forms" component={Forms}/>
          <Route path="/forms/add" component={Add}/>
          <Route path="/forms/:id/edit" component={Edit}/>
          <Route path="/form/:id" component={PublicForm}/>
        </QueryClientProvider>);
      `,
      loader: 'tsx', resolveDir: process.cwd(),
    },
    jsx: 'automatic', bundle: true, write: false, outdir: 'out',
    loader: { '.svg': 'dataurl', '.webp': 'dataurl' },
    external: ['/fonts/*', '/images/*', '@/components/appointments/AppointmentDetailsContainer'],
    define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
    plugins: [{
      name: 'form-fixtures',
      setup(b) {
        b.onResolve({ filter: /^@\/(hooks\/(useReduxAuth|usePermissions)|store|lib\/queryClient|components\/ShopSelector)$/ },
          () => ({ path: 'fixture', namespace: 'test' }));
        b.onLoad({ filter: /.*/, namespace: 'test' }, () => ({
          resolveDir: process.cwd(),
          contents: `
            import { QueryClient } from '@tanstack/react-query';
            export const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } });
            export const usePermissions = () => ({hasPermission: () => true});
            export const useReduxAuth = () => ({isAuthenticated:true, isInitialized:true});
            export const useAppSelector = () => null;
            export const ShopSelector = () => null;
            export const useShops = () => ({shops: ['First', 'Second'].map(name => ({name, id:name, status:'active'}))});
            export const apiRequest = async (method, url, data, options) => {
              const r = await fetch(url, {method, body: JSON.stringify(data), headers: {'x-shop-id': options?.shopId || ''}});
              if (!r.ok) throw new Error('Failed');
              return r;
            };
          `,
        }));
      },
    }],
  });
  const base = await postcss([tailwindcss('./tailwind.config.ts')]).process(await readFile('client/src/index.css', 'utf8'), { from: undefined });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ locale: 'en-US', viewport: { width: 1440, height: 960 } });
  page.setDefaultTimeout(4500);
  const errors: Error[] = [];
  page.on('pageerror', e => errors.push(e));
  const draft = {
    title: 'Visit feedback', description: 'Tell us about your visit.', compactMode: false, showProgressBar: false,
    fields: [
      { type: 'email-input', label: 'Your email', required: true, rowLayout: 'full' },
      { type: 'rate-scale', label: 'Your rating', rateVariant: 'stars', ratingMax: 5, required: true },
    ],
  };
  const revised = { ...draft, compactMode: false, showProgressBar: true, fields: [
    ...draft.fields,
    { type: 'label', label: 'Visit details', labelSize: 'h2', required: false },
    { type: 'number-input', label: 'Group size', required: true, rowLayout: 'left' },
    { type: 'datetime-picker', label: 'Visit date', required: true, rowLayout: 'right', dateTimeVariant: 'date-only' },
    { type: 'checkbox', label: 'Services', required: true, options: ['Tours', 'Exhibits'] },
    { type: 'boolean-switch', label: 'Would you return?', required: false },
    { type: 'textarea', label: 'Any comments?', required: false, rowLayout: 'full' },
    { type: 'number-input', label: 'Phone Number', numberVariant: 'country-phone', required: false },
  ] };
  const requests: any[] = [];
  const saves: any[] = [];
  const submissions: any[] = [];
  await page.route('**/*', route => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (path === '/forms') return route.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html><main class="newsletter-shell"></main>' });
    if (path === '/api/forms/public/created') return route.fulfill({ json: saves[0] });
    if (path === '/api/forms/public/created/submit') {
      submissions.push(req.postDataJSON().data);
      return route.fulfill({ json: { success: true } });
    }
    if (path === '/api/forms/generate') {
      requests.push({ ...req.postDataJSON(), shop: req.headers()['x-shop-id'] });
      if (requests.length === 2) return route.fulfill({ status: 502, json: {} });
      return route.fulfill({ json: { draft: req.postDataJSON().current ? revised : draft, language: 'en' } });
    }
    if (path === '/api/forms' && req.method() === 'POST') {
      saves.push(req.postDataJSON());
      return route.fulfill({ json: { id: 'created' } });
    }
    if (path === '/api/forms') {
      const forms = saves.map((form, index) => ({ ...form, id: String(index), updatedAt: '2026-09-23', isActive: true }));
      return route.fulfill({ json: { forms, pagination: { pages: 1 } } });
    }
    if (path.startsWith('/api/')) return route.fulfill({ json: {} });
    if (path.startsWith('/fonts/')) return route.fulfill({ path: 'client/public' + path });
    return route.abort();
  });
  await page.goto('http://localhost/forms?category=survey');
  const manual = JSON.stringify({ currentStep: 'build', selectedTheme: null, isComplete: false,
    formData: { title: 'Manual draft', category: 'intake', elements: [] } });
  await page.evaluate(value => localStorage.setItem('form-wizard-data', value), manual);
  await page.addStyleTag({ content: base.css });
  await page.addStyleTag({ content: outputFiles.find(f => f.path.endsWith('.css'))!.text });
  await page.addScriptTag({ content: outputFiles.find(f => f.path.endsWith('.js'))!.text });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  return { page, button, requests, errors, draft, manual, saves, submissions, revised };
}

test('new forms support style selection, AI revisions, handoff, and saving without overwriting manual work', async t => {
  const { page, button, requests, errors, draft, manual, saves, submissions, revised } = await openForms(t);
  const prompt = page.locator('#ai-prompt');
  await button('New Form').first().click();
  await page.getByTestId('editor-picker-ai').waitFor();
  await page.getByTestId('editor-picker-ai').click();
  await page.getByTestId('layout-traditional').click();
  await button('Second').click();
  await button('Next').click();
  await button('Playful').waitFor();
  assert.ok(await button('Next').isDisabled());
  const categories = page.getByRole('navigation', { name: 'Style categories' });
  const openCategory = (key: 'all' | StyleCategory) =>
    categories.getByRole('button', { name: translations.formBuilder.styles.categories[key] }).click();
  const categoryOf = (id: string) => formStyles[id as keyof typeof formStyles].category;
  // The picked category keeps its colors under the pointer, and the menu stays put when picking from further down.
  await openCategory('nature');
  await page.evaluate(() => scrollTo(0, 600));
  const menuTop = (await categories.boundingBox())!.y;
  await openCategory('food');
  assert.ok(Math.abs((await categories.boundingBox())!.y - menuTop) < 1);
  const colors = () => categories.locator('[aria-pressed=true]').evaluate(async el => {
    await Promise.all(el.getAnimations().map(animation => animation.finished));
    return [getComputedStyle(el).backgroundColor, getComputedStyle(el).color];
  });
  const hovered = await colors();
  await page.mouse.move(700, 5);
  assert.deepEqual(await colors(), hovered);
  await openCategory('all');
  // All styles shows a few of each category, and the rest one step away.
  assert.equal(await page.locator('.fw-catalog > section').count(), styleCategories.length);
  assert.ok((await page.locator('.fw-theme').count()) <= styleCategories.length * 4);
  await page.getByRole('button', { name: /^See all \d+ Food & Drink styles$/ }).click();
  assert.equal(await page.locator('.fw-theme').count(), Object.values(formStyles).filter(style => style.category === 'food').length);
  assert.ok(await page.locator('.fw-catalog').evaluate(el => el === document.activeElement));
  const illustratedThemes = [
    'retro', 'neo-modern', 'aurora', 'cosmic', 'brutalist', 'pastel-dream',
    'promotional', 'brutalist-noir', 'ocean-breeze', 'vapor', 'art-deco', 'silk', 'monospace-terminal',
    'minimal', 'luxury', 'sunset-warmth', 'citrus', 'fiesta', 'tropical', 'mosaic',
    'pop-art', 'voltage', 'speedway', 'big-deal',
  ];
  const checkArt = async (sheet: ReturnType<typeof page.locator>, id: string, layout: string) => {
    const art = await sheet.evaluate(readArt, layout);
    assert.match(art.image, /url\(/, id);
    assert.ok(art.height > 20 && Math.abs(art.width - art.sheet) < 3, `${id} ${JSON.stringify(art)}`);
  };
  const photos: string[] = photoStyleIds;
  for (const key of styleCategories) {
    await openCategory(key);
    if (key === 'animated') {
      const animated = categories.getByRole('button', { name: /Animated/ });
      assert.equal(await animated.getAttribute('aria-pressed'), 'true');
      assert.ok(await animated.getByText('New').isVisible());
      for (const { name } of illustrations.filter(style => style.category === 'animated')) {
        assert.ok(await button(name).isVisible(), name);
      }
      assert.equal(await page.locator('.fw-sample .tf-motion button').count(), 0);
    }
    // Miniatures use a shorter banner than the full form. Its width must still match the sheet.
    for (const id of illustratedThemes.filter(id => categoryOf(id) === key)) {
      const header = page.locator(`.fw-sample .tf-sheet.tf-${id} .tf-header`);
      const banner = await header.evaluate(el => {
        const art = getComputedStyle(el, '::before');
        return { image: art.backgroundImage, width: parseFloat(art.width), sheet: parseFloat(getComputedStyle(el).width) };
      });
      assert.match(banner.image, /url\(/, id);
      assert.ok(Math.abs(banner.width - banner.sheet) < 2, id);
    }
    for (const { id, layout } of illustrations.filter(style => style.category === key)) {
      await checkArt(page.locator(`.fw-sample .tf-sheet.tf-${id}`), id, layout);
    }
  }
  await button('Photos').click();
  for (const key of styleCategories) {
    const ids = photos.filter(id => categoryOf(id) === key);
    if (!ids.length) {
      assert.ok(await categories.getByRole('button', { name: translations.formBuilder.styles.categories[key] }).isDisabled(), key);
      continue;
    }
    await openCategory(key);
    assert.equal(await page.locator('.fw-theme').count(), ids.length, key);
    for (const id of ids) {
      assert.ok(await page.locator(`.fw-sample.tf-photo.tf-${id}`).evaluate(hasPhoto), id);
    }
  }
  await openCategory('nature');
  await button('Alpine Lake').click();
  assert.equal(await button('Alpine Lake').getAttribute('aria-pressed'), 'true');
  await openCategory('all');
  await button('Dark').click();
  assert.equal(await button('Playful').count(), 0);
  await button('Neon').click();
  await button('Colorful').click();
  // A style hidden by the filter stays selected until another is chosen.
  await page.getByText('Neon selected', { exact: false }).waitFor();
  await button('Citrus').click();
  assert.equal(await button('Citrus').getAttribute('aria-pressed'), 'true');
  await button('Playful').click();
  assert.equal(await button('Change icon').count(), 0);
  assert.equal(await button('Playful').getAttribute('aria-pressed'), 'true');
  await button('Next').click();
  assert.ok(await button('Generate form').isDisabled());
  await button('Use this example').click();
  await button('Own row').click();
  await page.getByLabel('Field name', { exact: true }).fill('Your email');
  await button('Add to prompt').click();
  assert.match(await prompt.inputValue(), /Put “Your email” on its own row/);
  await button('Add a field').click();
  assert.equal(await button('Image').count(), 0);
  // The list stays open so several fields can be added.
  await button('Full Name').click();
  await button('Date & Time').click();
  assert.match(await prompt.inputValue(), /own row\.\nAdd a first and last name field\.\nAdd a date and time field\.$/);
  await button('Add a field').click();
  assert.ok(await button('Full Name').isHidden());
  assert.equal(requests.length, 0);
  await button('Generate form').click();
  await button('Update preview').waitFor();
  assert.equal(requests[0].category, 'survey');
  assert.equal(requests[0].layout, 'traditional');
  assert.equal(requests[0].shop, 'Second');
  assert.equal(saves.length, 0);
  await prompt.fill('Add comments on its own row.');
  await button('Two columns').click();
  await page.getByLabel('Left column').fill('Group size');
  await page.getByLabel('Right column').fill('Visit date');
  await button('Add to prompt').click();
  const change = await prompt.inputValue();
  assert.match(change, /Group size.*left.*Visit date.*right/);
  await button('Update preview').click();
  await page.getByRole('alert').waitFor();
  assert.equal(await prompt.inputValue(), change);
  assert.equal(await page.locator('.fw-title h1').textContent(), draft.title);
  await button('Update preview').click();
  await page.getByText('Any comments?', { exact: false }).first().waitFor();
  assert.deepEqual(requests[2].current, draft);
  await button('Undo last change').click();
  assert.equal(await page.getByText('Any comments?').count(), 0);
  await prompt.fill(change);
  await button('Update preview').click();
  await button('Undo last change').waitFor();
  const checkRows = async (stacked = false) => {
    const positions = await Promise.all(['Group size', 'Visit date', 'Any comments?'].map(async name => {
      const label = page.locator('label').filter({ hasText: name }).first();
      await label.waitFor();
      return (await label.boundingBox())!;
    }));
    const [left, right, full] = positions;
    if (stacked) assert.ok(left.y < right.y);
    else {
      assert.equal(left.y, right.y);
      const controls = await page.locator('input[type=number],input[type=date]').evaluateAll(inputs =>
        inputs.map(input => input.getBoundingClientRect().top));
      assert.equal(controls.length, 2);
      assert.equal(controls[0], controls[1]);
      assert.ok(left.x < right.x);
      assert.ok(full.width > left.width * 1.9);
    }
  };
  await checkRows();
  const checkEmailPreview = async (title: string) => {
    // From the forms list it opens over the form preview, which is also a dialog.
    const modal = page.locator('.fw-mail');
    await page.locator('input[type=email]').fill('visitor@example.org');
    await button('4 / 5').click();
    assert.equal(await button('4 / 5').getAttribute('aria-pressed'), 'true');
    assert.deepEqual(await page.locator('.rate-star > svg').evaluateAll(stars =>
      stars.map(star => getComputedStyle(star).fill !== 'none')), [true, true, true, true, false]);
    await page.locator('input[type=number]').fill('3');
    await page.locator('input[type=date]').fill('2026-09-23');
    for (const option of ['Tours', 'Exhibits']) await page.getByRole('checkbox', { name: option }).click();
    await button('Submit').click();
    await modal.getByRole('heading', { name: `New form submission: ${title}` }).waitFor();
    const answers = await modal.locator('dl > div').evaluateAll(rows =>
      Object.fromEntries(rows.map(row => [...row.children].map(cell => cell.textContent))));
    assert.deepEqual(answers, {
      'Your email': 'visitor@example.org', 'Your rating': '4 / 5', 'Group size': '3', 'Visit date': 'Sep 23, 2026',
      Services: 'Tours, Exhibits', 'Would you return?': 'No', 'Any comments?': 'Not provided', 'Phone Number': 'Not provided',
    });
    for (const [width, height] of [[375, 667], [1440, 960]]) {
      await page.setViewportSize({ width, height });
      // Opening and resizing both animate the dialog.
      await modal.evaluate(el => el.getAnimations().forEach(a => a.finish()));
      const box = (await modal.boundingBox())!;
      assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height, JSON.stringify(box));
      // Only the message scrolls, so the actions stay in view.
      assert.ok(await modal.evaluate(el => el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth));
      assert.ok(await modal.getByRole('button', { name: 'Copy' }).isVisible());
    }
    await modal.getByRole('button', { name: 'JSON' }).click();
    assert.deepEqual(Object.values(JSON.parse((await modal.locator('pre').textContent())!).formData),
      ['visitor@example.org', 4, 3, '2026-09-23', ['Tours', 'Exhibits'], false, null, null]);
    await modal.locator('.fw-mail-done').click();
    await modal.waitFor({ state: 'hidden' });
  };
  await checkEmailPreview(draft.title);
  await page.setViewportSize({ width: 375, height: 812 });
  await checkRows(true);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await button('Ask for changes').click();
  assert.ok(await prompt.isVisible());
  await button('Open in Form Editor').click();
  await page.locator('#form-title').waitFor();
  assert.equal(await page.locator('#form-title').inputValue(), draft.title);
  await page.setViewportSize({ width: 1440, height: 960 });
  assert.equal(await page.locator('.fw-field-grid [data-half=true]').count(), 2);
  const editorStars = page.locator('.fw-field .rate-star > svg');
  assert.equal(await editorStars.count(), 5);
  assert.equal(await editorStars.first().evaluate(star => getComputedStyle(star).fill), 'none');
  await button('Edit Your rating').click();
  await page.getByRole('combobox').filter({ hasText: 'Stars' }).locator('svg.lucide-star').waitFor();
  await page.getByRole('tab', { name: 'Form', exact: true }).click();
  await page.locator('#form-title').fill('My edited survey');
  await button('Preview').click();
  await checkRows();
  await checkEmailPreview('My edited survey');
  await button('Save form').click();
  await button('Create Another Form').waitFor();
  assert.equal(saves.length, 1);
  assert.equal(saves[0].shopId, 'Second');
  assert.equal(saves[0].category, 'survey');
  assert.equal(saves[0].title, 'My edited survey');
  assert.equal(JSON.parse(saves[0].theme).id, 'playful');
  const fields = JSON.parse(saves[0].formData).elements;
  assert.deepEqual(fields.map((f: any) => f.label), revised.fields.map(f => f.label));
  assert.equal(fields[1].validation.max, 5);
  assert.deepEqual(fields.map((f: any) => f.rowLayout), revised.fields.map(f => f.rowLayout));
  assert.equal(await page.evaluate(() => localStorage.getItem('form-wizard-data')), manual);
  await button('Create Another Form').click();
  await page.getByTestId('editor-picker-manual').click();
  await page.locator('#form-title').waitFor();
  assert.equal(await page.locator('#form-title').inputValue(), 'Manual draft');
  // The public page should resolve both legacy IDs and saved JSON themes without falling back to Modern.
  for (const id of [...illustratedThemes, ...photos]) {
    const theme = id === 'promotional' ? id : JSON.stringify({ id });
    await page.route(`**/api/forms/public/${id}`, route => route.fulfill({ json: { ...saves[0], theme } }));
    await page.evaluate(id => history.pushState({}, '', '/form/' + id), id);
    await page.locator(`.tf-page .tf-sheet.tf-${id} .tf-input`).first().waitFor();
    if (photos.includes(id)) {
      assert.ok(await page.locator('.tf-page').evaluate(hasPhoto), id);
    }
  }
  const desktop = page.viewportSize()!;
  await page.setViewportSize({ width: 390, height: 844 });
  for (const { id, layout } of illustrations) {
    await page.route(`**/api/forms/public/${id}`, route => route.fulfill({ json: { ...saves[0], theme: JSON.stringify({ id }) } }));
    await page.evaluate(id => history.pushState({}, '', '/form/' + id), id);
    const sheet = page.locator(`.tf-page .tf-sheet.tf-${id}`);
    await sheet.locator('.tf-input').first().waitFor();
    await checkArt(sheet, id, layout);
  }
  await page.setViewportSize(desktop);
  await page.evaluate(() => history.pushState({}, '', '/form/created'));
  await page.locator('.tf-page .tf-sheet.tf-playful').waitFor();
  await page.getByText('Visit details').waitFor();
  await checkRows();
  await page.setViewportSize({ width: 375, height: 812 });
  const phone = page.locator('.phone-input input[type=tel]');
  const checkPhoneJoin = async () => {
    const corners = await phone.evaluate(input => {
      const css = getComputedStyle(input);
      return [css.borderTopLeftRadius, css.borderBottomLeftRadius, css.borderTopRightRadius];
    });
    assert.deepEqual(corners.slice(0, 2), ['0px', '0px']);
    assert.notEqual(corners[2], '0px');
  };
  await checkPhoneJoin();
  await phone.fill('2015550123');
  await page.getByLabel('Your email').fill('visitor@example.org');
  await button('1 / 5').click();
  await page.getByLabel('Group size', { exact: false }).fill('3');
  await page.getByLabel('Visit date', { exact: false }).fill('2026-09-23');
  await page.getByRole('switch').click();
  await button('Submit Form').click();
  await page.getByText('This field is required').waitFor();
  assert.equal(submissions.length, 0);
  await page.getByLabel('Tours').check();
  await page.getByLabel('Exhibits').check();
  await button('Submit Form').click();
  await page.getByText('Success!').waitFor();
  await page.getByText('Thank you for your submission. Your response has been recorded.').waitFor();
  assert.equal(submissions[0][fields[3].id], '3');
  assert.equal(submissions[0][fields[4].id], '2026-09-23');
  assert.deepEqual(submissions[0][fields[5].id], ['Tours', 'Exhibits']);
  assert.equal(submissions[0][fields[6].id], true);
  assert.equal(submissions[0][fields[8].id], '+12015550123');
  await page.evaluate(() => history.pushState({}, '', '/forms/add?editor=ai'));
  await button('Modern').click();
  assert.equal(await button('Change header').count(), 0);
  await button('Next').click();
  assert.equal(await button('Change header').count(), 0);
  assert.equal(await button('Customize Appearance').count(), 0);
  await prompt.fill('Create a visit feedback form.');
  await button('Generate form').click();
  await button('Change header').waitFor();
  await button('Customize Appearance').waitFor();
  await button('Save form').click();
  await button('Create Another Form').waitFor();
  assert.equal(saves.length, 2);
  assert.equal(saves[1].title, draft.title);
  assert.equal(JSON.parse(saves[1].theme).id, 'modern');
  await page.setViewportSize({ width: 1334, height: 760 });
  await button('Return to Forms').click();
  await button('Preview My edited survey').click();
  await page.getByRole('dialog').evaluate(el => el.getAnimations().forEach(a => a.finish()));
  await checkRows();
  await checkPhoneJoin();
  await checkEmailPreview('My edited survey');
  // Closing the email returns to the form preview with its answers intact.
  assert.equal(await page.locator('#form-preview-form input[type=email]').inputValue(), 'visitor@example.org');
  for (const [country, number, international] of [
    [/United Kingdom/, '07700900123', '+447700900123'],
    [/Iceland/, '6111234', '+3546111234'],
  ] as const) {
    await page.getByTestId('phone-country-select').click();
    await page.getByRole('option', { name: country }).click();
    await phone.fill(number);
    assert.equal(await page.locator('.phone-input input[type=hidden]').inputValue(), international);
    await checkPhoneJoin();
  }
  // Upload, replace from Pixabay, reopen and restore a Photos theme.
  await page.keyboard.press('Escape');
  const photoUrl = 'https://images.example.org/forest.webp';
  const file = 'client/public/images/newsletter-themes/atlas.webp';
  await page.route(photoUrl, route => route.fulfill({ path: file }));
  await page.route('**/api/forms/stock/search?*', route => route.fulfill({ json: {
    results: [{ id: 'pixabay:24', provider: 'pixabay', alt: 'Forest path', url: photoUrl, thumbUrl: photoUrl, attribution: { name: 'Test' } }],
    totalPages: 1,
  } }));
  await page.evaluate(() => history.pushState({}, '', '/forms/add?editor=ai'));
  await button('Photos').click();
  const mask = (el: Element) => getComputedStyle(el, '::before').maskImage;
  await openCategory('home');
  await button('New Keys').click();
  const keyHeader = page.locator('.fw-sample.tf-new-keys .tf-header');
  const keyMask = await keyHeader.evaluate(mask);
  assert.match(keyMask, /url\(/);
  await page.setViewportSize({ width: 375, height: 812 });
  const changeIcon = button('Change icon');
  assert.equal(await changeIcon.count(), 0);
  assert.equal(await button('Change background').count(), 0);
  await button('Next').click();
  assert.equal(await changeIcon.count(), 0);
  await prompt.fill('Collect visit feedback.');
  await button('Generate form').click();
  await changeIcon.waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await changeIcon.click();
  const picker = page.getByRole('dialog', { name: 'Change icon' });
  await picker.waitFor();
  assert.equal(await picker.locator('button[aria-pressed]').count(), photoIcons.size + 1);
  assert.equal(await picker.locator('button[aria-pressed]').first().innerText(), 'None');
  assert.equal(await button('Key').getAttribute('aria-pressed'), 'true');
  assert.ok(await picker.evaluate(el => el.scrollWidth <= el.clientWidth));
  const iconSearch = picker.getByRole('searchbox');
  assert.ok(await iconSearch.evaluate(el => el !== document.activeElement));
  await iconSearch.fill('no-such-icon');
  await picker.getByRole('status').waitFor();
  await iconSearch.fill('Star');
  await button('Star').click();
  await button('Style').click();
  const starMask = await keyHeader.evaluate(mask);
  assert.match(starMask, /url\(/);
  assert.notEqual(starMask, keyMask);
  await page.setViewportSize({ width: 1334, height: 760 });
  await openCategory('ocean');
  await button('Sea Glass').click();
  const seaHeader = page.locator('.fw-sample.tf-sea-glass .tf-header');
  const wavesMask = await seaHeader.evaluate(mask);
  assert.notEqual(wavesMask, starMask);
  await button('Preview').click();
  await changeIcon.click();
  await iconSearch.fill('key');
  await button('Key').click();
  await button('Style').click();
  assert.equal(await seaHeader.evaluate(mask), keyMask);
  await openCategory('home');
  await button('New Keys').click();
  assert.equal(await keyHeader.evaluate(mask), starMask);
  await openCategory('ocean');
  await button('Sea Glass').click();
  assert.equal(await seaHeader.evaluate(mask), keyMask);
  await button('Preview').click();
  await button('Change background').click();
  await page.locator('[role=dialog] input[type=file]').setInputFiles(file);
  await page.getByRole('slider', { name: 'Zoom' }).press('ArrowRight');
  await button(translations.formBuilder.headerImage.apply).click();
  await button('Style').click();
  const sample = page.locator('.fw-sample.tf-sea-glass .tf-scene img');
  assert.ok((await sample.getAttribute('src'))?.startsWith('data:image/webp;'));
  assert.equal(await sample.evaluate(img => (img as HTMLElement).style.transform), 'scale(1.01)');
  await button('Preview').click();
  const preview = page.locator('.tf-background.tf-sea-glass > .tf-scene img');
  await preview.waitFor();
  const previewHeader = page.locator('.tf-background.tf-sea-glass .tf-header');
  assert.equal(await previewHeader.evaluate(mask), keyMask);
  assert.equal(await preview.evaluate(img => (img as HTMLElement).style.transform), 'scale(1.01)');
  await button('Change background').click();
  await button('Stock photos').click();
  const search = page.getByRole('textbox', { name: /Search photos/ });
  await search.fill('forest');
  await search.press('Enter');
  await button('Forest path').click();
  await button(translations.formBuilder.headerImage.apply).click();
  assert.equal(await preview.getAttribute('src'), photoUrl);
  await button('Save form').click();
  await button('Create Another Form').waitFor();
  const saved = saves[2];
  assert.deepEqual(saved.backgroundImage, { photoId: 'pixabay:24' });
  assert.equal(saved.headerImage, undefined);
  assert.equal(JSON.parse(saved.theme).backgroundFrame.zoom, 100);
  assert.equal(JSON.parse(saved.theme).icon, 'key');
  assert.ok(!saved.theme.includes(photoUrl) && !saved.theme.includes('data:image'));
  const theme = JSON.stringify({ ...JSON.parse(saved.theme), backgroundImageUrl: photoUrl });
  const form = { ...saved, theme, id: 'forest', isActive: true };
  await page.route('**/api/forms/public/forest', route => route.fulfill({ json: form }));
  await page.evaluate(() => history.pushState({}, '', '/form/forest'));
  assert.equal(await page.locator('.tf-page > .tf-scene img').getAttribute('src'), photoUrl);
  assert.equal(await page.locator('.tf-page .tf-header').evaluate(mask), keyMask);
  let update: any;
  await page.route('**/api/forms/forest', route => {
    if (route.request().method() === 'PUT') update = route.request().postDataJSON();
    return route.fulfill({ json: form });
  });
  await page.evaluate(() => history.pushState({}, '', '/forms/forest/edit'));
  await button('Preview').click();
  assert.equal(await preview.getAttribute('src'), photoUrl);
  await button('Change background').click();
  await button('Restore original photo').click();
  await preview.waitFor({ state: 'detached' });
  assert.equal(await previewHeader.evaluate(mask), keyMask);
  await changeIcon.click();
  await button('Restore original icon').click();
  assert.equal(await previewHeader.evaluate(mask), wavesMask);
  await button('Save form').click();
  await button('Create Another Form').waitFor();
  assert.equal(update.backgroundImage, null);
  assert.equal(JSON.parse(update.theme).icon, undefined);

  // A library tab can predate a new photo style. Its saved image and crop still belong to the form.
  const backgroundFrame = { x: 25, y: 70, zoom: 140, height: 100 };
  const libraryForms = photos.map((id, index) => ({
    ...form, id, title: id, theme: index === 0 ? id : JSON.stringify({ id }),
  }));
  for (const { id } of illustrations) libraryForms.push({ ...form, id, title: id, theme: JSON.stringify({ id }) });
  for (const id of ['fresh-bread', 'new-photo-style']) {
    libraryForms.push({
      ...form, id: 'custom-' + id, title: 'custom-' + id,
      theme: JSON.stringify({ id, backgroundImageUrl: photoUrl, backgroundFrame }),
    });
  }
  libraryForms.push({ ...form, title: 'custom-icon' });
  await page.route('**/api/forms?*', route => route.fulfill({ json: { forms: libraryForms } }));
  await button('Return to Forms').click();
  const customIcon = button('Preview custom-icon');
  assert.equal(await customIcon.locator('.forms-band').evaluate(el => getComputedStyle(el).maskImage), keyMask);
  await customIcon.click();
  assert.equal(await page.getByRole('dialog').locator('.tf-header').evaluate(mask), keyMask);
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  for (const id of photos) {
    const cover = button('Preview ' + id).locator('.forms-cover-art.tf-photo');
    assert.ok(await cover.evaluate(hasPhoto), id);
    assert.ok(await cover.locator('.forms-band').evaluate(el => getComputedStyle(el).maskImage.includes('url(')), id);
  }
  for (const { id } of illustrations) {
    const band = button('Preview ' + id).locator(`.forms-sheet.tf-${id} .forms-band`);
    assert.match(await band.evaluate(el => getComputedStyle(el).backgroundImage), /url\(/, id);
  }
  for (const id of ['fresh-bread', 'new-photo-style']) {
    const open = button('Preview custom-' + id);
    const cover = open.locator('.forms-cover-art.tf-photo > .tf-scene img');
    const modal = page.getByRole('dialog').locator('.tf-background.tf-photo > .tf-scene img');
    const checkCrop = async (image: typeof cover) => {
      await image.waitFor();
      assert.equal(await image.getAttribute('src'), photoUrl);
      await image.evaluate(el => (el as HTMLImageElement).decode());
      assert.equal(await image.evaluate(el => getComputedStyle(el).objectPosition), '25% 70%');
      assert.equal(await image.evaluate(el => (el as HTMLElement).style.transform), 'scale(1.4)');
    };
    await checkCrop(cover);
    await open.click();
    await checkCrop(modal);
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
  }
  // Returning to a stale library should update both the open preview and its card.
  await button('Preview alpine-lake').click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('.tf-background.tf-alpine-lake').waitFor();
  libraryForms[0].theme = JSON.stringify({ id: 'fresh-bread', backgroundImageUrl: photoUrl });
  await page.clock.setFixedTime(new Date(Date.now() + 60000));
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  await dialog.locator('.tf-fresh-bread > .tf-scene img').waitFor();
  await page.keyboard.press('Escape');
  await button('Preview alpine-lake').locator('.tf-fresh-bread > .tf-scene img').waitFor();
  // A starter form stays private until the user explicitly publishes it.
  const starter = { ...form, id: 'starter', isActive: false, theme: '{"id":"modern"}' };
  await page.route('**/api/forms/starter', route => {
    if (route.request().method() === 'PUT') update = route.request().postDataJSON();
    return route.fulfill({ json: starter });
  });
  await page.evaluate(() => history.pushState({}, '', '/forms/starter/edit'));
  await button('Save and publish').click();
  await button('Create Another Form').waitFor();
  assert.equal(update.published, true);
  assert.deepEqual(errors, []);
});

// Inspect the browser's actual keyframes without racing short animation durations.
async function watchStepTransitions(page: Page) {
  const starts = await page.locator('.tf-step-fields').evaluateHandle(fields => {
    const transforms: string[] = [];
    const animate = fields.animate.bind(fields);
    fields.animate = (...args) => {
      const animation = animate(...args);
      const frames = (animation.effect as KeyframeEffect).getKeyframes();
      transforms.push(String(frames[0].transform));
      return animation;
    };
    return transforms;
  });
  return () => starts.jsonValue();
}

test('manual wizard groups questions, previews, saves, reopens and submits all steps once', async t => {
  const { page, button, saves, submissions, requests, errors } = await openForms(t);
  await page.evaluate(() => localStorage.removeItem('form-wizard-data'));
  await button('New Form').first().click();
  await page.getByTestId('editor-picker-manual').click();
  await button('Second').click();
  await button('Next').click();
  assert.equal(await button('Traditional').getAttribute('aria-pressed'), 'true');
  const wizardType = page.getByRole('combobox', { name: 'Wizard type' });
  assert.equal(await wizardType.count(), 0);
  await button('Wizard').click();
  assert.equal(await wizardType.inputValue(), 'buttons');
  assert.deepEqual(await wizardType.locator('option').allTextContents(),
    ['Next button', 'Left and right arrows', 'Numbered steps', 'Progress dots']);
  await wizardType.selectOption('arrows');
  const transition = page.getByRole('combobox', { name: 'Transition type' });
  assert.equal(await transition.inputValue(), 'none');
  await transition.selectOption('slide-horizontal');
  // Reopening the unfinished form keeps its layout.
  await page.evaluate(() => history.pushState({}, '', '/forms'));
  await button('New Form').first().click();
  await page.getByTestId('editor-picker-manual').click();
  await button('Second').click();
  await button('Next').click();
  assert.equal(await button('Wizard').getAttribute('aria-pressed'), 'true');
  assert.equal(await wizardType.inputValue(), 'arrows');
  assert.equal(await transition.inputValue(), 'slide-horizontal');
  await page.locator('#form-title').fill('Wizard survey');
  await button('Email Input').click();
  await page.getByRole('checkbox', { name: 'Required field' }).click();
  await button('Text Input').click();
  assert.equal(await page.getByLabel('Keep on the previous step').count(), 0);
  const newStep = button('Create new step');
  await button('Textarea').dragTo(newStep, { steps: 10 });
  await page.getByRole('checkbox', { name: 'Required field' }).click({ delay: 75 });
  const dividers = page.locator('.fw-step-divider');
  assert.deepEqual(await dividers.allTextContents(), ['Step 1 of 2', 'Step 2 of 2']);
  await page.getByRole('tab', { name: 'Form', exact: true }).click();
  await button('Traditional').click();
  assert.equal(await dividers.count(), 0);
  assert.equal(await newStep.count(), 0);
  assert.equal(await transition.count(), 0);
  assert.equal(await wizardType.count(), 0);
  await button('Wizard').click();
  assert.equal(await wizardType.inputValue(), 'arrows');
  assert.equal(await transition.inputValue(), 'slide-horizontal');
  assert.equal(await dividers.count(), 2);
  const message = 'Thanks for visiting!\n\nWe’ll be in touch within two days.';
  const afterSubmit = page.getByRole('tab', { name: 'After submit' });
  await afterSubmit.click();
  const messageInput = page.getByLabel('Success message', { exact: true });
  await messageInput.fill(message);
  await button('Next').click();
  await button('Playful').click();
  await button('Next').click();
  const step = page.locator('.tf-step-heading');
  const email = page.locator('form input[type=email]');
  const next = page.locator('.tf-step-actions button[type=submit]');
  assert.equal(await next.locator('svg').count(), 1);
  assert.ok(await page.locator('.tf-step-arrow[type=button]').isDisabled());
  const previewStarts = await watchStepTransitions(page);
  await next.click();
  assert.equal(await step.innerText(), 'Step 1 of 2');
  assert.deepEqual(await previewStarts(), []);
  await email.fill('visitor@example.org');
  await next.click();
  assert.equal(await step.innerText(), 'Step 2 of 2');
  assert.match((await previewStarts())[0], /^translateX\(\d/);
  assert.ok(await email.isHidden());
  await page.locator('form textarea').fill('Excellent');
  await button('Submit').click();
  const successText = page.locator('[role=status] .tf-description');
  assert.equal(await successText.innerText(), message);
  await page.locator('.fw-mail').getByRole('button', { name: 'Email', exact: true }).click();
  await page.locator('.fw-mail').getByText('visitor@example.org').waitFor();
  await page.locator('.fw-mail').getByText('Excellent').waitFor();
  await page.locator('.fw-mail-done').click();
  await button('Reset').click();
  assert.equal(await email.inputValue(), '');
  assert.equal(await step.innerText(), 'Step 1 of 2');
  await button('Save form').click();
  await button('Return to Forms').click();
  assert.equal(saves[0].shopId, 'Second');
  assert.equal(saves[0].category, 'survey');
  const { elements, settings } = JSON.parse(saves[0].formData);
  assert.equal(settings.layout, 'wizard');
  assert.equal(settings.wizardType, 'arrows');
  assert.equal(settings.stepTransition, 'slide-horizontal');
  assert.equal(settings.successMessage, message);
  assert.equal(elements[1].joinPrevious, true);
  await button('Preview Wizard survey').click();
  assert.equal(await step.innerText(), 'Step 1 of 2');
  await page.keyboard.press('Escape');
  await page.route('**/api/forms/wizard', route => route.fulfill({ json: { ...saves[0], id: 'wizard', isActive: true } }));
  await page.evaluate(() => history.pushState({}, '', '/forms/wizard/edit'));
  assert.equal(await button('Wizard').getAttribute('aria-pressed'), 'true');
  assert.equal(await wizardType.inputValue(), 'arrows');
  assert.equal(await transition.inputValue(), 'slide-horizontal');
  assert.equal(await dividers.count(), 2);
  await afterSubmit.click();
  assert.equal(await messageInput.inputValue(), message);

  await page.setViewportSize({ width: 375, height: 812 });
  await page.evaluate(() => history.pushState({}, '', '/form/created'));
  const publicEmail = page.getByLabel('Email Address');
  const publicStarts = await watchStepTransitions(page);
  await page.locator('.tf-step-fields ~ .tf-step-actions .tf-step-arrow[type=submit]').waitFor();
  await publicEmail.fill('test@example.org');
  await page.getByLabel('Text Field').fill('Mia');
  await publicEmail.press('Enter');
  await page.getByLabel('Text Area').fill('Great');
  await button('Previous').click();
  assert.equal(await publicEmail.inputValue(), 'test@example.org');
  const [forward, backward] = await publicStarts();
  assert.match(forward, /^translateX\(\d/);
  assert.match(backward, /^translateX\(-/);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await button('Next').click();
  assert.equal(await page.getByLabel('Text Area').inputValue(), 'Great');
  assert.equal((await publicStarts()).length, 2);
  assert.equal(submissions.length, 0);
  assert.equal(await successText.count(), 0);
  await button('Submit Form').click();
  await page.getByText('Success!').waitFor();
  assert.equal(await successText.innerText(), message);
  assert.deepEqual(submissions, [{ [elements[0].id]: 'test@example.org', [elements[1].id]: 'Mia', [elements[2].id]: 'Great' }]);
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
});

test('wizard drops on an existing form respect both sides of a step boundary', async t => {
  const { page, button, errors } = await openForms(t);
  const elements = [
    { id: 'email', name: 'email', type: 'email-input', label: 'Email' },
    { id: 'notes', name: 'notes', type: 'textarea', label: 'Notes' },
  ];
  await page.route('**/api/forms/steps', route => route.fulfill({ json: {
    id: 'steps', title: 'Feedback', category: 'survey', theme: '{"id":"modern"}', isActive: true,
    formData: JSON.stringify({ elements, settings: { layout: 'wizard' } }),
  } }));
  await page.evaluate(() => history.pushState({}, '', '/forms/steps/edit'));
  const newStep = button('Create new step');
  await newStep.waitFor();
  const order = () => page.locator('.fw-step-divider, .fw-grip').evaluateAll(nodes =>
    nodes.map(node => node.getAttribute('aria-label')?.replace(/^Move /, '') ?? '|'));
  const field = (name: string) => page.locator('.fw-field').filter({ has: button('Move ' + name) });
  const email = field('Email');
  const height = (await email.boundingBox())!.height;
  await button('Number Input').dragTo(email, { steps: 10, targetPosition: { x: 60, y: height - 10 } });
  await button('Text Input').dragTo(field('Notes'), { steps: 10, targetPosition: { x: 60, y: 10 } });
  assert.deepEqual(await order(), ['|', 'Email', 'Number', '|', 'Text Field', 'Notes']);

  // A field can switch steps even if its flat index doesn't change.
  await button('Move Text Field').dragTo(field('Number'), { steps: 10, targetPosition: { x: 60, y: height - 10 } });
  assert.deepEqual(await order(), ['|', 'Email', 'Number', 'Text Field', '|', 'Notes']);
  await button('Move Number').dragTo(newStep, { steps: 10 });
  assert.deepEqual(await order(), ['|', 'Email', 'Text Field', '|', 'Notes', '|', 'Number']);
  await button('Move Notes').dragTo(field('Number'), { steps: 10, targetPosition: { x: 60, y: 10 } });
  assert.deepEqual(await order(), ['|', 'Email', 'Text Field', '|', 'Notes', 'Number']);
  // dnd-kit suppresses clicks for 50ms after a drop.
  await button('Delete Notes').click({ delay: 75 });
  assert.deepEqual(await order(), ['|', 'Email', 'Text Field', '|', 'Number']);
  await button('Image').dragTo(page.locator('.fw-step-divider').last(), { steps: 10 });
  assert.deepEqual(await order(), ['|', 'Email', 'Text Field', '|', 'Image', 'Number']);

  await page.setViewportSize({ width: 375, height: 812 });
  await newStep.click({ delay: 75 });
  await page.getByRole('dialog').getByRole('button', { name: 'Label / Text' }).click();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await button('Add a field').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Textarea' }).click();
  assert.deepEqual(await order(), ['|', 'Email', 'Text Field', '|', 'Image', 'Number', '|', 'Section Title', 'Text Area']);
  assert.deepEqual(errors, []);
});

test('AI wizard supports grouping, instant layout changes, revisions, undo, saving and manual handoff', async t => {
  const { page, button, saves, manual, errors } = await openForms(t);
  await page.route('**/api/forms/branding', route => route.fulfill({ json: { companyName: 'Fennel' } }));
  const draft = {
    title: 'Visit feedback', description: 'Tell us about your visit.', compactMode: false, showProgressBar: true,
    fields: [
      { type: 'email-input', label: 'Email', required: true },
      { type: 'text-input', label: 'Name', required: false, joinPrevious: true },
      { type: 'textarea', label: 'Feedback', required: true },
    ],
  };
  const requests: any[] = [];
  await page.route('**/api/forms/generate', route => {
    const request = route.request().postDataJSON();
    requests.push(request);
    const fields = request.current ? draft.fields.map(({ joinPrevious, ...field }) => field) : draft.fields;
    // Some models emit a heading size as a standalone label before each section.
    const marker = { type: 'label', label: 'h2', required: false };
    return route.fulfill({ json: { draft: { ...draft, fields: [marker, ...fields, marker] }, language: 'en' } });
  });
  await button('New Form').first().click();
  await page.getByTestId('editor-picker-ai').click();
  await page.getByTestId('layout-wizard').click();
  await button('First').click();
  await button('Next').click();
  await button('Playful').click();
  await button('Next').click();
  const prompt = page.locator('#ai-prompt');
  assert.equal(await button('Wizard').getAttribute('aria-pressed'), 'true');
  const transition = page.getByRole('combobox', { name: 'Transition type' });
  const wizardType = page.getByRole('combobox', { name: 'Wizard type' });
  const wizardOptions = button('Wizard options');
  // The options wait for the preview, where their effect is visible.
  assert.equal(await wizardOptions.count(), 0);
  assert.equal(await wizardType.count(), 0);
  assert.equal(await transition.count(), 0);
  const choose = async (select: typeof wizardType, value: string) => {
    await wizardOptions.click();
    await select.selectOption(value);
    await page.keyboard.press('Escape');
    await select.waitFor({ state: 'hidden' });
  };
  await button('Use this example').click();
  assert.match(await prompt.inputValue(), /next step/);
  await button('Same step').click();
  await page.getByLabel('First field').fill('Email');
  await page.getByLabel('Second field').fill('Name');
  await button('Add to prompt').click();
  assert.match(await prompt.inputValue(), /Keep “Email” and “Name” together on the same step/);
  await button('Generate form').click();
  const heading = page.locator('.tf-step-heading');
  assert.equal(await heading.innerText(), 'Step 1 of 2');
  assert.equal(await page.locator('.tf-sheet').getByText('h2', { exact: true }).count(), 0);
  assert.equal(await wizardType.count(), 0);
  await choose(wizardType, 'numbers');
  await choose(transition, 'zoom');
  const markers = page.locator('.tf-step-markers button');
  assert.deepEqual(await markers.allTextContents(), ['1', '2']);
  await markers.last().click();
  assert.equal(await heading.innerText(), 'Step 1 of 2');
  await page.locator('.tf-form-logo').getByText('Fennel').waitFor();
  await button('Logo').click();
  await button('Hidden').click();
  assert.equal(await page.locator('.tf-form-logo').count(), 0);
  await page.keyboard.press('Escape');
  const starts = await watchStepTransitions(page);
  const nextStep = page.locator('.tf-step-actions button[type=submit]');
  const previousStep = page.locator('.tf-step-actions').getByRole('button', { name: 'Previous' });
  await page.locator('.tf-sheet input[type=email]').fill('visitor@example.org');
  await nextStep.click();
  assert.match((await starts())[0], /^scale\(/);
  await choose(wizardType, 'dots');
  assert.equal(await markers.last().getAttribute('aria-current'), 'step');
  assert.deepEqual(await markers.allTextContents(), ['', '']);
  await choose(transition, 'none');
  await previousStep.click();
  assert.equal((await starts()).length, 1);
  await choose(transition, 'fade');
  await nextStep.click();
  assert.equal((await starts())[1], 'none');
  await choose(transition, 'slide-vertical');
  await previousStep.click();
  assert.match((await starts())[2], /^translateY\(-/);
  assert.equal(requests[0].layout, 'wizard');
  assert.equal(requests[0].category, 'survey');
  await page.getByText('Step overview (2)').click();
  assert.deepEqual(await page.locator('.fw-step-overview li').allTextContents(), ['Email · Name', 'Feedback']);
  await button('Traditional').click();
  assert.equal(await heading.count(), 0);
  assert.equal(await wizardOptions.count(), 0);
  assert.ok(await page.locator('.tf-sheet textarea').isVisible());
  assert.equal(await button('Own step').count(), 0);
  await button('Wizard').click();
  assert.equal(await heading.innerText(), 'Step 1 of 2');
  assert.equal(requests.length, 1);
  await button('Own step').click();
  await page.getByLabel('Field name', { exact: true }).fill('Name');
  await button('Add to prompt').click();
  await button('Update preview').click();
  await page.getByText('Step 1 of 3').waitFor();
  assert.deepEqual(requests[1], { prompt: 'Put “Name” on its own step.', layout: 'wizard', category: 'survey', current: draft });
  await button('Undo last change').click();
  await page.getByText('Step 1 of 2').waitFor();
  await button('Save form').click();
  await button('Create Another Form').click();
  const stored = JSON.parse(saves[0].formData);
  assert.equal(stored.settings.layout, 'wizard');
  assert.deepEqual(stored.elements.map((field: { label: string }) => field.label), ['Email', 'Name', 'Feedback']);
  assert.equal(stored.settings.wizardType, 'dots');
  assert.equal(stored.settings.stepTransition, 'slide-vertical');
  assert.equal(stored.settings.logo.display, 'hidden');
  assert.equal(stored.elements[1].joinPrevious, true);
  assert.equal(saves[0].shopId, 'First');

  await page.getByTestId('editor-picker-ai').click();
  await page.getByTestId('layout-traditional').click();
  await button('Modern').click();
  await button('Next').click();
  await page.setViewportSize({ width: 375, height: 812 });
  await button('Wizard').click();
  await prompt.fill('Ask about a recent visit.');
  await button('Generate form').click();
  await button('Ask for changes').click();
  assert.equal(await button('Wizard').getAttribute('aria-pressed'), 'true');
  assert.equal(requests[2].layout, 'wizard');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  // Animation playback is set in Customize Appearance, not in the toolbar.
  await button('Style').click();
  await page.locator('.fw-categories [data-category=animated]').click();
  await button('Fox Post').click();
  await button('Preview').click();
  assert.equal(await button('Settings').count(), 0);
  await button('Customize Appearance').click();
  await page.getByRole('dialog').getByRole('switch', { name: 'Play animation on open' }).waitFor();
  await page.keyboard.press('Escape');
  await button('Open in Form Editor').click();
  assert.equal(await button('Wizard').getAttribute('aria-pressed'), 'true');
  assert.deepEqual(await page.locator('.fw-step-divider').allTextContents(), ['Step 1 of 2', 'Step 2 of 2']);
  assert.equal(await page.evaluate(() => localStorage.getItem('form-wizard-data')), manual);
  assert.deepEqual(errors, []);
});

test('stickers can be added, moved, resized and removed, and visitors see them in the same place', async t => {
  const { page, button, errors, saves } = await openForms(t);
  await page.evaluate(() => localStorage.removeItem('form-wizard-data'));
  await button('New Form').first().click();
  await page.getByTestId('editor-picker-manual').click();
  await button('Second').click();
  await button('Next').click();
  await page.locator('#form-title').fill('Plan your trip');
  await button('Email Input').click();
  await button('Next').click();
  await button('Minimal').click();
  const add = async (name: string) => {
    await button('Add sticker').click();
    await page.getByRole('region', { name: 'Travel', exact: true }).getByRole('button', { name, exact: true }).click();
    await page.getByRole('dialog').waitFor({ state: 'detached' });
  };
  // Stickers are added on the preview, and the style step shows the ones already placed.
  assert.equal(await button('Add sticker').count(), 0);
  await button('Next').click();
  await add('Compass');
  await button('Previous').click();
  await page.locator('.fw-theme[data-selected=true] .tf-sticker-compass').waitFor();
  await button('Next').click();
  await add('Plane');
  const editor = page.locator('.tf-editor');
  const sticker = (id: string) => editor.locator('.fw-sticker', { has: page.locator('.tf-sticker-' + id) });
  const box = async (locator: ReturnType<typeof page.locator>) => (await locator.boundingBox())!;
  const center = async (locator: ReturnType<typeof page.locator>) => {
    const { x, y, width, height } = await box(locator);
    return { x: x + width / 2, y: y + height / 2, width };
  };
  const drag = async (from: { x: number; y: number }, dx: number, dy: number) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + dx, from.y + dy, { steps: 4 });
    await page.mouse.up();
  };
  const near = (actual: number, expected: number, message: string) => assert.ok(Math.abs(actual - expected) < 2, `${message}: ${actual}, ${expected}`);

  // Two stickers never start on top of each other.
  const plane = await center(sticker('plane'));
  assert.ok(Math.abs(plane.x - (await center(sticker('compass'))).x) > 100);
  // Out of the card, into the page beside it.
  await drag(plane, -180, 120);
  const moved = await center(sticker('plane'));
  near(moved.x, plane.x - 180, 'x');
  near(moved.y, plane.y + 120, 'y');
  assert.ok(moved.x < (await box(editor)).x);
  // The corner follows the pointer while the center stays put.
  await drag(await center(sticker('plane').getByRole('slider')), 30, 30);
  const scaled = await center(sticker('plane'));
  near(scaled.width, moved.width + 60, 'size');
  near(scaled.x, moved.x, 'x after resizing');
  // It cannot be lost off the page.
  await drag(await center(sticker('compass')), 3000, -3000);
  const whole = await box(sticker('compass'));
  const canvas = await box(page.locator('.tf-sticker-page'));
  near(whole.x + whole.width, canvas.x + canvas.width, 'right edge');
  near(whole.y, canvas.y, 'top edge');
  await drag(await center(sticker('compass')), -200, 150);
  // Everything works from the keyboard as well.
  const before = await center(sticker('compass'));
  await sticker('compass').getByRole('button', { name: /arrow keys/ }).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowDown');
  const nudged = await center(sticker('compass'));
  assert.ok(nudged.x > before.x + 3 && nudged.y > before.y + 15);
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowUp');
  assert.ok((await center(sticker('compass'))).width > before.width + 3);
  await add('Globe');
  await sticker('globe').getByRole('button', { name: 'Remove Globe sticker' }).click();
  await add('Ramen');
  await sticker('ramen').getByRole('button', { name: /arrow keys/ }).focus();
  await page.keyboard.press('Delete');
  assert.equal(await editor.locator('.fw-sticker').count(), 2);

  // A finger drags the sticker without scrolling the page.
  const client = await page.context().newCDPSession(page);
  const finger = await center(sticker('compass'));
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
    client.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await touch('touchStart', finger.x, finger.y);
  await touch('touchMove', finger.x - 20, finger.y + 20);
  await touch('touchMove', finger.x - 60, finger.y + 40);
  await touch('touchEnd');
  near((await center(sticker('compass'))).x, finger.x - 60, 'touch x');
  near((await center(sticker('compass'))).y, finger.y + 40, 'touch y');

  /** Where a sticker sits relative to its card, as a visitor and the editor should both see it. */
  const place = (id: string) => page.locator('.tf-sticker', { has: page.locator('.tf-sticker-' + id) }).evaluate(el => {
    const card = el.parentElement!.getBoundingClientRect();
    const own = el.getBoundingClientRect();
    return [(own.x + own.width / 2 - card.x) / card.width, (own.y + own.height / 2 - card.y) / card.height, own.width / card.width]
      .map(value => Math.round(value * 100));
  });
  await button('Add sticker').click();
  const library = page.getByRole('dialog', { name: 'Sticker library' });
  await library.getByRole('region', { name: 'Arcade Alley' }).locator('.tf-sticker-arcade-alley-play svg').waitFor();
  assert.ok(await library.locator('svg[viewBox="0 0 400 400"]').count() < 50);
  await library.getByRole('navigation').getByRole('button', { name: 'Good Pup' }).click();
  assert.equal(await library.getByRole('region').count(), 1);
  const search = library.getByRole('textbox');
  await search.fill('does not exist');
  await library.getByText('No matching stickers').waitFor();
  await search.fill('cafe latte');
  await library.locator('.tf-sticker-capy-cafe-latte svg').waitFor();
  await search.press('ArrowDown');
  assert.ok(await library.getByRole('button', { name: 'Morning brew' }).evaluate(el => el === document.activeElement));
  await page.setViewportSize({ width: 390, height: 844 });
  await library.getByRole('combobox').selectOption({ label: 'Arcade Alley' });
  await library.locator('.tf-sticker-arcade-alley-play svg').waitFor();
  assert.ok(await library.evaluate(el => el.scrollWidth <= el.clientWidth));
  await library.getByRole('button', { name: 'Your turn' }).click();
  await page.setViewportSize({ width: 1440, height: 960 });
  const animated = page.locator('.tf-sticker-art.tf-sticker-arcade-alley-play svg');
  await animated.waitFor();
  const first = await animated.innerHTML();
  await page.waitForFunction(first => {
    const svg = document.querySelector('.tf-sticker-art.tf-sticker-arcade-alley-play svg');
    return svg && svg.innerHTML !== first;
  }, first);
  const placed = { compass: await place('compass'), plane: await place('plane') };
  await button('Save form').click();
  await button('Create Another Form').waitFor();
  const theme = JSON.parse(saves[0].theme);
  assert.deepEqual(theme.stickers.map(({ id }: { id: string }) => id), ['compass', 'plane', 'arcade-alley-play']);

  await page.route('**/api/forms/saved', route => route.fulfill({ json: { ...saves[0], id: 'saved' } }));
  await page.evaluate(() => history.pushState({}, '', '/forms/saved/edit'));
  await page.locator('#form-title').waitFor();
  await button('Preview').click();
  await sticker('plane').waitFor();
  await animated.waitFor();
  assert.deepEqual(await place('plane'), placed.plane);
  const savedPlane = await center(sticker('plane'));
  await page.mouse.click(savedPlane.x, savedPlane.y);
  await sticker('plane').getByRole('slider').waitFor();
  await drag(savedPlane, 50, 20);
  const repositioned = await center(sticker('plane'));
  near(repositioned.x, savedPlane.x + 50, 'edit x');
  near(repositioned.y, savedPlane.y + 20, 'edit y');

  await page.evaluate(() => history.pushState({}, '', '/form/created'));
  await page.locator('.tf-page .tf-sheet > .tf-sticker').first().waitFor();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await animated.waitFor();
  await page.waitForTimeout(100);
  const still = await animated.innerHTML();
  await page.waitForTimeout(150);
  assert.equal(await animated.innerHTML(), still);
  assert.deepEqual({ compass: await place('compass'), plane: await place('plane') }, placed);
  assert.equal(await page.locator('.fw-sticker').count(), 0);
  assert.equal(await page.locator('.tf-sticker').first().evaluate(el => getComputedStyle(el).pointerEvents), 'none');
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  // Beside the form there is no room on a phone, so the plane peeks in without covering the questions.
  const peek = await box(page.locator('.tf-sticker', { has: page.locator('.tf-sticker-plane') }));
  const email = await box(page.locator('.tf-input').first());
  assert.ok(peek.x + peek.width > 16 && peek.x + peek.width <= email.x + 2, JSON.stringify({ peek, email }));
  assert.deepEqual(errors, []);
});

test('logo settings update the preview and follow a traditional form to the library and public page', async t => {
  const { page, button, errors, saves } = await openForms(t);
  const branding = { companyName: 'Fennel', logoUrl: 'https://assets.example/logo.svg', darkLogoUrl: 'https://assets.example/white.svg' };
  await page.route('**/api/forms/branding', route => route.fulfill({ json: branding }));
  await page.route('https://assets.example/*.svg', route => route.fulfill({
    contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="180"><rect width="100%" height="100%" rx="32" fill="#234b45"/><text x="180" y="114" fill="white" text-anchor="middle" font-size="78">Fennel</text></svg>',
  }));
  await page.evaluate(() => localStorage.removeItem('form-wizard-data'));
  await button('New Form').first().click();
  await page.getByTestId('editor-picker-manual').click();
  await button('Second').click();
  await button('Next').click();
  await page.locator('#form-title').fill('Visit feedback');
  await button('Email Input').click();
  await button('Next').click();
  await button('Modern').click();
  await button('Next').click();
  const logo = page.getByRole('img', { name: branding.companyName });
  await logo.waitFor();
  assert.equal(await page.locator('.tf-form-logo + .tf-sheet').count(), 1);
  await button('Logo').click();
  const picker = page.getByRole('region', { name: 'Form logo' });
  const choose = (name: string) => picker.getByRole('button', { name, exact: true }).click();
  assert.equal(await logo.getAttribute('src'), branding.logoUrl);
  await choose('White logo');
  assert.equal(await logo.getAttribute('src'), branding.darkLogoUrl);
  await choose('Dark logo');
  assert.equal(await logo.getAttribute('src'), branding.logoUrl);
  await choose('White logo');
  await choose('In header');
  await choose('Right');
  await choose('Small');
  await choose('Custom color');
  await picker.getByLabel('Logo background color').fill('#135724');
  const checkLogo = async () => {
    await page.locator('.tf-header .tf-form-logo img').waitFor();
    assert.equal(await logo.getAttribute('src'), branding.darkLogoUrl);
    assert.equal(await logo.evaluate(img => getComputedStyle(img).backgroundColor), 'rgb(19, 87, 36)');
    assert.ok(await logo.evaluate(img => {
      const rect = img.getBoundingClientRect();
      return img.clientHeight === 64 && Math.abs(rect.right - img.parentElement!.getBoundingClientRect().right) < 1;
    }));
  };
  await checkLogo();
  await page.setViewportSize({ width: 375, height: 812 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await choose('Company name');
  assert.ok(await picker.getByRole('button', { name: 'White logo' }).isDisabled());
  await page.locator('.tf-header .tf-form-logo').getByText('Fennel').waitFor();
  await choose('Hidden');
  assert.equal(await page.locator('.tf-form-logo').count(), 0);
  assert.ok(await picker.getByRole('button', { name: 'Transparent' }).isDisabled());
  await choose('Logo');
  await page.keyboard.press('Escape');
  await checkLogo();
  await page.setViewportSize({ width: 1440, height: 960 });
  await button('Save form').click();
  await button('Return to Forms').click();
  assert.deepEqual(JSON.parse(saves[0].formData).settings.logo,
    { variant: 'white', placement: 'header', alignment: 'right', size: 'small', display: 'logo', background: 'custom', backgroundColor: '#135724' });
  assert.ok(!saves[0].formData.includes(branding.logoUrl));
  assert.ok(!saves[0].formData.includes(branding.darkLogoUrl));
  await button('Preview Visit feedback').click();
  await checkLogo();
  await page.keyboard.press('Escape');
  await page.route('**/api/forms/public/created', route => route.fulfill({ json: { ...saves[0], ...branding } }));
  await page.setViewportSize({ width: 375, height: 812 });
  await page.evaluate(() => history.pushState({}, '', '/form/created'));
  await page.locator('.tf-page').waitFor();
  await checkLogo();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
});

test('animation autoplay survives saving and editing while completion always plays', async t => {
  const { page, button, saves, errors } = await openForms(t);
  await page.evaluate(() => localStorage.removeItem('form-wizard-data'));
  await button('New Form').first().click();
  await page.getByTestId('editor-picker-manual').click();
  await button('Second').click();
  await button('Next').click();
  await page.locator('#form-title').fill('Animated survey');
  await button('Email Input').click();
  await button('Next').click();
  const appearance = page.getByRole('dialog', { name: 'Customize Appearance' });
  const autoplay = appearance.getByRole('switch', { name: 'Play animation on open' });
  const openAppearance = () => button('Customize Appearance').click();
  const applyAppearance = async () => {
    await button('Apply changes').click();
    await appearance.waitFor({ state: 'hidden' });
  };
  const closeAppearance = async () => {
    await page.keyboard.press('Escape');
    await appearance.waitFor({ state: 'hidden' });
  };
  await button('Modern').click();
  assert.equal(await button('Settings').count(), 0);
  await button('Fox Post').click();
  assert.equal(await page.getByRole('switch', { name: 'Play animation on open' }).count(), 0);
  assert.equal(await button('Settings').count(), 0);
  assert.equal(await button('Customize Appearance').count(), 0);
  await button('Next').click();
  assert.equal(await button('Settings').count(), 0);
  await openAppearance();
  assert.ok(await autoplay.isChecked());
  await autoplay.click();
  await applyAppearance();
  const paused = (el: Element) => {
    const animations = el.getAnimations({ subtree: true });
    return animations.length > 0 && animations.every(a => a.playState === 'paused');
  };
  await button('Previous').click();
  assert.equal(await button('Settings').count(), 0);
  assert.ok(await page.locator('.fw-theme[data-selected=true] .tf-motion').evaluate(paused));
  await button('Next').click();
  assert.ok(await page.locator('.tf-motion').evaluate(paused));
  await openAppearance();
  assert.equal(await autoplay.isChecked(), false);
  await autoplay.click();
  await applyAppearance();
  await button('Pause animation').waitFor();
  await openAppearance();
  await autoplay.click();
  await applyAppearance();
  await button('Play animation').click();
  await button('Pause animation').waitFor();
  await openAppearance();
  assert.equal(await autoplay.isChecked(), false);
  await closeAppearance();
  await button('Save form').click();
  await button('Return to Forms').click();
  assert.equal(JSON.parse(saves[0].formData).settings.animationAutoplay, false);
  await button('Preview Animated survey').click();
  assert.ok(await page.getByRole('dialog').locator('.tf-motion').evaluate(paused));
  await page.keyboard.press('Escape');

  await page.evaluate(() => history.pushState({}, '', '/form/created'));
  await page.getByLabel('Email Address').fill('guest@example.org');
  assert.ok(await page.locator('.tf-motion').evaluate(paused));
  await button('Submit Form').click();
  assert.ok(await page.getByRole('status').locator('[data-effect]').evaluate(el =>
    el.getAnimations().some(a => a.playState === 'running')));

  await page.route('**/api/forms/saved', route => route.fulfill({ json: { ...saves[0], id: 'saved' } }));
  await page.evaluate(() => history.pushState({}, '', '/forms/saved/edit'));
  await button('Preview').click();
  assert.equal(await button('Settings').count(), 0);
  await openAppearance();
  assert.equal(await autoplay.isChecked(), false);
  await closeAppearance();
  assert.ok(await page.locator('.tf-motion').evaluate(paused));
  assert.deepEqual(errors, []);
});

test('editing an animated form can remove the logo backing and restore theme or custom colors', async t => {
  const { page, button, errors } = await openForms(t);
  const branding = { companyName: 'Fennel', logoUrl: 'https://assets.example/leaf.svg' };
  const form = {
    id: 'leaf', title: 'Visit feedback', isActive: true, theme: JSON.stringify({ id: 'fox-post' }),
    formData: JSON.stringify({ elements: [{ id: 'email', type: 'email-input', name: 'email', label: 'Email' }], settings: {} }),
  };
  await page.route('**/api/forms/branding', route => route.fulfill({ json: branding }));
  await page.route(branding.logoUrl, route => route.fulfill({
    contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><circle cx="48" cy="48" r="40" fill="green"/></svg>',
  }));
  await page.route('**/api/forms/leaf', route => {
    if (route.request().method() === 'PUT') Object.assign(form, route.request().postDataJSON());
    return route.fulfill({ json: form });
  });
  await page.evaluate(() => history.pushState({}, '', '/forms/leaf/edit'));
  await button('Preview').click();
  const logo = page.locator('.tf-animated .tf-form-logo img');
  const background = () => logo.evaluate(img => getComputedStyle(img).backgroundColor);
  const paper = await background();
  assert.notEqual(paper, 'rgba(0, 0, 0, 0)');
  await button('Logo').click();
  const picker = page.getByRole('region', { name: 'Form logo' });
  const choose = (name: string) => picker.getByRole('button', { name, exact: true }).click();
  assert.equal(await picker.locator('p > svg').count(), 0);
  await choose('White logo');
  const warning = picker.getByText(/hasn’t been uploaded/);
  await warning.waitFor();
  assert.ok(await warning.evaluate(el => {
    const icon = el.querySelector('svg')!.getBoundingClientRect();
    const text = document.createRange();
    text.selectNodeContents(el.querySelector('svg')!.nextSibling!);
    const firstLine = text.getClientRects()[0];
    return icon.width === parseFloat(getComputedStyle(el).fontSize) && icon.height === icon.width &&
      icon.right < firstLine.left && icon.top < firstLine.bottom && icon.bottom > firstLine.top;
  }));
  assert.equal(await logo.getAttribute('src'), branding.logoUrl);
  await choose('Transparent');
  assert.equal(await background(), 'rgba(0, 0, 0, 0)');
  assert.equal(await logo.evaluate(img => getComputedStyle(img).padding), '0px');
  await choose('Custom color');
  await choose('#18181b');
  assert.equal(await background(), 'rgb(24, 24, 27)');
  await picker.getByLabel('Hex color').fill('#123456');
  assert.equal(await background(), 'rgb(18, 52, 86)');
  await choose('Theme');
  assert.equal(await background(), paper);
  await choose('Custom color');
  assert.equal(await background(), 'rgb(18, 52, 86)');
  await choose('Transparent');
  await button('Save form').click();
  await button('Create Another Form').waitFor();
  assert.equal(JSON.parse(form.formData).settings.logo.background, 'transparent');
  await page.route('**/api/forms/public/leaf', route => route.fulfill({ json: { ...form, ...branding } }));
  await page.evaluate(() => history.pushState({}, '', '/form/leaf'));
  await page.locator('.tf-page').waitFor();
  assert.equal(await background(), 'rgba(0, 0, 0, 0)');
  assert.deepEqual(errors, []);
});

test('None removes a photo icon in the editor, library and published form until restored', async t => {
  const { page, button, saves, errors } = await openForms(t);
  await page.evaluate(() => localStorage.removeItem('form-wizard-data'));
  await button('New Form').first().click();
  await page.getByTestId('editor-picker-manual').click();
  await button('Second').click();
  await button('Next').click();
  await page.locator('#form-title').fill('Trip survey');
  await button('Email Input').click();
  await button('Next').click();
  await button('Photos').click();
  await page.getByRole('navigation', { name: 'Style categories' }).getByRole('button', { name: 'Nature' }).click();
  await button('Alpine Lake').click();
  const content = (el: Element) => getComputedStyle(el, '::before').content;
  const sample = page.locator('.fw-sample.tf-alpine-lake .tf-header');
  assert.notEqual(await sample.evaluate(content), 'none');
  await button('Next').click();
  await button('Change icon').click();
  await button('None').click();
  await button('Previous').click();
  assert.equal(await sample.evaluate(content), 'none');
  await button('Next').click();
  const header = page.locator('.tf-header');
  assert.equal(await header.evaluate(content), 'none');
  await button('Save form').click();
  await button('Return to Forms').click();
  assert.equal(JSON.parse(saves[0].theme).icon, 'none');
  const cover = button('Preview Trip survey');
  await cover.waitFor();
  assert.ok(await cover.locator('.forms-band').isHidden());
  await cover.click();
  assert.equal(await page.getByRole('dialog').locator('.tf-header').evaluate(content), 'none');
  await page.keyboard.press('Escape');
  await page.evaluate(() => history.pushState({}, '', '/form/created'));
  assert.equal(await page.locator('.tf-page .tf-header').evaluate(content), 'none');
  await page.route('**/api/forms/saved', route => route.fulfill({ json: { ...saves[0], id: 'saved' } }));
  await page.evaluate(() => history.pushState({}, '', '/forms/saved/edit'));
  await button('Preview').click();
  assert.equal(await header.evaluate(content), 'none');
  await button('Change icon').click();
  assert.equal(await button('None').getAttribute('aria-pressed'), 'true');
  await button('Restore original icon').click();
  assert.notEqual(await header.evaluate(content), 'none');
  assert.deepEqual(errors, []);
});

test('a category and search find a new form icon that carries through to the public page', async t => {
  const { page, button, saves, errors } = await openForms(t);
  await page.evaluate(() => localStorage.removeItem('form-wizard-data'));
  await button('New Form').first().click();
  await page.getByTestId('editor-picker-manual').click();
  await button('Second').click();
  await button('Next').click();
  await page.locator('#form-title').fill('Book a visit');
  await button('Email Input').click();
  await button('Next').click();
  await button('Photos').click();
  await page.getByRole('navigation', { name: 'Style categories' }).getByRole('button', { name: 'Nature' }).click();
  await button('Alpine Lake').click();
  await button('Next').click();
  await button('Change icon').click();
  const picker = page.getByRole('dialog', { name: 'Change icon' });
  const category = picker.getByRole('combobox', { name: 'Icon category' });
  await category.selectOption('events');
  assert.equal(await picker.getByRole('button', { name: 'Heart', exact: true }).count(), 0);
  await page.setViewportSize({ width: 375, height: 812 });
  assert.ok(await picker.evaluate(el => el.scrollWidth <= el.clientWidth));
  await picker.getByRole('searchbox').fill('calendar clock');
  const choice = picker.getByRole('button', { name: 'Appointment' });
  const mask = await choice.locator('.fw-icon-mask').evaluate(el => getComputedStyle(el).maskImage);
  assert.match(mask, /url\(/);
  await choice.click();
  await page.setViewportSize({ width: 1440, height: 960 });
  const header = page.locator('.tf-icon-calendar-clock .tf-header');
  const readMask = (el: Element) => getComputedStyle(el, '::before').maskImage;
  assert.equal(await header.evaluate(readMask), mask);
  await button('Change icon').click();
  assert.equal(await category.inputValue(), '');
  assert.equal(await button('Appointment').getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('Escape');
  await button('Save form').click();
  await button('Create Another Form').waitFor();
  assert.equal(JSON.parse(saves[0].theme).icon, 'calendar-clock');
  await page.evaluate(() => history.pushState({}, '', '/form/created'));
  assert.equal(await page.locator('.tf-page .tf-header').evaluate(readMask), mask);
  assert.deepEqual(errors, []);
});

test('on-screen promotion links by ID, previews without usage and renders the live offer only after submission', async t => {
  const { page, button, errors, saves } = await openForms(t);
  const id = '2b91f37e-6f07-4ccb-b183-b238711420f2';
  const promotion = {
    title: 'A little extra', description: 'For our guests', type: 'sale', contentHtml: '<p>Redeem at checkout</p>',
    code: 'SAVE10', termsHtml: '<p>One per customer</p>', maxUses: 30, validTo: '2030-01-12T12:00:00Z',
  };
  const uses: string[] = [];
  await page.route('**/api/promotions**', route => {
    const url = new URL(route.request().url());
    if (route.request().method() !== 'GET') uses.push(url.pathname);
    if (url.pathname === '/api/promotions') return route.fulfill({ json: {
      promotions: [{ id, title: promotion.title, type: promotion.type, remaining: 27 }], pagination: { pages: 1 },
    } });
    return route.fulfill({ json: { status: 'active', promotion, usageCount: 3 } });
  });
  await page.evaluate(() => localStorage.removeItem('form-wizard-data'));
  await button('New Form').first().click();
  await page.getByTestId('editor-picker-manual').click();
  await button('Second').click();
  await button('Next').click();
  await page.locator('#form-title').fill('Guest offer');
  await button('Email Input').click();
  await page.getByRole('tab', { name: 'After submit' }).click();
  await page.getByLabel('Success message', { exact: true }).fill('Thank you, guest!');
  const choose = async () => {
    await button('Add offer').click();
    await page.getByRole('button', { name: /A little extra.*27 uses left/ }).click();
    await page.getByText(/Active.*3\/30/).waitFor();
  };
  await choose();
  await button('Remove on-screen offer').click();
  await choose();
  await button('Next').click();
  await button('Modern').click();
  await button('Next').click();
  await page.locator('form input[type=email]').fill('jo@example.org');
  await button('Submit').click();
  const card = page.locator('[role=status]');
  await card.getByText('Thank you, guest!').waitFor();
  await card.getByText('SAVE10').waitFor();
  await card.getByText('Terms and Conditions').click();
  await card.getByText('One per customer').waitFor();
  await page.locator('.fw-mail-done').click();
  await button('Save form').click();
  await button('Return to Forms').click();
  assert.equal(JSON.parse(saves[0].formData).settings.successPromotionId, id);
  assert.ok(!saves[0].formData.includes('SAVE10'));
  assert.deepEqual(uses, []);
  await page.route('**/api/forms/public/created/submit', route => route.fulfill({
    json: { promotion: { ...promotion, code: 'FRESH15' } },
  }));
  await page.setViewportSize({ width: 375, height: 812 });
  await page.evaluate(() => history.pushState({}, '', '/form/created'));
  await page.getByLabel('Email Address').fill('guest@example.org');
  assert.equal(await page.locator('.tf-promotion').count(), 0);
  await button('Submit Form').click();
  await card.getByText('Thank you, guest!').waitFor();
  await card.locator('[data-promotion-type=sale]').getByText('FRESH15').waitFor();
  await card.getByText('For our guests').waitFor();
  await card.getByText(/2030.*30/).waitFor();
  await card.getByText('Terms and Conditions').click();
  await card.getByText('One per customer').waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
});

test('appearance edits are scoped, reversible and shared by the editor and the public form', async t => {
  const { page, button, saves, errors } = await openForms(t);
  await page.evaluate(() => localStorage.removeItem('form-wizard-data'));
  await button('New Form').first().click();
  await page.getByTestId('editor-picker-manual').click();
  await button('Second').click();
  await button('Next').click();
  await page.locator('#form-title').fill('Sunday post');
  await button('Email Input').click();
  await button('Next').click();
  await button('Fox Post').click();
  const open = button('Customize Appearance');
  assert.equal(await open.count(), 0);
  await button('Next').click();
  await open.click();
  const dialog = page.getByRole('dialog', { name: 'Customize Appearance' });
  const color = (name: string) => dialog.getByRole('textbox', { name, exact: true });
  const background = (el: Element) => getComputedStyle(el).backgroundColor;
  const sheet = dialog.locator('.tf-sheet');
  const initial = await sheet.evaluate(background);
  const designs = dialog.getByRole('group', { name: 'Background designs' });
  const design = (name: string) => designs.getByRole('button', { name, exact: true });
  const pageImage = (el: Element) => getComputedStyle(el).backgroundImage;
  const preview = dialog.locator('.fa-page');
  const images = new Set<string>();
  for (const name of ['Sorbet', 'Seaside', 'Dot grid', 'Confetti', 'Sunrise', 'Lagoon', 'Ripple']) {
    await design(name).click();
    assert.equal(await design(name).getAttribute('aria-pressed'), 'true');
    const image = await preview.evaluate(pageImage);
    assert.equal(image, await design(name).locator('span').evaluate(pageImage));
    assert.match(image, /gradient/);
    images.add(image);
  }
  assert.equal(images.size, 7);
  const matched = dialog.getByRole('group', { name: 'Matched to Fox Post' });
  const match = (name: string) => matched.getByRole('button', { name: `Fox Post · ${name}`, exact: true });
  for (const name of ['Sorbet', 'Seaside', 'Dot grid', 'Confetti', 'Sunrise', 'Lagoon', 'Ripple']) {
    await match(name).click();
    assert.equal(await match(name).getAttribute('aria-pressed'), 'true');
    assert.equal(await designs.locator('[aria-pressed=true]').count(), 0);
    const image = await preview.evaluate(pageImage);
    assert.match(image, /gradient/);
    assert.equal(image, await match(name).locator('span').evaluate(pageImage));
    assert.equal(image, await dialog.locator('.fa-color').first().locator('label').evaluate(pageImage));
    images.add(image);
  }
  assert.equal(images.size, 14);
  await color('Page background').fill('#112233');
  assert.equal(await preview.evaluate(background), 'rgb(17, 34, 51)');
  assert.equal(await designs.locator('[aria-pressed=true]').count(), 0);
  await design('Sorbet').click();
  await button('Presets for Page background').click();
  await button('Soft').click();
  assert.equal(await designs.locator('[aria-pressed=true]').count(), 0);
  assert.equal(await preview.evaluate(pageImage), await button('Soft').evaluate(pageImage));
  await design('Sorbet').click();
  await button('Reset Page background').click();
  assert.equal(await design('Theme').getAttribute('aria-pressed'), 'true');
  await design('Confetti').click();
  await color('Button').fill('#123456');
  assert.equal(await dialog.locator('.tf-button').evaluate(background), 'rgb(18, 52, 86)');
  assert.equal(await sheet.evaluate(background), initial);
  await dialog.getByRole('switch').click();
  await dialog.locator('.tf-motion[data-paused=true]').waitFor();
  await button('Cancel').click();
  await open.click();
  assert.equal(await color('Button').inputValue(), '');
  assert.equal(await design('Theme').getAttribute('aria-pressed'), 'true');
  await match('Seaside').click();
  const seaside = await preview.evaluate(pageImage);
  await page.setViewportSize({ width: 375, height: 760 });
  assert.ok(await designs.evaluate(el => el.scrollWidth <= el.clientWidth));
  assert.ok(await matched.evaluate(el => el.scrollWidth <= el.clientWidth));
  await page.setViewportSize({ width: 1440, height: 960 });
  assert.ok(await dialog.getByRole('switch').isChecked());
  await button('Slow').click();
  await page.waitForFunction(() => document.querySelector('.fa-preview .tf-motion')
    ?.getAnimations({ subtree: true }).some(animation => animation.playbackRate === .65));
  await dialog.getByRole('switch').click();
  await color('Button').fill('#123456');
  await button('Fields').click();
  await color('Field fill').fill('#fedcba');
  await button('Style').click();
  await button('Serif').click();
  await page.setViewportSize({ width: 375, height: 760 });
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
  await button('Apply changes').click();
  await page.setViewportSize({ width: 1440, height: 960 });
  const verify = async () => {
    await page.locator('.tf-fox-post .tf-motion[data-paused=true]').waitFor();
    assert.equal(await page.locator('.tf-background.tf-fox-post').evaluate(pageImage), seaside);
    assert.equal(await page.locator('.tf-button[type=submit]').evaluate(background), 'rgb(18, 52, 86)');
    assert.equal(await page.locator('.tf-input').evaluate(background), 'rgb(254, 220, 186)');
    assert.match(await page.locator('.tf-title').evaluate(el => getComputedStyle(el).fontFamily), /Georgia/);
  };
  await verify();
  await button('Save form').click();
  await button('Return to Forms').click();
  assert.deepEqual(JSON.parse(saves[0].theme).customColors, { backgroundDesign: 'theme-seaside', button: '#123456', inputBackground: '#fedcba', font: 'serif', animationSpeed: 'slow' });
  assert.equal(await page.locator('.forms-cover-art:has(.tf-fox-post)').evaluate(pageImage), seaside);
  await button('Preview Sunday post').click();
  await verify();
  await page.keyboard.press('Escape');
  await page.evaluate(() => history.pushState({}, '', '/form/created'));
  await verify();
  await page.route('**/api/forms/saved', route => route.fulfill({ json: { ...saves[0], id: 'saved' } }));
  await page.evaluate(() => history.pushState({}, '', '/forms/saved/edit'));
  await button('Preview').click();
  await verify();
  await open.click();
  assert.equal(await color('Button').inputValue(), '#123456');
  assert.equal(await match('Seaside').getAttribute('aria-pressed'), 'true');
  await design('Dot grid').click();
  assert.equal(await preview.evaluate(el => getComputedStyle(el).backgroundSize), '20px 20px');
  await button('Reset all').click();
  await button('Apply changes').click();
  await page.locator('.tf-fox-post .tf-motion[data-paused=false]').waitFor();
  assert.equal(await page.locator('.tf-sheet').getAttribute('data-appearance'), null);
  assert.deepEqual(errors, []);
});

test('classic styles can be edited without losing their identity when trying photo styles', async t => {
  const { page, button, errors } = await openForms(t);
  const form = {
    id: 'older', title: 'Weekly', isActive: true, theme: 'newspaper',
    formData: JSON.stringify({ elements: [{ id: 'email', type: 'email-input', name: 'email', label: 'Email' }], settings: { showProgressBar: true } }),
  };
  await page.route('**/api/forms/older', route => {
    if (route.request().method() === 'PUT') Object.assign(form, route.request().postDataJSON());
    return route.fulfill({ json: form });
  });
  await page.evaluate(() => history.pushState({}, '', '/forms/older/edit'));
  await button('Style').click();
  assert.equal(await button('Newspaper').getAttribute('aria-pressed'), 'true');
  const dialog = page.getByRole('dialog', { name: 'Customize Appearance' });
  assert.equal(await button('Customize Appearance').count(), 0);
  await button('Preview').click();
  await button('Customize Appearance').click();
  assert.equal(await dialog.getByRole('switch').count(), 0);
  await button('Sorbet').click();
  await dialog.getByLabel('Progress bar', { exact: true }).fill('#ff0000');
  await dialog.getByLabel('Form title', { exact: true }).fill('#123456');
  await button('Presets for Button').click();
  await button('Ocean').click();
  await button('Apply changes').click();
  await button('Style').click();
  await button('Photos').click();
  const categories = page.getByRole('navigation', { name: 'Style categories' });
  await categories.getByRole('button', { name: 'Nature' }).click();
  await button('Alpine Lake').click();
  assert.equal(await button('Customize Appearance').count(), 0);
  await button('Preview').click();
  await button('Customize Appearance').click();
  assert.equal(await dialog.getByLabel('Page background', { exact: true }).count(), 0);
  assert.equal(await dialog.getByRole('group', { name: 'Background designs' }).count(), 0);
  await button('Alpine Lake · Dot grid').click();
  const preview = dialog.locator('.tf-background');
  assert.equal(await preview.evaluate(el => getComputedStyle(el, '::before').display), 'none');
  assert.equal(await preview.evaluate(el => getComputedStyle(el).backgroundSize), '20px 20px');
  assert.equal(await button('Dim').count(), 0);
  await dialog.getByRole('button', { name: 'Photo', exact: true }).click();
  assert.equal(await preview.evaluate(el => getComputedStyle(el, '::before').display), 'block');
  await button('Dim').click();
  assert.equal(await dialog.locator('.tf-background').evaluate(el => getComputedStyle(el, '::before').filter), 'brightness(0.65)');
  await button('Apply changes').click();
  await button('Style').click();
  await categories.getByRole('button', { name: 'Essentials' }).click();
  await button('Newspaper').click();
  await button('Preview').click();
  assert.equal(await page.locator('.tf-title').evaluate(el => getComputedStyle(el).color), 'rgb(18, 52, 86)');
  await button('Save form').click();
  await button('Create Another Form').waitFor();
  const saved = JSON.parse(form.theme);
  assert.equal(saved.id, 'newspaper');
  assert.equal(saved.customColors.backgroundDesign, 'sorbet');
  assert.equal(saved.customColors.photoBrightness, undefined);
  assert.match(saved.customColors.buttonGradient, /linear-gradient/);
  await page.route('**/api/forms/public/older', route => route.fulfill({ json: form }));
  await page.evaluate(() => history.pushState({}, '', '/form/older'));
  assert.equal(await page.locator('.tf-progress > div').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 0, 0)');
  assert.match(await page.locator('.tf-button').evaluate(el => getComputedStyle(el).backgroundImage), /linear-gradient/);
  assert.deepEqual(errors, []);
});

test('the field panel sets one field to a half row, and compact mode covers the rest', async t => {
  const { page, button, errors } = await openForms(t);
  const elements = ['First', 'Second', 'Third', 'Fourth'].map((label, index) => (
    { id: label, name: label.toLowerCase(), type: index ? 'text-input' : 'email-input', label, helpText: '' }));
  const form = (fields: object[], settings = {}) => ({
    id: 'widths', title: 'Feedback', category: 'survey', theme: '{"id":"modern"}', isActive: true,
    formData: JSON.stringify({ elements: fields, settings }),
  });
  await page.route('**/api/forms/widths', route => route.fulfill({ json: form(elements) }));
  await page.evaluate(() => history.pushState({}, '', '/forms/widths/edit'));
  const field = (name: string) => page.locator('.fw-field').filter({ has: button('Move ' + name) });
  await field('First').waitFor();
  /** Each field's column and row, such as "0:1" for the left half of the second row. */
  const places = () => page.locator('.fw-field').evaluateAll(nodes => {
    const boxes = nodes.map(node => node.getBoundingClientRect());
    const tops = [...new Set(boxes.map(box => Math.round(box.top)))];
    const left = Math.min(...boxes.map(box => box.left));
    const width = nodes[0].closest('.fw-drop')!.clientWidth;
    return boxes.map(box => (box.width > width * 0.75 ? 'full' : box.left > left + 9 ? 'right' : 'left')
      + ':' + tops.indexOf(Math.round(box.top)));
  });
  const settle = () => page.waitForTimeout(700);
  const setWidth = async (name: string, width: 'Full row' | 'Half row') => {
    await field(name).click({ position: { x: 20, y: 12 } });
    await button(width).click();
    assert.equal(await button(width).getAttribute('aria-pressed'), 'true');
    await settle();
  };

  await setWidth('Second', 'Half row');
  assert.deepEqual(await places(), ['full:0', 'left:1', 'full:2', 'full:3']);
  await setWidth('Third', 'Half row');
  assert.deepEqual(await places(), ['full:0', 'left:1', 'right:1', 'full:2']);
  await setWidth('Second', 'Full row');
  assert.deepEqual(await places(), ['full:0', 'full:1', 'left:2', 'full:3']);
  await setWidth('Third', 'Full row');

  await page.getByRole('tab', { name: 'Form', exact: true }).click();
  await page.getByLabel('Compact Mode').check();
  await settle();
  assert.deepEqual(await places(), ['left:0', 'right:0', 'left:1', 'right:1']);
  await field('Second').click({ position: { x: 20, y: 12 } });
  assert.equal(await button('Half row').getAttribute('aria-pressed'), 'true');
  await setWidth('Second', 'Full row');
  assert.deepEqual(await places(), ['full:0', 'full:1', 'left:2', 'right:2']);

  await button('Preview').click();
  const inputs = page.locator('form input:is([type=text], [type=email]):not([name=_hp_email])');
  await inputs.nth(3).waitFor();
  const tops = await inputs.evaluateAll(nodes => nodes.map(node => Math.round(node.getBoundingClientRect().top)));
  assert.equal(new Set(tops).size, 3);
  assert.equal(tops[2], tops[3]);

  // The public form shows the same rows, and stacks them on a phone.
  const half = elements.map((item, index) => index && index < 3 ? { ...item, rowLayout: 'half' } : item);
  half.push({ ...elements[0], id: 'Alone', name: 'alone', label: 'Alone', rowLayout: 'half' } as typeof half[number]);
  await page.route('**/api/forms/public/widths', route => route.fulfill({ json: form(half) }));
  await page.evaluate(() => history.pushState({}, '', '/form/widths'));
  await inputs.nth(4).waitFor();
  const widths = () => inputs.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().width));
  const [full, second, third, fourth, alone] = await widths();
  assert.equal(full, fourth);
  assert.ok(second < full / 2 && second > full / 3, `${second} of ${full}`);
  assert.deepEqual([third, alone], [second, second]);
  await page.setViewportSize({ width: 375, height: 812 });
  assert.equal(new Set(await widths()).size, 1);
  assert.deepEqual(errors, []);
});

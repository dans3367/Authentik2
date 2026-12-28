import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { chromium } from 'playwright';

test('billing previews a downgrade, keeps the current plan visible and supports undo', async t => {
  const { outputFiles } = await build({
    stdin: { contents: `
      import { createRoot } from 'react-dom/client';
      import { QueryClientProvider } from '@tanstack/react-query';
      import { Provider } from 'react-redux';
      import { store } from '@/store';
      import '@/i18n';
      import { queryClient } from '@/lib/queryClient';
      import Subscribe from '@/pages/subscribe';
      import { CompanySubscription } from '@/pages/company-subscription';
      const Billing = location.pathname === "/subscribe" ? Subscribe : CompanySubscription;
      createRoot(document.querySelector("main")).render(
        <Provider store={store}><QueryClientProvider client={queryClient}><Billing /></QueryClientProvider></Provider>);
    `, resolveDir: process.cwd(), loader: 'tsx' },
    bundle: true, write: false, jsx: 'automatic', outdir: 'out',
    loader: { '.svg': 'empty', '.png': 'empty' },
    external: ['/fonts/*', '/images/*'],
    define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
  });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  for (const path of ['/company', '/subscribe']) {
    const page = await browser.newPage({ locale: 'en-US', timezoneId: 'UTC' });
    page.setDefaultTimeout(5000);
    const errors: Error[] = [];
    page.on('pageerror', error => errors.push(error));
    const effectiveDate = '2030-08-14T12:30:00.000Z';
    const pro = { id: 'pro', name: 'Pro', displayName: 'Pro Plan', price: '79', featureSet: 'full', features: [] };
    const light = { ...pro, id: 'light', name: 'Light', displayName: 'Light Plan', price: '10', featureSet: 'light' };
    let scheduled = false;
    const changes: unknown[] = [];
    await page.route('**/*', route => {
      const req = route.request();
      const { pathname } = new URL(req.url());
      if (req.isNavigationRequest()) return route.fulfill({ contentType: 'text/html', body: '<!doctype html><main></main>' });
      if (pathname.endsWith('/get-session')) return route.fulfill({ json: {
        session: { id: 's', userId: 'u', token: 't', expiresAt: '2099-01-01T00:00:00.000Z' },
        user: { id: 'u', role: 'Owner', tenantId: 'team', email: 'owner@example.org' },
      } });
      if (pathname === '/api/me/permissions') return route.fulfill({ json: { permissions: { 'billing.manage_subscription': true } } });
      if (pathname === '/api/shops') return route.fulfill({ json: { shops: [] } });
      if (pathname === '/api/subscription/tenant-plan') return route.fulfill({ json: { plan: pro } });
      if (pathname.endsWith('/image-storage')) return route.fulfill({ json: {
        usedBytes: 1_250_000_000, limitBytes: 100_000_000_000,
      } });
      if (pathname.endsWith('/plans')) return route.fulfill({ json: [light, pro] });
      if (pathname.endsWith('/my-subscription')) return route.fulfill({ json: { subscription: {
        plan: pro, status: 'active', currentPeriodEnd: effectiveDate, canManageRenewal: true,
        scheduledChange: scheduled ? { planId: light.id, displayName: light.displayName, price: light.price, isYearly: false, effectiveDate } : null,
      } } });
      if (pathname.endsWith('/check-downgrade')) return route.fulfill({ json: {
        impacts: [], featureLosses: ['Newsletters'], emailLimitChange: { current: 1000, new: 100 },
        billing: { currentPlan: pro.displayName, targetPlan: light.displayName, newPrice: light.price, effectiveDate },
      } });
      if (pathname.endsWith('/upgrade-subscription') || pathname.endsWith('/cancel-plan-change')) {
        changes.push(req.postDataJSON());
        scheduled = pathname.endsWith('/upgrade-subscription');
        return route.fulfill({ json: { scheduled, effectiveDate } });
      }
      return route.fulfill({ json: {} });
    });
    await page.goto('http://localhost' + path);
    const changeLabel = path === '/company' ? 'Downgrade to Light' : 'Switch to Light';
    for (const file of outputFiles) {
      if (file.path.endsWith('.css')) await page.addStyleTag({ content: file.text });
      if (file.path.endsWith('.js')) await page.addScriptTag({ content: file.text });
    }
    if (path === '/company') {
      await page.getByText('1.25 GB / 100 GB').waitFor();
      const meter = page.getByRole('progressbar', { name: 'Image storage' });
      assert.equal(await meter.getAttribute('value'), '1250000000');
      assert.equal(await meter.getAttribute('max'), '100000000000');
    }
    await page.getByRole('button', { name: changeLabel }).click();
    const dialog = page.getByRole('alertdialog');
    assert.match(await dialog.innerText(), /August 14, 2030/);
    assert.match(await dialog.innerText(), /automatically unlocks/);
    assert.equal(changes.length, 0);
    await dialog.getByRole('button', { name: 'Schedule downgrade' }).click();
    await page.getByText('You keep Pro Plan until', { exact: false }).waitFor();
    assert.deepEqual(changes, [{ planId: 'light', billingCycle: 'monthly', expectedEnd: effectiveDate }]);
    assert.equal(await page.locator('.cp-current h2, .sb-current h2').innerText(), 'Pro Plan');
    assert.equal(await page.getByRole('button', { name: 'Scheduled', exact: true }).isDisabled(), true);
    page.once('dialog', prompt => prompt.accept());
    await page.getByRole('button', { name: 'Cancel plan change' }).click();
    await page.getByRole('button', { name: changeLabel }).waitFor();
    assert.equal(changes.length, 2);
    assert.deepEqual(errors, []);
    await page.close();
  }
});

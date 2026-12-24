import assert from 'node:assert/strict';
import test from 'node:test';
import { backgroundDesigns, formAppearance, parseAppearance } from '../shared/form-themes/appearance';
import { parseTheme } from '../shared/form-themes/public-theme';
import { getThemeGradientPresets } from '../client/src/utils/theme-gradient-presets';
import { defaultThemes } from '../client/src/hooks/use-form-wizard';

test('saved appearances only accept supported colors, gradients and settings', () => {
  for (const bad of [
    null, '', [], { button: 'url(https://example.org)' }, { button: '#fff;display:none' },
    { paper: ['#abcdef'] }, { font: 'constructor' }, { animationSpeed: 'infinite' },
    { buttonGradient: 'linear-gradient(135deg, #123456 0%, url(https://example.org) 100%)' },
    { unknown: '#333' }, { borderRadius: '-1' }, { containerShadow: '__proto__' },
    { backgroundDesign: 'constructor' }, { backgroundDesign: 'url(https://example.org)' },
  ]) assert.equal(parseAppearance(bad), undefined);
  for (const { id } of defaultThemes) {
    for (const list of Object.values(getThemeGradientPresets(id))) {
      for (const preset of list) {
        const colors = { buttonGradient: preset.gradient };
        assert.deepEqual(parseAppearance(colors), colors, preset.name);
      }
    }
  }
});

test('background designs round-trip as IDs and override only the page fill', () => {
  for (const [backgroundDesign, fill] of Object.entries(backgroundDesigns)) {
    const customColors = { backgroundDesign, paper: '#abc' };
    const theme = parseTheme(JSON.stringify({ id: 'fox-post', customColors: {
      ...customColors, background: '#123', backgroundGradient: 'linear-gradient(135deg, #ffffff, #123456)',
    } }));
    assert.deepEqual(theme.customColors, customColors);
    const { page, sheet } = formAppearance(theme.id, theme.customColors);
    assert.equal(page.background, fill);
    assert.equal(sheet.style.background, '#abc');
    assert.equal(formAppearance('blue-hour', theme.customColors).page.background, undefined);
  }
  assert.deepEqual(parseAppearance({ backgroundDesign: 'unknown', background: '#abc' }), { background: '#abc' });
});

test('older theme IDs resolve consistently and retain their saved overrides', () => {
  for (const id of ['earthy', 'terminal', 'newspaper', 'brutalist-pop', 'custom', 'blueprint', 'modern']) {
    assert.equal(parseTheme(id).id, id);
    assert.equal(parseTheme(JSON.stringify(id)).id, id);
    const customColors = { font: 'serif', button: '#123', text: '#112233' };
    const theme = parseTheme(JSON.stringify({ id, customColors }));
    assert.deepEqual(theme.customColors, customColors);
    assert.ok(defaultThemes.some(candidate => candidate.id === theme.id));
  }
});

test('changing one property leaves the rest of the theme alone', () => {
  const { sheet, page } = formAppearance('moon-jelly', { button: '#fff' });
  assert.equal(page.background, undefined);
  assert.equal(sheet.style.background, undefined);
  assert.equal(sheet.style.fontFamily, undefined);
  assert.equal(sheet['data-appearance'], 'button');
  assert.equal(formAppearance('blue-hour', { background: '#123456' }).page.background, undefined);
  assert.equal(formAppearance('newspaper', { background: '#123456' }).page.background, '#123456');
});

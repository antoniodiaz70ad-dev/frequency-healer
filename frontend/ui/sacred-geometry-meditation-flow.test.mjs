import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { startHarness } from './browser-harness.mjs';

let harness;
before(async () => { harness = await startHarness(); }, { timeout: 60000 });
after(async () => { await harness?.close(); });

test('Pulso de luz presents the four living geometry motifs across its three meditation phases', { timeout: 45000 }, async t => {
  const context = await harness.browser.newContext({ viewport: { width: 390, height: 844 } });
  t.after(() => context.close());
  const page = await context.newPage();
  await page.goto(harness.origin + '/pulso-de-luz');

  const art = page.getByRole('img');
  await art.waitFor();
  assert.match(await art.getAttribute('aria-label'), /Sri Yantra/);
  await page.getByRole('button', { name: 'Concentrar mi intención', exact: true }).click();
  assert.match(await art.getAttribute('aria-label'), /Flor de la Vida/);
  await page.getByRole('button', { name: 'Iluminar mi siguiente paso', exact: true }).click();
  assert.match(await art.getAttribute('aria-label'), /Toroide y Cubo de Metatrón/);
  assert.equal(await page.locator('svg circle').count() > 12, true);
});

test('sacred geometry honors reduced-motion preferences', { timeout: 45000 }, async t => {
  const context = await harness.browser.newContext({ reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });
  t.after(() => context.close());
  const page = await context.newPage();
  await page.goto(harness.origin + '/pulso-de-luz');
  const animation = await page.locator('svg circle').first().evaluate(el => getComputedStyle(el).animationName);
  assert.equal(animation, 'none');
});

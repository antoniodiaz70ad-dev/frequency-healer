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

test('Flower of Life uses a regular 19-center lattice and supports manual static mode', { timeout: 45000 }, async t => {
  const context = await harness.browser.newContext({ viewport: { width: 390, height: 844 } });
  t.after(() => context.close());
  const page = await context.newPage();
  await page.goto(harness.origin + '/pulso-de-luz');
  await page.getByRole('button', { name: 'Concentrar mi intención', exact: true }).click();
  const circles = page.locator('[data-flower-circle]');
  assert.equal(await circles.count(), 19);
  const centers = await circles.evaluateAll(nodes => nodes.map(n => ({
    x: Number(n.getAttribute('cx')) - 180,
    y: Number(n.getAttribute('cy')) - 180,
    r: Number(n.getAttribute('r')),
  })));
  const near = (a, b) => Math.abs(a - b) < 0.0001;
  assert.ok(centers.every(p => near(p.r, 48)));
  for (const [radius, count] of [[0, 1], [48, 6], [48 * Math.sqrt(3), 6], [96, 6]]) {
    assert.equal(centers.filter(p => near(Math.hypot(p.x, p.y), radius)).length, count);
  }
  await page.getByRole('button', { name: 'Geometría estática', exact: true }).click();
  assert.equal(await page.getByRole('button', { name: 'Geometría estática', exact: true }).getAttribute('aria-pressed'), 'true');
  assert.ok(await circles.evaluateAll(nodes => nodes.every(n => getComputedStyle(n).animationName === 'none' && parseFloat(getComputedStyle(n).strokeDashoffset) === 0)));
});

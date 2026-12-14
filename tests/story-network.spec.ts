import { choose, expect, loadDemo, test } from './support/browser';

test('explores the relationship canvas, scrubs reveals and follows a bond through both list views', async ({ page, pageFaults }, testInfo) => {
  await loadDemo(page);
  await page.getByRole('button', { name: 'Open project The North Shore' }).click();
  await page.getByRole('button', { name: /^Series Intelligence/ }).first().click();
  await expect(page).toHaveURL(/\/story\//);
  await page.goto(page.url().split('?')[0] + '?tab=relationship-web');
  const region = page.getByRole('region', { name: 'Relationship web' });
  const graph = region.getByRole('group', { name: 'Relationship web for Nora Vale' });
  const node = graph.getByRole('button', { name: 'Open dossier for Nora Vale' });
  await expect(node).toBeVisible();
  await node.focus();
  await page.keyboard.press('p');
  await expect(node).toHaveAttribute('data-pinned', 'true');
  // The focused character can be pinned while the scoped worker is still
  // indexing. Assert the four neighbours exist before moving to one.
  await expect(graph.locator('[data-story-node]')).toHaveCount(5);
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-story-node]:focus')).toHaveCount(1);
  await expect(node).not.toBeFocused();
  await region.getByRole('button', { name: 'Pin selected character' }).click();
  await expect(node).toHaveAttribute('data-pinned', 'false');

  await region.getByRole('button', { name: 'Zoom in' }).click();
  await expect(region.getByText('135%')).toBeVisible();
  await graph.scrollIntoViewIfNeeded();
  const box = (await graph.boundingBox())!;
  const start = (await node.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 40);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 38, box.y + 40, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await node.boundingBox())!.x).toBeLessThan(start.x - 20);
  await region.getByRole('button', { name: 'Relationship minimap' }).click({ position: { x: 22, y: 22 } });
  await expect.poll(async () => (await node.boundingBox())!.x).toBeGreaterThan(start.x);
  await region.getByRole('button', { name: 'Fit to view' }).click();
  await expect(region.getByText('100%')).toBeVisible();

  const reveal = region.getByRole('slider');
  await reveal.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByText('Checking story evidence…', { exact: true })).toHaveCount(0);
  await expect(graph).not.toContainText('Elias');
  await expect(page.getByRole('complementary', { name: 'Selected character' })).not.toContainText('Elias');
  await reveal.focus();
  await page.keyboard.press('ArrowRight');
  await expect(graph).toContainText('Elias');
  await choose(region, 'Relationship type', 'Partner');
  await expect(graph.locator('[data-story-node]')).toHaveCount(2);
  await region.getByRole('radio', { name: 'Groups', exact: true }).click();
  await expect(region.getByRole('heading', { name: 'Partner', exact: true })).toBeVisible();
  await region.getByRole('radio', { name: 'List', exact: true }).click();
  const list = region.getByRole('region', { name: 'Relationship list' });
  await list.getByRole('button', { name: 'Inspect' }).click();
  const history = page.getByRole('complementary', { name: 'Relationship history' });
  await expect(history).toContainText('Elias agrees to compare records');
  await expect(history).not.toContainText('Elias withdraws the notebook');
  await history.getByRole('button', { name: 'Close relationship history' }).click();
  await choose(region, 'Relationship type', 'All relationships');
  await region.getByRole('radio', { name: 'Focus', exact: true }).click();
  await region.screenshot({ path: testInfo.outputPath('relationship-map.png'), animations: 'disabled' });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(graph).toBeVisible();
  await expect.poll(async () => region.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);
  await region.screenshot({ path: testInfo.outputPath('relationship-phone.png'), animations: 'disabled' });
  expect(pageFaults).toEqual([]);
});

import { newBlock } from '../src/model';
import { exportFountain } from '../src/interchange/screenplay';
import { paginateDocument } from '../src/writing/layout';
import { createProject } from '../src/workspace/project';
import { caretIn, element, expect, openHome, test } from './support/browser';

test('offscreen manuscript segments keep page geometry, editing, undo and cross-boundary selection', async ({ page, pageFaults }) => {
  const doc = createProject('Last bus', 'film').documents[0];
  doc.blocks = [newBlock('scene', 'INT. BUS - NIGHT'),
    ...Array.from({ length: 210 }, (_, index) => newBlock('action', `The driver counts ${index + 1} passengers.`))];
  const pages = paginateDocument(doc).pages.length;
  await openHome(page);
  await page.getByRole('button', { name: 'Import script', exact: true }).click();
  await page.getByLabel('Choose script files').setInputFiles({
    name: 'Bus.fountain', mimeType: 'text/plain', buffer: Buffer.from(exportFountain(doc))
  });
  await page.getByRole('button', { name: 'Import draft', exact: true }).click();
  const blocks = page.locator('.swdr-pm .swdr-el');
  await expect(blocks).toHaveCount(doc.blocks.length);
  await expect(page.locator('.swdr-pm[data-measured] > .swdr-segment').first()).toBeVisible();
  const starts = page.locator('.swdr-page-start');
  await expect(starts).toHaveCount(pages - 1);
  // A US Letter page is 11 inches high at 96 CSS pixels/inch. Its gutter is 28 pixels.
  await expect.poll(() => starts.evaluateAll(nodes => {
    const tops = nodes.map(node => node.getBoundingClientRect().top);
    return Math.max(...tops.slice(1).map((top, i) => Math.abs(top - tops[i] - 1084)));
  })).toBeLessThan(1);
  await blocks.nth(32).click();
  await page.keyboard.press('Home');
  await page.keyboard.press('Backspace');
  await expect(blocks.nth(31)).toHaveText(doc.blocks[31].text + doc.blocks[32].text);
  expect(await caretIn(blocks.nth(31))).toEqual({ start: doc.blocks[31].text.length, end: doc.blocks[31].text.length });
  await page.keyboard.press('Control+z');
  await expect(blocks).toHaveCount(doc.blocks.length);
  await expect(blocks.nth(32)).toHaveText(doc.blocks[32].text);
  await blocks.nth(31).click();
  await page.keyboard.press('End');
  await page.keyboard.press('Shift+ArrowDown');
  expect(await page.evaluate(() => getSelection()?.toString())).toContain('The driver counts 32');
  await page.keyboard.press('Control+End');
  await page.keyboard.type(' Final stop.');
  await expect(element(page, 'action').last()).toHaveText(doc.blocks.at(-1)!.text + ' Final stop.');
  await expect(page.getByText('Saved on this device', { exact: true })).toBeVisible();
  await page.reload();
  await expect(element(page, 'action').last()).toHaveText(doc.blocks.at(-1)!.text + ' Final stop.');
  await expect(blocks).toHaveCount(doc.blocks.length);
  expect(pageFaults).toEqual([]);
});

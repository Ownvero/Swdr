import { choose, expect, loadDemo, test } from './support/browser';
import { onePixelPng } from './support/fixtures';

test('a writer can preview, cancel, save and redact local portraits and dream casting', async ({ page, pageFaults }, testInfo) => {
  await loadDemo(page);
  await page.getByRole('button', { name: 'Open project The North Shore' }).click();
  await page.getByRole('button', { name: /^Series Intelligence/ }).click();
  await choose(page, 'Season', 'All seasons');
  await choose(page, 'As of episode', 'Latest in scope');
  await choose(page, 'Canon or draft', 'Working draft');
  await page.getByRole('button', { name: /^Characters/ }).first().click();
  const gallery = page.getByRole('region', { name: 'Character library' });
  await expect(gallery.getByRole('article')).toHaveCount(7);
  await page.screenshot({ path: testInfo.outputPath('cast.png'), animations: 'disabled', fullPage: true });
  await choose(gallery, 'Sort characters', 'Name');
  await gallery.getByRole('radio', { name: 'List' }).click();
  await expect(gallery.getByRole('button', { name: 'Open dossier' })).toHaveCount(7);
  await gallery.getByRole('radio', { name: 'Grid' }).click();
  await gallery.getByRole('button', { name: 'Open Nora Vale dossier' }).click();
  await page.getByRole('button', { name: 'Edit character', exact: true }).first().click();
  const form = page.getByRole('dialog', { name: 'Edit Nora Vale' });
  async function attach() {
    await form.getByRole('button', { name: 'Portrait', exact: true }).click();
    await choose(form, 'Image rights', 'Own work');
    await form.locator('input[type="file"]').setInputFiles({ name: 'local image.png', mimeType: 'image/png', buffer: Buffer.from(onePixelPng, 'base64') });
    await form.getByLabel('Attribution').fill('Test photographer');
    await form.getByRole('slider', { name: 'Zoom' }).press('ArrowRight');
    await expect(form.getByRole('slider', { name: 'Zoom' })).toHaveAttribute('aria-valuenow', '1.05');
  }
  await attach();
  await form.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('[aria-label="Nora Vale"] img')).toHaveCount(0);
  await page.getByRole('button', { name: 'Edit character', exact: true }).first().click();
  await attach();
  await form.getByRole('button', { name: 'Casting', exact: true }).click();
  await form.getByLabel('Performer name').fill('Fictional Performer');
  await choose(form, 'Casting status', 'Dream');
  await form.getByRole('button', { name: 'Add performer' }).click();
  await form.getByRole('button', { name: 'Save character' }).click();
  await expect(page.getByText('Fictional Performer · Dream casting')).toBeVisible();
  await expect(page.locator('[aria-label="Nora Vale"] img').first()).toBeVisible();
  await page.locator('[aria-label="Character dossier"]').getByRole('button', { name: 'Biography' }).click();
  await expect(page.getByText(/Test photographer/)).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('profile.png'), animations: 'disabled', fullPage: true });
  await choose(page, 'As of episode', 'As of S1E03');
  await expect(page.getByText(/Test photographer|Fictional Performer/)).toHaveCount(0);
  await expect(page.locator('[aria-label="Nora Vale"] img')).toHaveCount(0);
  expect(pageFaults).toEqual([]);
});

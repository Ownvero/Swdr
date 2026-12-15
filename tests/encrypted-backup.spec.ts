import { readFile } from 'node:fs/promises';
import { element, expect, makeProject, openHome, routeBuiltApp, test } from './support/browser';

test('downloads an encrypted copy and requires the passphrase before preview and explicit restore on another device', async ({ page, pageFaults, browser, baseURL }) => {
  const phrase = 'Harbour lamps five boats.';
  const name = 'The unpublished ending';
  await openHome(page);
  await makeProject(page, name);
  await element(page, 'scene').first().click();
  await page.keyboard.insertText('INT. ARCHIVE - DAY');
  await page.keyboard.press('Enter');
  await page.keyboard.insertText('A final bell rings.');
  const writeURL = page.url();
  await page.getByText('Export', { exact: true }).click();
  await page.getByRole('button', { name: /^Encrypted backup/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Encrypted backup' });
  await dialog.getByLabel('Backup passphrase').fill(phrase);
  await dialog.getByLabel('Confirm passphrase').fill('different');
  const save = dialog.getByRole('button', { name: 'Download encrypted backup' });
  await save.click();
  await expect(dialog.getByRole('alert')).toContainText('do not match');
  await dialog.getByLabel('Confirm passphrase').fill(phrase);
  const started = page.waitForEvent('download');
  await save.click();
  const file = await started;
  expect(file.suggestedFilename()).toMatch(/^SWDR backup .*\.swdrx$/);
  const bytes = await readFile(await file.path());
  expect(bytes.subarray(0, 8).toString()).toBe('SWDRLOCK');
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(phrase);

  const fresh = await browser.newContext({ baseURL });
  try {
    await routeBuiltApp(fresh, baseURL);
    const restore = await fresh.newPage();
    await openHome(restore);
    await restore.getByRole('button', { name: 'Import script', exact: true }).click();
    await restore.getByLabel('Choose script files').setInputFiles({ name: file.suggestedFilename(), mimeType: 'application/octet-stream', buffer: bytes });
    const unlock = restore.getByRole('button', { name: 'Unlock backup' });
    await restore.getByLabel('Backup passphrase').fill('incorrect');
    await unlock.click();
    await expect(restore.getByRole('alert')).toContainText('Incorrect passphrase');
    await expect(restore.getByText(name)).toHaveCount(0);
    await expect(restore.getByRole('button', { name: 'Restore project' })).toHaveCount(0);
    await restore.getByLabel('Backup passphrase').fill(phrase);
    await unlock.click();
    await expect(restore.getByRole('heading', { name, exact: true })).toBeVisible();
    await restore.getByRole('button', { name: 'Restore project', exact: true }).click();
    await expect(restore).toHaveURL(/\/project\//);
    await restore.goto(writeURL);
    await expect(element(restore, 'action').first()).toHaveText('A final bell rings.');
    expect(await restore.evaluate(() => JSON.stringify(localStorage))).not.toContain(phrase);
  } finally {
    await fresh.close();
  }
  expect(pageFaults).toEqual([]);
});

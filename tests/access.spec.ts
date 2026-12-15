import { expect, makeProject, manuscript, openHome, openStudioUpgrade, test } from './support/browser';

test('Free keeps the same manuscript when exploring a Pro sample and reopening a premium URL', async ({ page, pageFaults }) => {
  await openHome(page);
  await page.getByRole('button', { name: 'SWDR Free', exact: true }).click();
  const plans = page.getByRole('dialog');
  await expect(plans.getByText('SWDR plans', { exact: true })).toBeVisible();
  await expect(plans.getByText('PDF, Fountain and project exports')).toBeVisible();
  await page.keyboard.press('Escape');
  await makeProject(page, 'The North Shore');
  await manuscript(page).click();
  await page.keyboard.type('EXT. BOAT - DAY');
  await expect(page.getByText('Saved on this device', { exact: true })).toBeVisible();
  const personal = page.url();
  const premium = personal.replace('/write/', '/production/');
  expect(premium).not.toEqual(personal);
  await page.goto(premium);
  await page.reload();
  await page.getByRole('button', { name: 'Explore a Pro sample' }).click();
  await expect(page.getByRole('heading', { name: 'Shooting stripboard' })).toBeVisible();
  expect(page.url().split('/production/')[0]).not.toEqual(premium.split('/production/')[0]);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Shooting stripboard' })).toBeVisible();
  await page.goto(premium);
  await page.getByRole('button', { name: 'Return to script' }).click();
  await expect(manuscript(page)).toContainText('EXT. BOAT - DAY');
  expect(pageFaults).toEqual([]);
});

test('Studio upgrades keep local access when signed out and after reload', async ({ page, pageFaults }) => {
  await openStudioUpgrade(page);
  await makeProject(page, 'Earlier access');
  await page.goto(page.url().replace('/write/', '/production/'));
  await page.reload();
  await expect(page.getByRole('region', { name: 'SWDR Pro', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Issue writing draft' })).toBeVisible();
  expect(pageFaults).toEqual([]);
});

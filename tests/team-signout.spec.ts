import type { Page } from '@playwright/test';
import { expect, test } from './support/browser';

// Keep request interception authoritative for this mock. A controlling worker bypasses
// Playwright routes in WebKit. The real service worker is exercised in offline.spec.ts.
test.use({ serviceWorkers: 'block' });

type CachedDraft = { head: { version: number }; draft?: { manuscript: string } };

async function teamCache(page: Page, value?: CachedDraft): Promise<CachedDraft | undefined> {
  return page.evaluate(input => new Promise((resolve, reject) => {
    const opening = indexedDB.open('swdr-workspace', 1);
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const db = opening.result;
      const tx = db.transaction('cache', input ? 'readwrite' : 'readonly');
      const cache = tx.objectStore('cache');
      const key = 'team/current';
      if (input) cache.put(input, key);
      const read = cache.get(key);
      tx.onerror = () => reject(tx.error);
      tx.oncomplete = () => { db.close(); resolve(read.result); };
    };
  }), value);
}

test('team sign-out preserves a pending shared cache and waits for server confirmation', async ({ page }) => {
  const account = { name: 'Sam Writer', email: 'sam@harbour.test', method: 'password', hasPassword: true };
  let logoutCalls = 0;
  let serviceUnavailable = true;
  await page.route('**/api/team', async route => {
    const { action } = route.request().postDataJSON() as { action: string };
    if (action === 'logout') {
      logoutCalls++;
      if (serviceUnavailable) return route.fulfill({ status: 503, json: { error: 'Service unavailable.' } });
      return route.fulfill({ json: { data: null } });
    }
    const data = action === 'session' ? account : action === 'list' ? [] : { signup: 'open', accessKeys: false, reset: 'none' };
    return route.fulfill({ json: { data } });
  });
  await page.goto('/#team');
  await expect(page.getByRole('heading', { name: 'Team projects' })).toBeVisible();

  const pending = { head: { version: 1 }, draft: { manuscript: 'Pending text from a second tab.' } };
  await teamCache(page, pending);
  const signOut = async () => {
    await page.getByRole('button', { name: account.name }).click();
    await page.getByRole('menuitem', { name: 'Sign out', exact: true }).click();
  };
  await signOut();
  await expect(page.getByText(/Sync or recover pending edits/)).toBeVisible();
  expect(logoutCalls).toBe(0);
  expect(await teamCache(page)).toEqual(pending);

  await teamCache(page, { head: { version: 2 } });
  await signOut();
  await expect(page.getByText(/SWDR could not confirm sign-out/)).toBeVisible();
  await expect(page.getByRole('button', { name: account.name })).toBeVisible();
  expect(await teamCache(page)).toBeUndefined();

  serviceUnavailable = false;
  await signOut();
  await expect(page.getByRole('heading', { name: 'SWDR team workspace' })).toBeVisible();
  expect(logoutCalls).toBe(2);
  expect(await teamCache(page)).toBeUndefined();
});

import { test } from '@playwright/test';
import { preview } from 'vite';
import { element, expect, loadDemo } from './support/browser';

test('reopens a saved screenplay from the production service worker offline', async ({ browser }) => {
  // Stop a real origin. Playwright routing and WebKit's offline switch can abort
  // the navigation before the worker gets the fetch event, unlike a network outage.
  const origin = await preview({
    configFile: false, build: { outDir: process.env.SWDR_BROWSER_DIST ?? 'dist' },
    preview: { host: '127.0.0.1', port: 0 }
  });
  const faults: string[] = [];
  const page = await browser.newPage({ baseURL: origin.resolvedUrls!.local[0], serviceWorkers: 'allow' });
  page.on('pageerror', error => faults.push(error.message));
  const saved = page.getByText('Saved on this device', { exact: true });
  const canReachOrigin = () => page.evaluate(() =>
    fetch('/uncached-probe?' + crypto.randomUUID(), { cache: 'no-store' }).then(() => true, () => false)
  );
  try {
    await loadDemo(page);
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await page.getByRole('button', { name: 'Resume screenplay' }).click();
    await expect(saved).toBeVisible();
    const resources = await page.evaluate(async () => {
      const name = (await caches.keys()).find(key => key.startsWith('swdr-app-'));
      return name ? (await (await caches.open(name)).keys()).map(request => new URL(request.url).pathname) : [];
    });
    expect(resources).toEqual(expect.arrayContaining(['/index.html', '/manifest.webmanifest', '/swdr-192.png', '/swdr-512.png']));
    expect(resources.filter(path => path.startsWith('/portraits/'))).toEqual([]);
    expect(await canReachOrigin()).toBe(true);
    await origin.close();
    expect(await canReachOrigin()).toBe(false);
    await page.reload();
    await expect(element(page, 'scene').first()).toHaveText('INT. FERRY OFFICE – NIGHT');

    // A second offline reopening must include text typed during the outage.
    const action = element(page, 'action').first();
    await action.click();
    await page.keyboard.press('End');
    await page.keyboard.type(' The bell rings.');
    await expect(action).toContainText('The bell rings.');
    await expect(saved).toBeVisible();
    await page.reload();
    await expect(action).toContainText('The bell rings.');
    expect(await canReachOrigin()).toBe(false);
    expect(faults).toEqual([]);
  } finally {
    if (origin.httpServer.listening) await origin.close();
    await page.close();
  }
});

/**
 * Run from the repository root with `node --import tsx scripts/verify-licence.ts`.
 * Build with a disposable signing key and exercise the real UI and team API against a
 * disposable local database. Directly seed an existing Pro purchase. No Stripe contact.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, expect } from '@playwright/test';
import { startTeamServer } from '../tests/support/team-server.js';
import { element, makeProject, productionLinks } from '../tests/support/browser.js';

assert(!process.env.SWDR_TEST_DATABASE_URL && !process.env.VERCEL_ENV, 'Use a disposable embedded database on loopback.');
const dist = await mkdtemp(join(tmpdir(), 'swdr-licence-'));
const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
process.env.VITE_SWDR_LICENCE_PUBLIC_KEY = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
process.env.NODE_ENV = 'production';
delete process.env.STRIPE_SECRET_KEY;
delete process.env.STRIPE_WEBHOOK_SECRET;
delete process.env.SWDR_TEAM_ACCOUNTS;

async function check() {
  execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', dist, '--logLevel', 'error'], { stdio: 'inherit' });
  process.env.SWDR_LICENCE_PRIVATE_KEY = privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64');
  // Chromium treats loopback as trustworthy. Avoid a self-signed worker certificate.
  const server = await startTeamServer({ dist, signup: 'open' });
  try {
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage({ baseURL: server.origin, viewport: { width: 1440, height: 900 } });
      const errors: string[] = [];
      page.on('pageerror', cause => errors.push(cause.message));
      const action = (name: string) => page.getByRole('button', { name, exact: true });
      const free = action('SWDR Free');
      const pro = action('SWDR Pro');
      const storageKey = 'swdr:pro-licence-v1';
      const reachable = () => page.evaluate(() => fetch('/uncached?' + crypto.randomUUID(), { cache: 'no-store' }).then(() => true, () => false));
      const signUp = async () => {
        const status = await page.evaluate(async () => (await fetch('/api/team', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'sign-up', name: 'Local writer', email: 'writer@licence.test', password: 'A quiet night on the cliffs.' })
        })).status);
        assert.equal(status, 200);
      };
      const grant = async (plan: string) => {
        const result = await server.database.query("UPDATE swdr_team_users SET plan = $1 WHERE email = 'writer@licence.test'", [plan]);
        assert.equal(result.rowCount, 1);
      };
      const restore = async () => {
        await free.click();
        await action('Restore purchase').click();
        await expect(page.getByText('Pro restored on this device.')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(pro).toBeVisible();
      };
      await page.goto('/');
      await expect(free).toBeVisible();
      await page.evaluate(() => navigator.serviceWorker.register('/sw.js').then(() => undefined));
      await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
      await makeProject(page, 'The crossing');
      const line = 'INT. FERRY OFFICE - DAWN';
      await element(page, 'scene').first().click();
      await page.keyboard.type(line);
      await expect(element(page, 'scene').first()).toHaveText(line);
      await expect(page.getByText('Saved on this device', { exact: true })).toBeVisible();
      const write = page.url();
      await action('Expand sidebar').click();
      await expect(action('Production · Pro')).toBeVisible();
      await action('Home').click();
      await signUp();
      await free.click();
      await action('Restore purchase').click();
      await expect(page.getByText(/No completed purchase/)).toBeVisible();
      await page.keyboard.press('Escape');
      console.log('PASS Free writing and unauthorised restoration denied');
      await grant('pro');
      await restore();
      await page.goto(write);
      await productionLinks(page);
      await page.getByRole('link', { name: 'Schedule', exact: true }).click();
      const schedule = page.getByRole('heading', { name: 'Shooting stripboard' });
      await expect(schedule).toBeVisible();
      await action('Issue writing draft').click();
      await action('Issue script').click();
      await expect(action('Export schedule')).toBeVisible();
      console.log('PASS signed licence restored and Production opened');
      assert.equal(await reachable(), true);
      server.setOffline(true);
      assert.equal(await reachable(), false);
      await page.reload();
      await expect(schedule).toBeVisible();
      await expect(action('Export schedule')).toBeVisible();
      await action('Home').click();
      await expect(pro).toBeVisible();
      console.log('PASS production remains available with the origin disconnected');
      await page.evaluate(key => {
        const token = localStorage.getItem(key)!;
        const [body, sig] = token.split('.');
        localStorage.setItem(key, body + '.' + (sig[0] === 'A' ? 'B' : 'A') + sig.slice(1));
      }, storageKey);
      await page.reload();
      await expect(free).toBeVisible();
      await page.goto(write);
      await expect(action('Production · Pro')).toBeVisible();
      await expect(element(page, 'scene').first()).toHaveText(line);
      console.log('PASS tampered proof denied offline and original screenplay available');
      server.setOffline(false);
      await action('Home').click();
      await restore();
      await grant('free');
      await page.reload();
      await page.waitForFunction(key => !localStorage.getItem(key), storageKey);
      await expect(free).toBeVisible();
      await page.goto(write);
      await expect(action('Production · Pro')).toBeVisible();
      await expect(element(page, 'scene').first()).toHaveText(line);
      await element(page, 'scene').first().click();
      await page.keyboard.press('End');
      await page.keyboard.type(' AGAIN');
      await expect(element(page, 'scene').first()).toHaveText(line + ' AGAIN');
      await expect(page.getByText('Saved on this device', { exact: true })).toBeVisible();
      await page.reload();
      await expect(element(page, 'scene').first()).toHaveText(line + ' AGAIN');
      assert.deepEqual(errors, []);
      console.log('PASS online downgrade removes proof and keeps the manuscript editable after reload');
    } finally {
      await browser.close();
    }
  } finally {
    await server.stop();
  }
}

try { await check(); }
finally { await rm(dist, { recursive: true, force: true }); }

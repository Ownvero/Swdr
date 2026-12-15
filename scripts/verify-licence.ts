/**
 * Run from the repository root with `node --import tsx scripts/verify-licence.ts`.
 * For an installed Linux window use `xvfb-run -a -s '-screen 0 1600x1100x24' node --import tsx scripts/verify-licence.ts --installed`.
 * Build with a disposable signing key and exercise the real UI and team API against a
 * disposable local database. Directly seed an existing Pro purchase. No Stripe contact.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, expect, type Page } from '@playwright/test';
import { startTeamServer, type TeamServer } from '../tests/support/team-server.js';
import { element, makeProject, productionLinks } from '../tests/support/browser.js';

assert(!process.env.SWDR_TEST_DATABASE_URL && !process.env.VERCEL_ENV, 'Use a disposable embedded database on loopback.');
const installed = process.argv.includes('--installed');
if (installed) {
  assert.equal(process.platform, 'linux');
  assert.match(process.env.XAUTHORITY ?? '', /\/xvfb-run\.[^/]+\/Xauthority$/, 'Use xvfb-run to isolate the desktop.');
}
const temp = await mkdtemp(join(tmpdir(), 'swdr-licence-'));
const dist = join(temp, 'dist');
const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
process.env.VITE_SWDR_LICENCE_PUBLIC_KEY = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
process.env.NODE_ENV = 'production';
delete process.env.STRIPE_SECRET_KEY;
delete process.env.STRIPE_WEBHOOK_SECRET;
delete process.env.SWDR_TEAM_ACCOUNTS;

async function verifyWindow(page: Page) {
  if (installed) {
    assert.equal(await page.evaluate(() => globalThis.matchMedia('(display-mode: standalone)').matches), true);
  }
}

async function runBrowser(server: TeamServer, exercise: (page: Page) => Promise<void>) {
  if (!installed) {
    const browser = await chromium.launch();
    try {
      await exercise(await browser.newPage({ baseURL: server.origin, viewport: { width: 1440, height: 900 } }));
    } finally {
      await browser.close();
    }
    return;
  }

  // Keep browser integration files in the disposable profile. Only the local server needs the key.
  const env = Object.fromEntries(Object.entries(process.env).filter(([name, value]) =>
    value !== undefined && !name.startsWith('SWDR_'))) as Record<string, string>;
  Object.assign(env, { HOME: temp, XDG_CONFIG_HOME: join(temp, 'config'), XDG_DATA_HOME: join(temp, 'data'),
    XDG_CACHE_HOME: join(temp, 'cache') });
  const context = await chromium.launchPersistentContext(join(temp, 'profile'), {
    headless: false, baseURL: server.origin, viewport: null, env,
    executablePath: process.env.SWDR_CHROMIUM ?? chromium.executablePath(),
    args: ['--ozone-platform=x11', '--window-size=1440,960']
  });
  try {
    const identity = { manifestId: server.origin + '/' };
    const tab = context.pages()[0];
    const client = await context.newCDPSession(tab);
    const browser = (await client.send('Browser.getVersion')).product;
    await tab.goto('/');
    await tab.waitForFunction(() => Boolean(globalThis.navigator.serviceWorker.controller));
    const manifest = await client.send('Page.getAppManifest');
    assert.equal(manifest.url, server.origin + '/manifest.webmanifest');
    assert.deepEqual(manifest.errors, []);
    assert.deepEqual((await client.send('Page.getInstallabilityErrors')).installabilityErrors, []);
    await client.send('PWA.install', identity);
    try {
      await client.send('PWA.getOsAppState', identity);
      await client.send('PWA.changeAppUserSettings', { ...identity, displayMode: 'standalone' });
      const [app, { targetId }] = await Promise.all([context.waitForEvent('page'), client.send('PWA.launch', identity)]);
      await app.getByRole('heading', { name: 'Projects', exact: true }).waitFor();
      const window = await context.newCDPSession(app);
      assert.equal(new URL(app.url()).origin, server.origin);
      assert.equal((await window.send('Browser.getWindowForTarget')).windowId,
        (await client.send('Browser.getWindowForTarget', { targetId })).windowId);
      await verifyWindow(app);
      await exercise(app);
      await verifyWindow(app);
      await app.close();
    } finally {
      await client.send('PWA.uninstall', identity);
    }
    await assert.rejects(client.send('PWA.getOsAppState', identity), /unknown web-app manifest id|not installed|no app|not found|does not exist/i);
    const evidence = {
      source: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
      browser, platform: 'Linux Xvfb', fixture: 'Temporary local build, ephemeral P-256 pair, seeded embedded PostgreSQL grant',
      checkout: 'not exercised', installed: true, standalone: true, freeRestoreDenied: true,
      signedProRestored: true, productionDraftIssued: true, originUnreachable: true,
      offlineProductionReload: true, tamperedProofDenied: true, downgraded: true,
      editedAfterDowngrade: true, draftReloaded: true, uninstalled: true
    };
    await mkdir('.swdr', { recursive: true });
    await writeFile('.swdr/installed-pro.json', JSON.stringify(evidence, null, 2) + '\n');
    console.log('PASS standalone installed Pro and uninstall', browser);
  } finally {
    await context.close();
  }
}

async function check() {
  execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', dist, '--logLevel', 'error'], { stdio: 'inherit' });
  process.env.SWDR_LICENCE_PRIVATE_KEY = privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64');
  // Chromium treats loopback as trustworthy. Avoid a self-signed worker certificate.
  const server = await startTeamServer({ dist, signup: 'open' });
  try {
    await runBrowser(server, async page => {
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
      await verifyWindow(page);
      console.log('PASS signed licence restored and Production opened');
      assert.equal(await reachable(), true);
      server.setOffline(true);
      assert.equal(await reachable(), false);
      await page.reload();
      await expect(schedule).toBeVisible();
      await expect(action('Export schedule')).toBeVisible();
      await verifyWindow(page);
      assert.equal(await reachable(), false);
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
    });
  } finally {
    await server.stop();
  }
}

try { await check(); }
finally { await rm(temp, { recursive: true, force: true }); }

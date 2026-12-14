// Linux only. Use an isolated X display for native browser zoom keys.
// npm run build && npm run package:release
// xvfb-run -a -s '-screen 0 1600x1100x24' node scripts/verify-installed.mjs [portable ZIP] [evidence directory]
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync } from 'fflate';
import { chromium, expect } from '@playwright/test';

assert.equal(process.platform, 'linux');
assert.match(process.env.XAUTHORITY ?? '', /\/xvfb-run\.[^/]+\/Xauthority$/, 'Use xvfb-run to isolate the keyboard and display.');
const root = fileURLToPath(new URL('../', import.meta.url));
const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const zipPath = process.argv[2] ?? join(root, '.swdr', 'releases', 'swdr-' + version + '-local-rc-portable-pwa.zip');
const output = resolve(process.argv[3] ?? join(root, '.swdr', 'installed'));
const zip = await readFile(zipPath);
const files = unzipSync(zip);
const release = JSON.parse(Buffer.from(files['release.json']).toString());
assert.equal(release.port, 17444);
assert.equal(release.version, version);
assert.deepEqual(Buffer.from(files['launch.mjs']), await readFile(join(root, 'scripts', 'portable-launch.mjs')));
const origin = 'http://127.0.0.1:17444/';
const evidence = {
  version, origin, sha256: createHash('sha256').update(zip).digest('hex'),
  platform: 'Linux x64, Xvfb, fresh profile, CDP installation, X11 browser zoom and Playwright editor input'
};
const temp = await mkdtemp(join(tmpdir(), 'swdr-install-'));
const env = {
  ...process.env, HOME: temp, XDG_CONFIG_HOME: join(temp, 'config'),
  XDG_DATA_HOME: join(temp, 'data'), XDG_CACHE_HOME: join(temp, 'cache')
};
let server;
let context;
let client;
let registered = false;
const identity = { manifestId: origin };

async function stopLauncher() {
  if (server && server.exitCode === null && server.signalCode === null) {
    const closed = once(server, 'close');
    server.kill('SIGTERM');
    await closed;
  }
}

async function inspectZoom(page, session) {
  const size = () => page.evaluate(() => ({
    ratio: globalThis.devicePixelRatio, width: globalThis.innerWidth, height: globalThis.innerHeight,
    overflow: globalThis.document.documentElement.scrollWidth - globalThis.document.documentElement.clientWidth
  }));
  const baseline = await size();
  const zoom = async (key, factor) => {
    await page.bringToFront();
    assert.match(execFileSync('xdotool', ['getwindowfocus', 'getwindowname'], { encoding: 'utf8' }), /SWDR/);
    execFileSync('xdotool', ['key', '--clearmodifiers', ...Array(5).fill(key)]);
    await page.waitForFunction(ratio => Math.abs(globalThis.devicePixelRatio - ratio) < 0.01, baseline.ratio * factor);
    await expect.poll(async () => (await size()).overflow).toBeLessThanOrEqual(1);
    return size();
  };
  const doubled = await zoom('ctrl+plus', 2);
  assert.ok(Math.abs(doubled.width * 2 - baseline.width) <= 2);
  // Capture the native viewport. A CSS-sized clip would crop the zoomed browser.
  const { data } = await session.send('Page.captureScreenshot', { format: 'png', fromSurface: false });
  await writeFile(join(output, 'installed-zoom-200.png'), Buffer.from(data, 'base64'));
  const restored = await zoom('ctrl+minus', 1);
  assert.equal(restored.width, baseline.width);
  return { baseline, doubled, restored };
}

async function writeOffline(page) {
  const probe = () => page.evaluate(() => globalThis.fetch('/uncached?' + globalThis.crypto.randomUUID(),
    { cache: 'no-store' }).then(() => true, () => false));
  await page.getByRole('button', { name: 'New project', exact: true }).click();
  await page.getByPlaceholder('Project title').fill('Signal at Dawn');
  await page.getByRole('button', { name: 'Create project', exact: true }).click();
  const first = page.locator('.swdr-pm [data-block-id]').first();
  const saved = page.getByText('Saved on this device', { exact: true });
  await expect(first).toBeVisible();
  await expect(saved).toBeVisible();
  assert.equal(await probe(), true);
  await stopLauncher();
  assert.equal(await probe(), false);
  await page.reload();
  await first.click();
  await page.keyboard.press('Control+2');
  await page.keyboard.type('Mara and Jun');
  await page.keyboard.press('Shift+ArrowLeft');
  await page.keyboard.press('Shift+ArrowLeft');
  evidence.keys = [];
  for (const [digit, kind] of ['general', 'scene', 'action', 'character', 'parenthetical', 'dialogue', 'transition', 'shot', 'castList', 'act'].entries()) {
    await page.keyboard.press('Control+' + digit);
    await expect(first).toHaveAttribute('data-element', kind);
    await expect(first).toHaveText('Mara and Jun');
    // Selection.toString() can include visual uppercase transforms on scene and cue elements.
    const selection = await first.evaluate(node => {
      const range = globalThis.getSelection().getRangeAt(0);
      return node.contains(range.commonAncestorContainer) ? range.cloneContents().textContent : null;
    });
    assert.equal(selection, 'un');
    evidence.keys.push({ digit, kind, selection });
  }
  await page.keyboard.press('Control+z');
  await expect(first).toHaveAttribute('data-element', 'castList');
  await page.keyboard.press('Control+Shift+z');
  await expect(first).toHaveAttribute('data-element', 'act');
  evidence.undoRedo = true;
  await page.keyboard.press('Control+s');
  await expect(saved).toBeVisible();
  await page.reload();
  await expect(first).toHaveAttribute('data-element', 'act');
  await expect(first).toHaveText('Mara and Jun');
  assert.equal(await probe(), false);
  evidence.offlineReload = true;
  await page.screenshot({ path: join(output, 'installed.png') });
}

try {
  await mkdir(output, { recursive: true });
  for (const [path, bytes] of Object.entries(files)) {
    assert.ok(path.split('/').every(part => /^[a-zA-Z0-9_@-][a-zA-Z0-9._@+-]*$/.test(part)));
    await mkdir(dirname(join(temp, path)), { recursive: true });
    await writeFile(join(temp, path), bytes);
  }
  server = spawn(process.execPath, [join(temp, 'launch.mjs')], { env, stdio: ['ignore', 'pipe', 'inherit'] });
  const ready = await Promise.race([once(server.stdout, 'data'), once(server, 'close')]);
  assert.match(String(ready[0]), /Open http:\/\/127\.0\.0\.1:17444\//);
  context = await chromium.launchPersistentContext(join(temp, 'profile'), {
    headless: false, viewport: null, env, executablePath: process.env.SWDR_CHROMIUM ?? chromium.executablePath(),
    args: ['--ozone-platform=x11', '--window-size=1440,960']
  });
  const errors = [];
  context.on('weberror', event => errors.push(event.error().message));
  const tab = context.pages()[0];
  client = await context.newCDPSession(tab);
  evidence.browser = (await client.send('Browser.getVersion')).product;
  await tab.goto(origin);
  await tab.waitForFunction(() => Boolean(globalThis.navigator.serviceWorker.controller));
  const { url, errors: manifestErrors } = await client.send('Page.getAppManifest');
  assert.equal(url, origin + 'manifest.webmanifest');
  assert.deepEqual(manifestErrors, []);
  evidence.manifest = { url, errors: manifestErrors };
  evidence.installability = await client.send('Page.getInstallabilityErrors');
  assert.deepEqual(evidence.installability.installabilityErrors, []);
  await client.send('PWA.install', identity);
  registered = true;
  evidence.osState = await client.send('PWA.getOsAppState', identity);
  evidence.installed = true;
  await client.send('PWA.changeAppUserSettings', { ...identity, displayMode: 'standalone' });
  const [app, { targetId }] = await Promise.all([context.waitForEvent('page'), client.send('PWA.launch', identity)]);
  await app.getByRole('heading', { name: 'Projects', exact: true }).waitFor();
  // PWA.launch may identify the browser tab, while Playwright yields its page target.
  const launched = (await client.send('Target.getTargetInfo', { targetId })).targetInfo;
  const appClient = await context.newCDPSession(app);
  assert.equal(launched.url, app.url());
  assert.equal(new URL(app.url()).origin + '/', origin);
  assert.equal((await appClient.send('Browser.getWindowForTarget')).windowId,
    (await client.send('Browser.getWindowForTarget', { targetId })).windowId);
  evidence.targetType = launched.type;
  await app.waitForFunction(() => Boolean(globalThis.navigator.serviceWorker.controller));
  evidence.standalone = await app.evaluate(() => globalThis.matchMedia('(display-mode: standalone)').matches);
  assert.equal(evidence.standalone, true);
  evidence.zoom = await inspectZoom(app, appClient);
  await writeOffline(app);
  await app.close();
  await client.send('PWA.uninstall', identity);
  registered = false;
  await assert.rejects(client.send('PWA.getOsAppState', identity), /unknown web-app manifest id|not installed|no app|not found|does not exist/i);
  evidence.uninstalled = true;
  assert.deepEqual(errors, []);
  await writeFile(join(output, 'installed.json'), JSON.stringify(evidence, null, 2) + '\n');
  console.log(JSON.stringify(evidence));
} finally {
  if (registered) await client.send('PWA.uninstall', identity).catch(() => {});
  await context?.close();
  await stopLauncher();
  await rm(temp, { recursive: true, force: true });
}

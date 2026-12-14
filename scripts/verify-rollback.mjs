// node scripts/verify-rollback.mjs <Studio rc.2 dist> <candidate dist> <output directory>
// Two independent browser profiles keep the same ephemeral loopback origin throughout.
// Only real built shells are served. No database, cache, entitlement or project is seeded.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { chromium, expect as browserExpect } from '@playwright/test';
import { unzipSync } from 'fflate';

const [previousPath, candidatePath, output] = process.argv.slice(2);
assert.ok(previousPath && candidatePath && output, 'Expected the old dist, new dist and evidence paths');
const expect = browserExpect.configure({ timeout: 30_000 });
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

async function shell(path) {
  const worker = await readFile(join(path, 'sw.js'), 'utf8');
  const cache = worker.match(/const CURRENT = '(swdr-app-[a-f0-9]+)'/)[1];
  const files = new Map([['/sw.js', Buffer.from(worker)]]);
  const inventory = JSON.parse(worker.match(/const FILES = new Set\((\[.*?\])\.map/)[1]);
  for (const name of inventory) {
    assert.match(name, /^(?:assets\/)?[\w@+-][\w.@+-]*$/);
    files.set('/' + name, await readFile(join(path, name)));
  }
  const index = files.get('/index.html').toString();
  const entry = index.match(/<script type="module"[^>]+src="([^"]+)"/)[1];
  assert.ok(files.has(entry));
  return { files, build: { cache, entry, indexSHA256: sha(index), scriptSHA256: sha(files.get(entry)), workerSHA256: sha(worker) } };
}

const old = await shell(previousPath);
const current = await shell(candidatePath);
assert.notEqual(old.build.cache, current.build.cache);
assert.notEqual(old.build.entry, current.build.entry);
const media = [...old.files.keys()].find(path => /^\/assets\/MediaLibrary-[^/]+\.js$/.test(path));
assert.ok(media && !current.files.has(media), 'Expected a distinct lazy Studio media asset');
const mime = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff'
};
let active = old;
let port = 0;
const server = createServer((request, response) => {
  const path = request.url.split('?')[0];
  const file = path === '/' ? '/index.html' : path;
  const bytes = request.method === 'GET' && active.files.get(file);
  if (!bytes) return response.writeHead(404, { 'Cache-Control': 'no-store' }).end();
  // Eliminate the HTTP cache as an explanation for old assets loading during an outage.
  response.writeHead(200, { 'Content-Type': mime[extname(file)], 'Cache-Control': 'no-store' }).end(bytes);
});
async function start() {
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  port = server.address().port;
}
async function stop() {
  if (!server.listening) return;
  const stopped = once(server, 'close');
  server.close();
  server.closeAllConnections();
  await stopped;
}
const probe = page => page.evaluate(() => globalThis.fetch('/uncached-' + globalThis.crypto.randomUUID(),
  { cache: 'no-store' }).then(() => true, () => false));
const caches = page => page.evaluate(async () => (await globalThis.caches.keys()).filter(key => key.startsWith('swdr-app-')).sort());
const title = 'The Harbour Bell';
const line = 'The bell sounds twice.';
const edit = ' A window opens.';
const freeEdit = ' The light goes out.';
const passphrase = randomUUID();
const errors = [];
const browser = await chromium.launch();
const record = {
  engine: 'Chromium', browser: browser.version(), date: new Date().toISOString(),
  studio: old.build, candidate: current.build, checks: []
};
const button = (page, name) => page.getByRole('button', { name, exact: true });
const action = page => page.locator('.swdr-pm .swdr-el[data-element="action"]').first();
const saved = page => page.getByText('Saved on this device', { exact: true });
let writeURL;
let photo;
let original;
let origin;

async function assertShell(page, build) {
  await expect(page.locator('script[type="module"]')).toHaveAttribute('src', build.entry);
  await page.waitForFunction(() => globalThis.navigator.serviceWorker.controller?.state === 'activated');
  assert.ok((await caches(page)).includes(build.cache));
}

async function fresh() {
  const context = await browser.newContext({ serviceWorkers: 'allow' });
  context.setDefaultTimeout(45_000);
  context.on('weberror', error => errors.push(error.error().message));
  const page = await context.newPage();
  await page.goto(origin);
  await assertShell(page, active.build);
  return page;
}

async function deploy(build, ...pages) {
  // Capture both controllers *before* switching the server. An automatic registration
  // from either tab can otherwise pick up the new release ahead of the explicit check.
  const controllers = await Promise.all(pages.map(page =>
    page.evaluateHandle(() => globalThis.navigator.serviceWorker.controller)));
  active = build;
  const expected = active === old ? [old.build.cache] : [old.build.cache, current.build.cache].sort();
  for (const [i, page] of pages.entries()) {
    await page.evaluate(async () => (await globalThis.navigator.serviceWorker.ready).update().then(() => true));
    await page.waitForFunction(previous => {
      const next = globalThis.navigator.serviceWorker.controller;
      return next !== previous && next?.state === 'activated';
    }, controllers[i], { polling: 100 });
    await controllers[i].dispose();
    assert.deepEqual(await caches(page), expected);
  }
}

async function assertPortrait(page) {
  await page.goto(writeURL.replace('/write/', '/story/') + '?tab=characters');
  const portrait = page.locator('[aria-label="Ari Jones"] img').first();
  await expect(portrait).toBeVisible();
  await portrait.evaluate(img => img.decode());
  const bytes = Buffer.from((await portrait.getAttribute('src')).split(',')[1], 'base64');
  assert.ok(bytes.length > 0);
  photo ??= sha(bytes);
  assert.equal(sha(bytes), photo);
  await page.goto(writeURL);
}

async function create(page) {
  await button(page, 'New project').click();
  await page.getByPlaceholder('Project title').fill(title);
  await button(page, 'Create project').click();
  await page.locator('.swdr-pm .swdr-el[data-element="scene"]').first().click();
  await page.keyboard.insertText('INT. LIGHTHOUSE - NIGHT');
  await page.keyboard.press('Enter');
  await page.keyboard.insertText(line);
  await page.keyboard.press('Control+s');
  await expect(action(page)).toHaveText(line);
  await expect(saved(page)).toBeVisible();
  writeURL = page.url().split('?')[0];
  await page.goto(writeURL.replace('/write/', '/story/') + '?tab=characters');
  await button(page, 'Add character').click();
  const form = page.getByRole('dialog', { name: 'Add character' });
  await form.getByRole('textbox', { name: /^Name( Required)?$/ }).fill('Ari Jones');
  await button(form, 'Portrait').click();
  await form.getByRole('combobox', { name: 'Image rights' }).click();
  await page.getByRole('option', { name: 'Own work', exact: true }).click();
  // Use a known bundled test image. Compare the stored, resized bytes at every stage.
  await form.locator('input[type="file"]').setInputFiles({
    name: 'test-portrait.png', mimeType: 'image/png', buffer: old.files.get('/swdr-192.png')
  });
  await form.getByLabel('Attribution').fill('SWDR test image');
  const zoom = form.getByRole('slider', { name: 'Zoom' });
  await zoom.press('ArrowRight');
  await expect(zoom).toHaveAttribute('aria-valuenow', '1.05');
  await button(form, 'Save character').click();
  await expect(form).toHaveCount(0);
  await assertPortrait(page);
}

async function append(page, extra) {
  await action(page).click();
  await page.keyboard.press('End');
  await page.keyboard.insertText(extra);
  await page.keyboard.press('Control+s');
  await expect(action(page)).toHaveText(line + extra);
  await expect(saved(page)).toBeVisible();
  await page.reload();
  await expect(action(page)).toHaveText(line + extra);
}

async function backup(page) {
  await page.getByText('Export', { exact: true }).click();
  await page.getByRole('button', { name: /^Encrypted backup/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Encrypted backup' });
  await dialog.getByLabel('Backup passphrase').fill(passphrase);
  await dialog.getByLabel('Confirm passphrase').fill(passphrase);
  const pending = page.waitForEvent('download');
  await button(dialog, 'Download encrypted backup').click();
  const file = await pending;
  const buffer = await readFile(await file.path());
  assert.equal(buffer.subarray(0, 8).toString(), 'SWDRLOCK');
  return { name: file.suggestedFilename(), mimeType: 'application/octet-stream', buffer };
}

async function restore(page, file) {
  await button(page, 'Import script').click();
  await page.getByLabel('Choose script files').setInputFiles(file);
  await page.getByLabel('Backup passphrase').fill(passphrase);
  await button(page, 'Unlock backup').click();
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  await button(page, 'Restore project').click();
  await expect(page).toHaveURL(/\/project\//);
  await page.goto(writeURL);
}

// The reminder timestamp is separate from IndexedDB. It must survive a shell switch too.
const reminders = new Map();
async function rememberBackup(page) {
  const reminder = await page.evaluate(id => globalThis.localStorage.getItem('swdr-backup:' + id), original[0]);
  assert.ok(Number.isFinite(Date.parse(reminder)));
  reminders.set(page, reminder);
}

async function check(page, label, text, edition) {
  console.log(label);
  await assertShell(page, active.build);
  const previousReminder = reminders.get(page);
  if (previousReminder) {
    await rememberBackup(page);
    assert.equal(reminders.get(page), previousReminder);
  }
  if (edition) {
    await page.goto(origin + '#home');
    await expect(button(page, edition)).toBeVisible();
    await page.goto(writeURL.replace('/write/', '/production/') + '?tab=schedule');
    if (edition === 'SWDR Free') await expect(page.getByRole('region', { name: 'SWDR Pro', exact: true })).toBeVisible();
    else await expect(page.getByRole('heading', { name: 'Release a script for production' })).toBeVisible();
  }
  await assertPortrait(page);
  await expect(action(page)).toHaveText(text);
  await page.getByText('Export', { exact: true }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: /^Project archive/ }).click();
  const zip = await readFile(await (await pending).path());
  const files = unzipSync(zip);
  const { project } = JSON.parse(Buffer.from(files['manifest.json']).toString());
  assert.equal(project.title, title);
  const doc = project.documents[0];
  const role = project.modules.story.draft.characters.find(person => person.name === 'Ari Jones');
  const portrait = role.casting.portraits[0];
  assert.equal(portrait.credit, 'SWDR test image');
  assert.equal(portrait.crop.zoom, 1.05);
  assert.equal(sha(files['assets/' + portrait.assetId]), photo);
  assert.equal(doc.blocks[0].text, 'INT. LIGHTHOUSE - NIGHT');
  assert.equal(doc.blocks[1].text, text);
  const ids = [project.id, doc.id, doc.blocks[0].id, doc.blocks[1].id, role.id, portrait.assetId];
  original ??= ids;
  assert.deepEqual(ids, original);
  await rememberBackup(page);
  const result = { label, edition, retainedBackupReminder: Boolean(previousReminder), cache: await caches(page), archiveSHA256: sha(zip), portraitSHA256: photo,
    textSHA256: sha(text), idsSHA256: sha(JSON.stringify(ids)), serverReachable: await probe(page) };
  assert.equal(result.serverReachable, server.listening);
  record.checks.push(result);
}

try {
  await mkdir(output, { recursive: true });
  await start();
  origin = 'http://127.0.0.1:' + port + '/';
  record.origin = origin;
  const studio = await fresh();
  await create(studio);
  await check(studio, 'Studio before upgrade', line);
  const oldBackup = await backup(studio);
  await rememberBackup(studio);
  record.oldBackupSHA256 = sha(oldBackup.buffer);
  assert.equal(await studio.evaluate(path => globalThis.performance.getEntriesByName(globalThis.location.origin + path).length, media), 0);

  await deploy(current, studio);
  await stop();
  assert.equal(await probe(studio), false);
  const [reply] = await Promise.all([
    studio.waitForResponse(new URL(media, origin).href),
    studio.goto(writeURL.replace('/write/', '/media/'))
  ]);
  await expect(studio.getByRole('heading', { name: 'Files & media' })).toBeVisible();
  assert.ok(reply.fromServiceWorker());
  assert.equal(sha(await reply.body()), sha(old.files.get(media)));
  await expect(studio.locator('script[type="module"]')).toHaveAttribute('src', old.build.entry);
  record.oldTab = { path: media, sha256: sha(old.files.get(media)), fromServiceWorker: true, serverReachable: false };
  await studio.reload();
  await check(studio, 'Upgrade offline', line, 'Studio access');
  await append(studio, edit);
  await check(studio, 'Reopen offline edit', line + edit, 'Studio access');
  const newBackup = await backup(studio);
  await rememberBackup(studio);
  record.newBackupSHA256 = sha(newBackup.buffer);

  await start();
  const free = await fresh();
  await expect(button(free, 'SWDR Free')).toBeVisible();
  await restore(free, oldBackup);
  await check(free, 'Restore Studio backup in new Free', line, 'SWDR Free');
  await append(free, freeEdit);
  await deploy(old, studio, free);
  await studio.reload();
  await free.reload();
  await check(studio, 'Studio after rollback', line + edit);
  await check(free, 'Free project after rollback', line + freeEdit);
  const restored = await fresh();
  await restore(restored, newBackup);
  await check(restored, 'Restore candidate backup in Studio', line + edit);
  await restored.context().close();

  await deploy(current, studio, free);
  await studio.reload();
  await free.reload();
  await check(studio, 'Re-upgraded Studio', line + edit, 'Studio access');
  await check(free, 'Re-upgraded Free', line + freeEdit, 'SWDR Free');
  await stop();
  await free.reload();
  await check(free, 'Offline after Free re-upgrade', line + freeEdit, 'SWDR Free');
  assert.deepEqual(errors, []);
  await writeFile(join(output, 'rollback.json'), JSON.stringify(record, null, 2) + '\n');
  console.log('Verified both profiles and both encrypted backups.');
} finally {
  await browser.close();
  await stop();
}

// Run with node --import tsx scripts/visual-review.mjs against two built local previews.
// Set SWDR_BASELINE_URL and SWDR_BROWSER_URL to override local ports 4193 and 4173.
// SWDR_REVIEW_DIR chooses the output folder. The ZIP and its checksum are written one level up.
// To refresh only the right side, set SWDR_CANDIDATE_REV to the served commit and add --candidate-only.
// Use --gallery-only to regenerate the index and ZIP from previously verified capture metadata.
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import { zipSync } from 'fflate';
import { choose, openHome, productionLinks } from '../tests/support/browser.ts';

const output = resolve(process.env.SWDR_REVIEW_DIR || '/workspace/release/visual-review');
const galleryOnly = process.argv.includes('--gallery-only');
const candidateOnly = galleryOnly || process.argv.includes('--candidate-only');
const commit = ref => execFileSync('git', ['rev-parse', '--verify', ref + '^{commit}'], { encoding: 'utf8' }).trim();
const baseline = commit('f999de0');
const candidate = commit(process.env.SWDR_CANDIDATE_REV || '6f6159d');
const digest = data => createHash('sha256').update(data).digest('hex');
const themes = ['light', 'dark'];
const desktop = { width: 1440, height: 900 };
const phone = { width: 390, height: 844 };

async function tour(page, revision, mode) {
  const images = [];
  const problems = [];
  page.on('pageerror', error => problems.push(error.message));
  page.on('console', event => {
    if (event.type() === 'error' && !/Failed to load resource|api\/team/.test(event.text())) problems.push(event.text());
  });
  page.setDefaultTimeout(8000);
  const role = (type, name, scope = page) => scope.getByRole(type, { name, exact: typeof name === 'string' });
  const button = (name, scope) => role('button', name, scope);
  const region = name => role('region', name);
  const dialog = name => role('dialog', name);
  const heading = name => role('heading', name).first();
  const press = (name, scope) => button(name, scope).click();
  const nav = name => role('link', name, role('navigation', 'Project sections')).click();
  const seriesTab = name => press(name, page.locator('[aria-label="Series workspaces"]'));
  const escape = () => page.keyboard.press('Escape');
  const project = async name => {
    await openHome(page);
    await press('Open project ' + name);
    await page.waitForURL(/\/project\//);
  };
  const shot = async (name, marker, scroll = false) => {
    const id = String(images.length + 1).padStart(2, '0');
    console.log(revision.slice(0, 7), mode, id, name);
    await marker.waitFor({ state: 'visible' });
    if (scroll) await marker.evaluate(el => el.scrollIntoView({ block: 'center' }));
    await page.mouse.move(0, 0);
    await page.waitForTimeout(180);
    const overflow = await page.evaluate(async () => {
      await globalThis.document.fonts.ready;
      await Promise.all([...globalThis.document.images].filter(i => i.complete).map(i => i.decode().catch(() => {})));
      return globalThis.document.documentElement.scrollWidth - globalThis.document.documentElement.clientWidth;
    });
    assert.ok(overflow <= 2, name + ' overflow ' + overflow);
    assert.deepEqual(problems, []);
    const png = await page.screenshot({ animations: 'disabled', caret: 'hide' });
    const sha256 = digest(png);
    assert.ok(!images.some(i => i.sha256 === sha256), 'Repeated capture ' + name);
    const file = 'screens/' + revision.slice(0, 12) + '/' + mode + '/' + id + '-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.png';
    await writeFile(join(output, file), png);
    images.push({ id, name, file, ...page.viewportSize(), sha256, bytes: png.length });
  };

  await openHome(page);
  await button(mode === 'light' ? 'Use dark appearance' : 'Use light appearance').waitFor();
  await shot('Welcome', button('Load demo projects'));
  await press('Import script');
  await shot('Import script', heading('Import script'));
  await openHome(page);
  await press('Load demo projects');
  await shot('Project library', button('Resume screenplay'));
  await press('Open project The North Shore');
  await shot('Project pulse', region('Project pulse'));
  await press('Pitch one-sheet');
  await shot('Pitch one-sheet', dialog('Pitch one-sheet'));
  await escape();
  await nav('Files');
  await shot('Files and media', heading('Files & media'));
  await button('Search').first().click();
  await page.keyboard.type('ferry horn');
  await shot('Script search', role('option', /ferry horn sounds/i).first());
  await escape();

  await nav('Write');
  await shot('Manuscript', region('Manuscript editor'));
  await press(/Script tools/);
  await shot('Script report', region('Script report'));
  await role('tab', /Checks/, dialog('Script tools')).click();
  await shot('Formatting checks', page.getByText('Formatting looks clean'));
  await escape();
  await press('Series Intelligence');
  await shot('Series drawer', role('complementary', 'Series Intelligence').getByText('Elias Crowe', { exact: true }).first());
  await press('Series Intelligence');
  await press('Keyboard shortcuts');
  await shot('Keyboard shortcuts', dialog('Keyboard shortcuts'));
  await escape();
  await nav('Outline');
  await shot('Episode outline', region('Episode outline'));
  await press('Scenes', region('Episode outline'));
  await shot('Scene cards', region('Scene cards'));

  await nav('Series Intelligence');
  await role('radio', 'Writer').click();
  await choose(page, 'Season', 'All seasons');
  await shot('Story overview', region('Story overview').getByText(/A ferry producer/).first());
  await seriesTab(/^Characters/);
  const library = region('Character library');
  const nora = button('Open Nora Vale dossier', library);
  await shot('Character gallery', nora);
  await role('radio', 'List', library).click();
  await shot('Character list', button('Open dossier', library).first());
  await role('radio', 'Grid', library).click();
  await nora.click();
  await shot('Character dossier', heading('Key interactions'));
  await press('Dialogue', page.locator('[aria-label="Character dossier"]'));
  await shot('Dialogue evidence', heading('Dialogue'), true);
  await press('Relationship web');
  await shot('Relationship web', button('Open dossier for Nora Vale'));
  await role('radio', 'List', region('Relationship web')).click();
  await shot('Relationship list', button('Inspect', region('Relationship list')).first());
  await seriesTab('Timeline');
  await shot('Event timeline', region('Storyline lanes'));
  await seriesTab('Storylines');
  await shot('Story map', region('Story map'), true);
  await seriesTab(/^Continuity/);
  await shot('Continuity', heading('Arc timeline'), true);

  await project('The North Shore');
  await region('Project pulse').waitFor();
  await productionLinks(page);
  await nav('Schedule');
  await shot('Shooting stripboard', region('Day 1 · Ferry terminal'));
  await press('Review script change for scene 1');
  await shot('Script change review', dialog('Script changes since release'));
  await press('Close', dialog('Script changes since release'));
  await nav('Breakdown');
  await shot('Breakdown sheet', heading('Breakdown sheet'));
  await role('radio', /^Cast & crew/).click();
  await shot('Cast and crew', region('Cast and crew directory'));
  await role('radio', /^Locations/).click();
  await shot('Locations', region('Locations directory'));
  await nav('Shots & storyboard');
  await shot('Shots and storyboard', heading('Shots and storyboard'));
  await nav('Sides');
  await shot('Shooting sides', heading('Shooting sides'));
  await nav('Call sheets');
  await shot('Call sheets', button('Preview call sheet'));
  await press('Preview call sheet');
  const preview = dialog(/Preview call sheet/);
  await shot('Call sheet preview', preview);
  await press('Close preview', preview);
  await nav('Budget');
  await shot('Budget', region('Budget top sheet'));

  await project('The Evidence Room');
  await press('Open The Price of Progress');
  await shot('Documentary outline', page.getByText(/75-minute outline/));
  await press('Sources', page.locator('[aria-label="Editorial workspaces"]'));
  await shot('Editorial sources', page.getByRole('article').filter({ hasText: 'three costed alternatives' }).first());
  await project('Night Signal');
  await press('Open Sixty-second cut');
  await shot('Timed cues', role('table', 'Timed cues'));
  await project('Frame by Frame');
  await nav('Creator studio');
  await shot('Creator board', page.locator('.creator-board'));
  await press('Calendar');
  await shot('Publishing calendar', region('Publishing calendar'));
  await press('Board');
  await press(/How a 3-person crew/);
  await shot('YouTube preview', region('YouTube preview'));
  for (const [tab, name] of [['Packaging', 'Packaging'], ['Publish', 'Publishing pack'], [/Checks/, 'Checks']]) {
    await role('tab', tab).click();
    await shot(name, region(name));
  }
  await press('All videos');
  await press(/The £0 trick/);
  await shot('Vertical preview', region('Phone preview'));

  await page.setViewportSize(phone);
  await project('The North Shore');
  await shot('Mobile overview', region('Project pulse'));
  await page.goto(page.url().replace('/project', '/story').split('?')[0] + '?tab=characters');
  await shot('Mobile characters', nora);
  await project('Frame by Frame');
  await page.goto(page.url().replace('/project', '/creator'));
  await shot('Mobile creator board', page.locator('.creator-board'));
  assert.equal(images.length, 47);
  assert.deepEqual(problems, []);
  return images;
}

async function fingerprint(baseURL) {
  const signatures = {};
  for (const asset of ['index.html', 'sw.js']) {
    const response = await globalThis.fetch(new URL(asset, baseURL));
    assert.ok(response.ok, asset + ' not served');
    signatures[asset] = digest(Buffer.from(await response.arrayBuffer()));
  }
  return signatures;
}

async function capture(browser, revision, baseURL) {
  const signature = await fingerprint(baseURL);
  const build = { revision, signature, browser: browser.version(), captured: new Date().toISOString() };
  for (const colorScheme of themes) {
    await mkdir(join(output, 'screens', revision.slice(0, 12), colorScheme), { recursive: true });
    const context = await browser.newContext({ baseURL, viewport: desktop, colorScheme, reducedMotion: 'reduce', locale: 'en-GB', timezoneId: 'Europe/London' });
    try {
      build[colorScheme] = await tour(await context.newPage(), revision, colorScheme);
    } finally {
      await context.close();
    }
    assert.deepEqual(await fingerprint(baseURL), signature, 'The served build changed during the tour');
  }
  await writeFile(join(output, revision + '.json'), JSON.stringify(build, null, 2));
  return build;
}

async function reuse(revision) {
  try {
    return JSON.parse(await readFile(join(output, revision + '.json'), 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    // Extracted ZIPs carry both records in a single manifest.
    const manifest = JSON.parse(await readFile(join(output, 'manifest.json'), 'utf8'));
    return revision === baseline ? manifest.studio : manifest.current;
  }
}

const browser = await chromium.launch({ executablePath: process.env.SWDR_CHROMIUM });
try {
  const studio = candidateOnly
    ? await reuse(baseline)
    : await capture(browser, baseline, process.env.SWDR_BASELINE_URL || 'http://127.0.0.1:4193');
  assert.equal(studio.revision, baseline);
  const current = galleryOnly
    ? await reuse(candidate)
    : await capture(browser, candidate, process.env.SWDR_BROWSER_URL || 'http://127.0.0.1:4173');
  assert.equal(current.revision, candidate);
  await publish(browser, studio, current);
} finally {
  await browser.close();
}

async function gallery(studio, current) {
  // Embed the app's generated theme for a self-contained report with no CDN or server.
  const theme = await readFile(new URL('../src/themes/swdr/swdr.css', import.meta.url), 'utf8');
  const pages = studio.light.map(({ id, name, width, height }, index) => ({
    id, name, width, height,
    light: [studio.light[index].file, current.light[index].file],
    dark: [studio.dark[index].file, current.dark[index].file]
  }));
  return `<!doctype html>
<html lang="en" data-theme="dark" data-astryx-theme="swdr">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' file:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>SWDR · Visual review</title>
<style>
${theme}
*{box-sizing:border-box}
body{margin:0;background:var(--color-background-body);color:var(--color-text-primary);font:.94rem/1.5 var(--font-family-body);color-scheme:dark}
header,nav,aside,figcaption,footer,form{display:flex;align-items:center;gap:.75rem;flex-wrap:wrap}
header,figcaption,footer{justify-content:space-between}
header{padding:1rem 3vw;border-bottom:.0625rem solid var(--color-border-emphasized)}
main{padding:1.65rem 3vw 2rem;max-width:162.5rem;margin:auto}
p{margin:0}
h1,b{margin:0;font-weight:580;letter-spacing:-.035em}
h1{font-size:clamp(1.8rem,3.1vw,3.5rem);line-height:1.16;margin-bottom:.4rem}
b{font:600 1.42rem var(--font-family-heading);letter-spacing:.05em;margin-right:.5rem}
footer,small{color:var(--color-text-secondary);font-size:.86rem}
aside,code{font:500 .8rem ui-monospace,monospace;color:var(--color-text-accent);letter-spacing:.025em}
h2{margin:0;font-size:1rem;font-weight:530}
a{color:inherit;text-underline-offset:.25rem}
button,select{background:var(--color-background-surface);color:inherit;font:inherit;border:.0625rem solid var(--color-border-emphasized);border-radius:var(--radius-element);min-height:2.65rem;padding:.4rem .85rem;cursor:pointer}
button[aria-pressed=true]{color:var(--color-on-accent);background:var(--color-accent);border-color:var(--color-accent)}
button:hover,select:hover{border-color:var(--color-accent)}
:focus-visible{outline:.18rem solid var(--color-text-accent);outline-offset:.25rem}
select{width:16.5rem;max-width:100%}
section{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1.4vw;margin:1.2rem 0 1.5rem}
figure{margin:0}
figcaption{padding:.35rem 0 .75rem}
figure a{display:block;max-width:var(--width);margin:auto;cursor:zoom-in}
img{box-shadow:0 0 0 .0625rem var(--color-border-emphasized);width:100%;height:auto;display:block;border-radius:var(--radius-inner)}
footer{padding:1.25rem 0;border-top:.0625rem solid var(--color-border-emphasized)}
form{gap:.35rem}
@media(max-width:56.25rem){section{grid-template-columns:1fr;gap:1.5rem}header,main{padding:1rem 4.5vw}}
@media(max-width:32.5rem){nav{display:grid;grid-template-columns:auto 1fr auto;width:100%;gap:.4rem}select{width:100%;min-width:0}nav button{padding:.35rem .5rem}}
</style>
<header>
  <p><b>SWDR</b><small>Private visual review</small></p>
  <nav aria-label="Views">
    <button id="prev" aria-label="Previous view">←</button>
    <select id="view" aria-label="Choose view"></select>
    <button id="next" aria-label="Next view">→</button>
  </nav>
  <form aria-label="Screenshot appearance">
    <button type="button" id="light">Light</button>
    <button type="button" id="dark">Dark</button>
  </form>
</header>
<main>
  <h1 aria-live="polite"></h1>
  <aside></aside>
  <section aria-label="Side by side">
    <figure><figcaption><h2>Studio · 1.0.0-rc.2</h2><code>${studio.revision.slice(0, 7)}</code></figcaption>
      <a target="_blank" rel="noopener"><img alt="Studio"></a></figure>
    <figure><figcaption><h2>Local candidate · 1.0.0</h2><code>${current.revision.slice(0, 7)}</code></figcaption>
      <a target="_blank" rel="noopener"><img alt="Candidate"></a></figure>
  </section>
  <footer>
    <p>Use ← and → to step through views. Select an image to open the original PNG.</p>
    <p><a href="manifest.json">Capture details</a> · <a href="SHA256SUMS">Checksums</a></p>
  </footer>
  <small>New captures from two local builds using built-in examples. The historical review archive was unavailable.</small>
</main>
<script>
const views = ${JSON.stringify(pages).replaceAll('<', '\\u003c')};
const byId = id => document.getElementById(id);
const select = byId('view');
const initial = location.hash.slice(1).split('-');
let pos = Math.max(0, views.findIndex(v => v.id === initial[0]));
let mode = initial[1] === 'dark' ? 'dark' : 'light';
views.forEach(v => select.add(new Option(v.id + '  ' + v.name, v.id)));
function show() {
  const v = views[pos];
  select.selectedIndex = pos;
  document.querySelector('h1').textContent = v.name;
  document.querySelector('aside').textContent = v.id + ' / ' + views.length + '   ·   ' + v.width + ' × ' + v.height + '   ·   ' + mode;
  for (const theme of ['light','dark']) byId(theme).setAttribute('aria-pressed', String(theme === mode));
  document.querySelectorAll('figure').forEach((figure, i) => {
    figure.style.setProperty('--width', v.width + 'px');
    const image = figure.querySelector('img');
    image.width = v.width;
    image.height = v.height;
    image.src = figure.querySelector('a').href = v[mode][i];
    image.alt = figure.querySelector('h2').textContent + ' · ' + v.name + ' · ' + mode;
  });
  history.replaceState(null, '', '#' + v.id + '-' + mode);
}
function step(dir) { pos = (pos + views.length + dir) % views.length; show(); }
byId('prev').onclick = () => step(-1);
byId('next').onclick = () => step(1);
select.onchange = () => { pos = select.selectedIndex; show(); };
for (const theme of ['light','dark']) byId(theme).onclick = () => { mode = theme; show(); };
document.addEventListener('keydown', e => {
  if (e.target === select || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') step(e.key === 'ArrowRight' ? 1 : -1);
});
show();
</script>
</html>`;
}

async function publish(browser, studio, current) {
  const files = {};
  assert.notEqual(studio.revision, current.revision);
  const view = ({ id, name, width, height }) => ({ id, name, width, height });
  assert.equal(studio.light.length, 47);
  for (const build of [studio, current]) {
    for (const theme of themes) {
      assert.deepEqual(build[theme].map(view), studio.light.map(view));
      for (const item of build[theme]) {
        assert.match(item.file, /^screens\/[0-9a-f]{12}\/(light|dark)\/[a-z0-9-]+\.png$/);
        const data = await readFile(join(output, item.file));
        assert.equal(digest(data), item.sha256);
        assert.equal(data.readUInt32BE(16), item.width);
        assert.equal(data.readUInt32BE(20), item.height);
        files[item.file] = data;
      }
    }
    assert.equal(new Set([...build.light, ...build.dark].map(i => i.sha256)).size, 94);
  }
  assert.equal(Object.keys(files).length, 188);
  files['index.html'] = Buffer.from(await gallery(studio, current));
  files['manifest.json'] = Buffer.from(JSON.stringify({
    description: 'New local captures of built-in SWDR examples. The historical Studio comparison ZIP was unavailable.',
    studio, current
  }, null, 2) + '\n');
  files.SHA256SUMS = Buffer.from(Object.entries(files).map(([path, data]) => digest(data) + '  ' + path + '\n').join(''));
  for (const name of ['index.html', 'manifest.json', 'SHA256SUMS']) await writeFile(join(output, name), files[name]);

  const page = await browser.newPage({ viewport: desktop });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(pathToFileURL(join(output, 'index.html')).href);
  await page.keyboard.press('ArrowRight');
  await page.getByRole('button', { name: 'Dark' }).click();
  assert.equal(await page.locator('h1').textContent(), studio.dark[1].name);
  assert.ok(page.url().endsWith('#02-dark'));
  await page.locator('select').selectOption('47');
  await page.setViewportSize(phone);
  assert.equal(await page.locator('h1').textContent(), studio.dark[46].name);
  await page.evaluate(() => Promise.all([...globalThis.document.images].map(i => i.decode())));
  assert.ok(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth));
  assert.deepEqual(errors, []);
  await page.close();

  const filename = 'swdr-1.0.0-local-rc-visual-review.zip';
  const archive = join(output, '..', filename);
  const data = zipSync(files, { level: 0 });
  await writeFile(archive, data);
  await writeFile(archive + '.sha256', digest(data) + '  ' + filename + '\n');
  console.log('Verified 188 screenshots. Archive', archive, digest(data));
}

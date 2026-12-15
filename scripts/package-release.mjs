// Usage: node scripts/package-release.mjs /absolute/path/to/output
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync, zipSync } from 'fflate';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(process.argv[2] ?? join(root, '.swdr', 'releases'));
const dist = join(root, 'dist');
const port = 17444;
const sha256 = data => createHash('sha256').update(data).digest('hex');
const json = async path => JSON.parse(await readFile(join(root, path), 'utf8'));
const { version } = await json('package.json');
const name = 'swdr-' + version + '-local-rc';
const config = await json('vercel.json');
const security = config.headers.find(rule => rule.source === '/(.*)').headers;
const headers = Object.fromEntries(security.map(({ key, value }) => [key, value]));

const site = new Map();
const rootFiles = ['bundled-packages.json', 'index.html', 'about.html', 'manifest.webmanifest', 'sw.js', 'swdr-192.png', 'swdr-512.png', 'THIRD_PARTY_NOTICES.md'];
async function collect(folder = '') {
  const entries = await readdir(join(dist, folder), { withFileTypes: true });
  for (const entry of entries) {
    const path = folder + entry.name;
    if (!/^[a-zA-Z0-9_@-][a-zA-Z0-9._@+-]*$/.test(entry.name)) throw new Error('Unexpected filename in dist: ' + path);
    if (entry.isDirectory() && (path === 'assets' || path === 'LICENSES' || folder.startsWith('LICENSES/'))) {
      await collect(path + '/');
      continue;
    }
    const isAsset = folder === 'assets/' && /\.(?:css|js|woff2?|png|svg)$/.test(path);
    if (!entry.isFile() || (!isAsset && !folder.startsWith('LICENSES/') && !rootFiles.includes(path))) {
      throw new Error('Unexpected file in dist: ' + path + '. Check the build before packaging.');
    }
    site.set(path, await readFile(join(dist, path)));
  }
}
await collect();
for (const file of rootFiles) if (!site.get(file)?.length) throw new Error('Missing ' + file + '. Run npm run build first.');
const inventory = await json('sbom.npm-lock.cdx.json');
for (const component of inventory.components) {
  const folder = 'LICENSES/' + component['bom-ref'] + '/';
  for (const leaf of await readdir(join(root, folder))) {
    const path = folder + leaf;
    if (!site.get(path)?.equals(await readFile(join(root, path)))) throw new Error('Missing or stale notice: ' + path);
  }
}
if (!site.get('THIRD_PARTY_NOTICES.md').equals(await readFile(join(root, 'THIRD_PARTY_NOTICES.md')))) {
  throw new Error('Rebuild to refresh third-party notices.');
}
const manifest = JSON.parse(site.get('manifest.webmanifest').toString());
if (manifest.display !== 'standalone' || manifest.start_url !== '/') throw new Error('Check the installed app launch route.');
for (const entry of ['index.html', 'about.html', 'sw.js']) {
  const source = site.get(entry).toString();
  for (const [, asset] of source.matchAll(/["']\/?(assets\/[^"']+)["']/g)) {
    if (!site.has(asset)) throw new Error('Missing ' + asset + ' referenced by ' + entry);
  }
}

const welcome = [
  'SWDR ' + version + ' | Local release candidate for internal testing',
  '',
  'Write locally in a current desktop browser. Do not open index.html directly.',
  'Free and sample projects work locally. Existing Studio profiles retain',
  'local access. This private build cannot sell or restore purchases.',
  'Keep this release candidate private for review.'
];
const care = [
  '',
  'Your work',
  'Projects live in the browser profile for this exact address. Back them up',
  'separately from the app. Use the same profile and avoid private',
  'browsing. Export a project archive before updating, clearing browser data,',
  'uninstalling or moving to another computer. Restore it with Import.',
  '',
  'Writing works without internet access. Open the app once and let it finish',
  'loading before relying on the offline cache. If the browser clears the',
  'cache, start the local server again. A static copy has no team database,',
  'account service, payment system or hosted AI gateway.',
  '',
  'In Write, use Command on Mac or Ctrl on Windows and Linux with 0 through 9.',
  'If your browser takes a shortcut, press F2 and then the number. Press ?',
  'outside a text field to see and change writing shortcuts.',
  ''
];
const web = [
  ...welcome, '',
  'Static web build',
  'Serve this directory at the root of a private HTTPS site or on loopback.',
  'Serve /team as index.html and /about as about.html. Give sw.js a JavaScript',
  'MIME type and use no-cache for sw.js and index.html. Keep the same origin',
  'across updates. The standalone app manifest and offline worker are included.',
  'For a local launcher use the separate portable PWA ZIP.',
  ...care,
  'Third-party notices are in THIRD_PARTY_NOTICES.md and LICENSES/.', ''
].join('\n');
const portable = [
  ...welcome, '',
  'Start SWDR',
  '1. Extract the entire ZIP to a folder. Install Node.js 22 or newer from',
  '   https://nodejs.org/ if needed. No npm install or administrator access',
  '   is required to run the app.',
  '2. On Windows, run Launch.cmd. On macOS, run Launch.command. On Linux,',
  '   run sh Launch.sh. You can also open a terminal in the extracted folder',
  '   on any platform and run node launch.mjs.',
  '3. When the launcher confirms http://127.0.0.1:' + port + '/ is ready,',
  '   open that address if the browser did not open automatically.',
  '   Keep the launcher open while writing. Press Ctrl+C to stop it.',
  '   If the port is busy, close your previous launcher and try again.',
  '',
  'Install in a window',
  'In Chrome or Edge, use Install from the address bar or browser menu when',
  'available. Other browsers can run SWDR in a tab. This is a browser app.',
  'The launcher listens only on this computer. It works offline. To update,',
  'close the app and launcher, extract the new ZIP to a fresh folder and run',
  'its launcher. Reopen the same address and reload to pick up the new build.',
  ...care,
  'Third-party notices are in web/THIRD_PARTY_NOTICES.md and web/LICENSES/.', ''
].join('\n');

const windows = ['@echo off', 'setlocal', 'node "%~dp0launch.mjs" --open', 'if errorlevel 1 pause', ''].join('\r\n');
const unix = [
  '#!/bin/sh', 'set -eu', 'cd "$(dirname "$0")"', 'export PATH="$PATH:/usr/local/bin:/opt/homebrew/bin"',
  'command -v node >/dev/null || { echo "Install Node.js 22 or later and try again."; exit 1; }',
  'exec node ./launch.mjs --open', ''
].join('\n');

const ordered = [...site].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
const files = Object.fromEntries(ordered.map(([path, data]) => [path, sha256(data)]));
const release = JSON.stringify({ version, port, headers, files }, null, 2) + '\n';
const launcher = await readFile(new URL('./portable-launch.mjs', import.meta.url));

function archive(entries) {
  const tree = {};
  for (const [path, data] of entries) {
    const mode = path === 'Launch.command' || path === 'Launch.sh' ? 0o100755 : 0o100644;
    tree[path] = [Buffer.from(data), { os: 3, attrs: mode << 16, mtime: new Date(2000, 0, 1) }];
  }
  const zip = zipSync(tree, { level: 6 });
  const restored = unzipSync(zip);
  for (const [path, [original]] of Object.entries(tree)) {
    if (!restored[path] || !original.equals(restored[path])) throw new Error('ZIP verification failed for ' + path);
  }
  return zip;
}

const archives = [
  [name + '-web.zip', archive([...ordered, ['README.txt', web]])],
  [name + '-portable-pwa.zip', archive([
    ...ordered.map(([path, data]) => ['web/' + path, data]),
    ['README.txt', portable], ['launch.mjs', launcher], ['release.json', release],
    ['Launch.cmd', windows], ['Launch.command', unix], ['Launch.sh', unix]
  ])]
];
await mkdir(output, { recursive: true });
const sums = [];
for (const [file, contents] of archives) {
  await writeFile(join(output, file), contents);
  sums.push(sha256(contents) + '  ' + file);
}
// Inventory each shipped byte, including launch scripts, manifests and notices.
const bundled = JSON.parse(site.get('bundled-packages.json').toString());
const modules = inventory.components.filter(component => component.properties.some(prop => bundled.includes(prop.value)));
for (const component of modules) {
  const path = component.properties.find(prop => bundled.includes(prop.value)).value;
  const pkg = await json(path + '/package.json');
  if (pkg.name !== component.name || pkg.version !== component.version || !['MIT', 'ISC', 'OFL-1.1', 'BSD-3-Clause'].includes(pkg.license)) {
    throw new Error('Review package version and licence for ' + path);
  }
  component.licenses = [{ license: { id: pkg.license } }];
}
for (const path of bundled) if (!modules.some(component => component.properties.some(prop => prop.value === path))) {
  throw new Error('Missing SBOM entry for ' + path);
}
const font = JSON.parse((await readFile(join(root, 'src/interchange/fonts/noto-mono.json'))).toString());
const { inflateSync } = await import('node:zlib');
const digest = sha256(inflateSync(Buffer.from(font.deflated, 'base64')));
if (digest !== '6b692c4b6d15ccf59f1c1fe8d11cb8a92f51960f3e9f1f523781755a3af7e29f' ||
    !site.has('LICENSES/noto-sans-mono@2.006/OFL.txt')) throw new Error('Verify the embedded font and its licence.');
const embedded = { type: 'file', name: 'NotoSansMono-Regular.ttf', version: '2.006',
  hashes: [{ alg: 'SHA-256', content: digest }], licenses: [{ license: { id: 'OFL-1.1' } }] };
for (const [file, contents] of archives) {
  const entries = Object.entries(unzipSync(contents)).map(([path, data]) => ({
    type: 'file', name: path, hashes: [{ alg: 'SHA-256', content: sha256(data) }]
  }));
  const sbom = { bomFormat: 'CycloneDX', specVersion: '1.6', version: 1,
    metadata: { component: { type: 'application', name: file, version, hashes: [{ alg: 'SHA-256', content: sha256(contents) }] } },
    components: [...modules, embedded, ...entries] };
  const report = JSON.stringify(sbom, null, 2) + '\n';
  const dest = file.replace('.zip', '.cdx.json');
  await writeFile(join(output, dest), report);
  sums.push(sha256(report) + '  ' + dest);
}
await writeFile(join(output, 'SHA256SUMS'), sums.join('\n') + '\n');
console.log('Verified ' + site.size + ' web files in both archives. Output directory: ' + output);
console.log(sums.join('\n'));

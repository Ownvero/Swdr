// Only run against a trusted local SWDR web package. See README.md.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, extname } from 'node:path';
import { chromium } from '@playwright/test';
import { unzipSync } from 'fflate';
import { newBlock, newDocument } from '../../../../src/model.ts';
import { exportPdf } from '../../../../src/interchange/pdf-write.ts';
import { decodePdf } from '../../../../src/interchange/pdf-read.ts';

const sha = data => createHash('sha256').update(data).digest('hex');
const output = process.argv[3] ?? '.swdr/interchange';
const archive = await readFile(process.argv[2]);
const files = unzipSync(archive);
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = createServer((request, response) => {
  const path = request.url === '/' ? 'index.html' : request.url.slice(1);
  response.writeHead(Object.hasOwn(files, path) ? 200 : 404,
    { 'Content-Type': mime[extname(path)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  response.end(Object.hasOwn(files, path) ? files[path] : undefined);
});

const script = newDocument('Drift', 'screenplay');
script.titlePage = { title: 'Αντίο Θάλασσα', author: 'Марія Яворська', contact: 'Zoë — Reykjavík' };
script.blocks = [
  { ...newBlock('scene', 'INT. STUDIO — ŁÓDŹ — DAY'), sceneNumber: '6C' },
  newBlock('action', 'Český Krumlov, Chișinău, İstanbul, Łódź, Αθήνα.'),
  { ...newBlock('action', 'Café. No! Добрий день! Żółć.'), styles: [
    { from: 0, to: 4, style: 'italic' }, { from: 10, to: 22, style: 'bold' }, { from: 23, to: 27, style: 'underline' }
  ], revision: 'Blue' },
  { ...newBlock('character', 'СВІТЛАНА'), dual: 'left' }, { ...newBlock('dialogue', 'Спробуй ще!'), dual: 'left' },
  { ...newBlock('character', 'ΑΛΕΞΑΝΔΡΟΣ'), dual: 'right' }, { ...newBlock('dialogue', 'Καλημέρα!'), dual: 'right' },
  newBlock('action', '“A whisper in the air” — Straße.'), newBlock('action', 'First line.'),
  newBlock('action', 'An ordinary line of text.'), newBlock('transition', 'FADE OUT.')
];

await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const page = await browser.newPage({ serviceWorkers: 'allow' });
  const origin = 'http://127.0.0.1:' + server.address().port;
  await page.goto(origin);
  await page.waitForFunction(() => !!globalThis.navigator.serviceWorker.controller);
  const reachable = () => page.evaluate(() => globalThis.fetch('/uncached?' + globalThis.crypto.randomUUID())
    .then(() => true, () => false));
  assert(await reachable());
  await new Promise(resolve => server.close(resolve));
  assert.equal(await reachable(), false);
  await page.reload();
  const module = Object.keys(files).find(path => /^assets\/pdf-write-.*\.js$/.test(path));
  assert(module);
  const report = { node: process.version, chromium: browser.version(), webZipSha256: sha(archive), module, pdf: {} };
  for (const paper of ['a4', 'letter']) {
    script.paper = paper;
    const bytes = exportPdf(script);
    const file = join(output, paper + '.pdf');
    await writeFile(file, bytes);
    const offlineHash = await page.evaluate(async ({ path, doc }) => {
      const { exportPdf } = await import('/' + path);
      const digest = await globalThis.crypto.subtle.digest('SHA-256', exportPdf(doc));
      return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
    }, { path: module, doc: script });
    assert.equal(offlineHash, sha(bytes));
    const font = execFileSync('pdffonts', [file], { encoding: 'utf8' });
    assert.match(font, /NotoSansMono-Regular\s+CID TrueType\s+Identity-H\s+yes\s+no\s+yes/);
    const text = execFileSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8' });
    const read = await decodePdf(bytes, 'Drift');
    assert.equal(read.sourcePages, 2);
    assert.equal(read.document.paper, paper);
    for (const line of [script.titlePage.title.toUpperCase(), script.titlePage.author,
      script.titlePage.contact, ...script.blocks.map(block => block.text)]) {
      assert(read.original.includes(line) && text.includes(line), line);
    }
    execFileSync('pdftoppm', ['-r', '96', '-png', file, join(output, paper)]);
    report.pdf[paper] = { bytes: bytes.length, pages: read.sourcePages, sourceSha256: sha(bytes),
      offlineSha256: offlineHash, popplerFontAndText: true };
  }
  console.log(JSON.stringify(report, null, 2));
} finally {
  if (server.listening) server.close();
  await browser.close();
}

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

// Vercel compiles each function in api/ to native ESM ("type": "module") and keeps
// import specifiers as written. Node's ESM resolver needs explicit extensions, so an
// extensionless relative import compiles cleanly and then fails at cold start with
// ERR_MODULE_NOT_FOUND. This test reproduces that packaging and loads the handler.
test('each Vercel API loads as native ESM and serves its HTTP entry point', async t => {
  const root = resolve(import.meta.dirname, '..');
  const out = mkdtempSync(join(tmpdir(), 'swdr-api-esm-'));
  const entries = ['team', 'mcp', 'stripe-webhook'];
  try {
    const tsc = spawnSync(process.execPath, [
      join(root, 'node_modules/typescript/bin/tsc'), ...entries.map(entry => `api/${entry}.ts`), '--outDir', out, '--rootDir', '.',
      '--module', 'ESNext', '--moduleResolution', 'Bundler', '--target', 'ES2022', '--skipLibCheck', '--types', 'node'
    ], { cwd: root, encoding: 'utf8' });
    assert.equal(tsc.status, 0, tsc.stdout + tsc.stderr);
    writeFileSync(join(out, 'package.json'), '{"type":"module"}');
    symlinkSync(join(root, 'node_modules'), join(out, 'node_modules'));
    copyFileSync(join(root, 'server/team-schema.sql'), join(out, 'server/team-schema.sql'));
    for (const entry of entries) {
      await t.test(entry, async () => {
        const handler = (await import(pathToFileURL(join(out, `api/${entry}.js`)).href)).default;
        assert.equal(typeof handler, 'function');
        const server = createServer(handler);
        await new Promise<void>((resolve, reject) => {
          server.once('error', reject);
          server.listen(0, '127.0.0.1', resolve);
        });
        try {
          const address = server.address();
          assert.ok(address && typeof address !== 'string');
          const response = await fetch(`http://127.0.0.1:${address.port}/api/${entry}`);
          assert.equal(response.status, 405);
          assert.match(response.headers.get('content-type') ?? '', /application\/json/);
          await response.json();
        } finally {
          server.closeAllConnections();
          await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
        }
      });
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

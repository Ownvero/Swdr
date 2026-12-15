// This file runs from the extracted portable ZIP with Node.js alone.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';

if (Number(process.versions.node.split('.')[0]) < 22) {
  console.error('SWDR needs Node.js 22 or later. Install it and reopen Launch.');
  process.exit(1);
}

const { version, port, files, headers } = JSON.parse(await readFile(new URL('./release.json', import.meta.url), 'utf8'));
const host = '127.0.0.1';
const authority = host + ':' + port;
const origin = 'http://' + authority;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.svg': 'image/svg+xml',
  '.woff': 'font/woff', '.woff2': 'font/woff2'
};

// Load the exact packaged files once. HTTP requests never become filesystem paths.
const site = new Map();
for (const [name, sha256] of Object.entries(files)) {
  const data = await readFile(new URL('./web/' + name, import.meta.url));
  if (createHash('sha256').update(data).digest('hex') !== sha256) {
    throw new Error('The copy of ' + name + ' has changed. Extract the complete SWDR ZIP again.');
  }
  site.set('/' + name, data);
}
const routes = new Map([['/', '/index.html'], ['/team', '/index.html'], ['/about', '/about.html']]);

const server = createServer((request, response) => {
  if (request.headers.host !== authority || (request.headers.origin && request.headers.origin !== origin)) {
    return response.writeHead(403).end();
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return response.writeHead(405, { Allow: 'GET, HEAD' }).end();
  }
  const path = request.url.split('?')[0];
  const file = routes.get(path) ?? path;
  const content = site.get(file);
  if (!content) return response.writeHead(404).end();
  response.writeHead(200, {
    ...headers,
    'Content-Type': types[extname(file)] ?? 'text/plain; charset=utf-8',
    'Content-Length': content.byteLength,
    'Cache-Control': file.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache'
  });
  response.end(request.method === 'HEAD' ? undefined : content);
});

server.on('error', error => {
  // A different port would present a different browser database to the writer.
  console.error(error.code === 'EADDRINUSE'
    ? 'Port ' + port + ' is already in use. Close the previous launcher or resolve the port conflict, then try again.'
    : 'SWDR could not start. ' + error.message);
  process.exitCode = 1;
});

server.listen(port, host, () => {
  const url = origin + '/';
  console.log('SWDR ' + version + '\nOpen ' + url + ' in your usual browser profile.\nLeave this window open while writing. Press Ctrl+C to stop.');
  if (!process.argv.includes('--open')) return;
  const opener = process.platform === 'darwin' ? '/usr/bin/open' : process.platform === 'win32'
    ? join(process.env.SystemRoot || 'C:\\Windows', 'explorer.exe') : 'xdg-open';
  const child = spawn(opener, [url], { stdio: 'ignore', detached: true });
  child.on('error', () => console.log('Open the address above in your browser.'));
  child.unref();
});

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import { AboutPage } from './src/about/page';

const aboutHtml = fileURLToPath(new URL('./about.html', import.meta.url));

function productOverview(): Plugin {
  return {
    name: 'swdr-product-overview',
    transformIndexHtml(html, { filename }) {
      return filename === aboutHtml
        ? html.replace('<!-- swdr-about -->', () => renderToStaticMarkup(createElement(AboutPage)))
        : html;
    }
  };
}

function offlineShell(): Plugin {
  return {
    name: 'swdr-offline-shell',
    apply: 'build',
    generateBundle(_options, bundle) {
      const assets = Object.keys(bundle)
        .filter(name => /\.(?:css|js|woff2?)$/.test(name) && !name.startsWith('assets/about-'))
        .sort();
      const hash = createHash('sha256').update(assets.join('\n'));
      for (const name of ['index.html', 'public/manifest.webmanifest', 'public/swdr-192.png', 'public/swdr-512.png']) {
        hash.update(readFileSync(new URL(name, import.meta.url)));
      }
      const version = hash.digest('hex').slice(0, 16);
      // Identify actual bundled JS libraries and stylesheet/font inputs for the
      // distribution SBOM. The server and build tools stay in the source inventory.
      const packages = new Set<string>();
      for (const output of Object.values(bundle)) {
        if (output.type !== 'chunk') continue;
        for (const [id, module] of Object.entries(output.modules)) {
          const path = id.replaceAll('\\', '/');
          const start = path.indexOf('/node_modules/');
          if (start < 0 || (!module.renderedLength && !/\.css($|\?)/.test(path))) continue;
          const match = path.slice(start + 1).match(/^(?:node_modules\/(?:@[^/]+\/)?[^/]+\/)+/);
          if (match) packages.add(match[0].slice(0, -1));
        }
      }
      if (assets.some(name => name.includes('courier-prime'))) packages.add('node_modules/@fontsource/courier-prime');
      this.emitFile({ type: 'asset', fileName: 'bundled-packages.json', source: JSON.stringify([...packages].sort()) });
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `const CURRENT = 'swdr-app-${version}';
const SHELL = new URL('index.html', self.registration.scope).href;
const FILES = new Set(${JSON.stringify(['index.html', 'manifest.webmanifest', 'swdr-192.png', 'swdr-512.png', ...assets])}.map(path => new URL(path, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CURRENT).then(cache => cache.addAll([...FILES])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  // A still-open editor may need an older lazy chunk while a new build takes over.
  // Retain one static shell for rollback. Neither cache receives API responses.
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('swdr-app-') && key !== CURRENT).slice(0, -1)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/team')) {
    event.respondWith(fetch(request).catch(async () => (await caches.open(CURRENT)).match(SHELL)));
  } else if (url.pathname.startsWith('/assets/') && !FILES.has(url.href) && !url.search) {
    event.respondWith((async () => {
      for (const name of await caches.keys()) {
        if (!name.startsWith('swdr-app-') || name === CURRENT) continue;
        const response = await (await caches.open(name)).match(request, { ignoreVary: true });
        if (response) return response;
      }
      return fetch(request);
    })());
  } else if (FILES.has(url.href)) {
    // Hashed assets are immutable; ignore Vary so crossorigin (Origin-bearing) module and
    // stylesheet requests match responses cached by cache.addAll without an Origin header.
    event.respondWith(caches.open(CURRENT).then(async cache => (await cache.match(request, { ignoreVary: true })) || fetch(request)));
  }
});
`
      });
    }
  };
}

export default defineConfig({
  plugins: [productOverview(), offlineShell()],
  build: {
    target: 'es2022',
    rollupOptions: {
      input: [fileURLToPath(new URL('./index.html', import.meta.url)), aboutHtml],
      // Astryx ships Next.js "use client" directives; Vite has no server components, so they are inert.
      onwarn(warning, warn) {
        if (warning.code === 'MODULE_LEVEL_DIRECTIVE' && /use client/.test(warning.message)) return;
        warn(warning);
      },
      output: {
        manualChunks(id) {
          if (/[/]node_modules[/](react|react-dom|scheduler)[/]/.test(id)) return 'react';
          if (/[/]node_modules[/](fflate|yaml)[/]/.test(id)) return 'formats';
        }
      }
    }
  }
});

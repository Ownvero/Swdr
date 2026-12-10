import { createHash } from 'node:crypto';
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
        .filter(name => /\.(?:css|js|woff2)$/.test(name) && !name.startsWith('assets/about-'))
        .sort();
      const version = createHash('sha256').update(assets.join('\n')).digest('hex').slice(0, 16);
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
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('swdr-app-') && key !== CURRENT)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/team')) {
    event.respondWith(fetch(request).catch(async () => (await caches.open(CURRENT)).match(SHELL)));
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

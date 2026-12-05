import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import preact from '@preact/preset-vite';

// M10: offline play. After the build, write dist/sw.js with the list of every built file, so the
// first visit caches the whole game (the lazy 3D chunk included) and later visits work offline.
// Hand-written instead of vite-plugin-pwa: no new dependency.
function serviceWorker(): Plugin {
  return {
    name: 'naqash-sw',
    apply: 'build',
    generateBundle(_opts, bundle) {
      const files = Object.keys(bundle).map((f) => `/${f}`);
      const statics = ['/', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'];
      const version = Object.keys(bundle).filter((f) => f.startsWith('assets/')).sort().join('|');
      let h = 2166136261;
      for (let i = 0; i < version.length; i++) h = Math.imul(h ^ version.charCodeAt(i), 16777619);
      const cache = `naqash-${(h >>> 0).toString(36)}`;
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: swSource(cache, [...statics, ...files.filter((f) => f !== '/index.html')]) });
    },
  };
}

function swSource(cache: string, precache: string[]): string {
  return `// Naqash service worker (generated at build). Cache: ${cache}
const CACHE = ${JSON.stringify(cache)};
const PRECACHE = ${JSON.stringify(precache)};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('naqash-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Pages: network first, so an update shows at once; the cached page when offline.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put('/', copy));
        return res;
      }).catch(() => caches.match('/')),
    );
    return;
  }
  // Built files have hashed names and never change: cache first.
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    })),
  );
});
`;
}

export default defineConfig({
  plugins: [preact(), serviceWorker()],
  // Three.js is one lazy chunk (~140 KB gzipped) loaded only for the 3D reveal (M3).
  build: { chunkSizeWarningLimit: 600 },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
  },
});

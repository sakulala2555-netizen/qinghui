'use strict';
/* 輕繪離線支援：程式檔先用快取、背景更新（stale-while-revalidate）；AI 模型由 ai.js 自行快取 */
// 同網域下可能同時有正式版（/qinghui/）和預覽版，快取名稱帶上範圍，彼此不會互刪
const SCOPE = new URL(self.registration.scope).pathname;
const SHELL = 'qh-shell-v3' + (SCOPE === '/qinghui/' ? '' : '@' + SCOPE);
const scopeOf = k => k.includes('@') ? k.slice(k.indexOf('@') + 1) : '/qinghui/';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png',
  'vendor/qrcode.js', 'vendor/heic2any.min.js', 'vendor/lucide-icons.js',
  ...['util', 'binary', 'color', 'model', 'shapes', 'text', 'imagefx', 'elements', 'render', 'interact', 'edit-text', 'ui-core', 'ctxbar', 'panels', 'pages', 'dialogs', 'encoders', 'export', 'project', 'ai', 'main'].map(n => `js/${n}.js`),
];
const LAZY = ['vendor/ort/ort.min.js', 'vendor/ort/ort-wasm-simd-threaded.jsep.mjs', 'vendor/ort/ort-wasm-simd-threaded.jsep.wasm'];

self.addEventListener('install', ev => {
  ev.waitUntil((async () => {
    const c = await caches.open(SHELL);
    await c.addAll(FILES);
    // AI 執行環境較大，安裝後在背景快取，失敗也不影響
    c.addAll(LAZY).catch(() => { });
  })());
  self.skipWaiting();
});
self.addEventListener('activate', ev => {
  ev.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('qh-shell-') && k !== SHELL && scopeOf(k) === SCOPE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  ev.respondWith((async () => {
    const c = await caches.open(SHELL);
    const key = req.mode === 'navigate' ? 'index.html' : req;
    const hit = await c.match(key, { ignoreSearch: true });
    const net = fetch(req).then(r => { if (r.ok && r.type === 'basic') c.put(key, r.clone()); return r; }).catch(() => null);
    if (hit) { ev.waitUntil(net); return hit; }
    return (await net) || new Response('離線中，且此檔案尚未快取', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  })());
});

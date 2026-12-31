/*
 * Service worker: keeps a copy of the game so that it also starts without a connection.
 *
 * The game's own files come from the network whenever that is possible, so a new version shows up
 * at the next start without changing anything here. Only add a file to the list when the game
 * starts to use one.
 */
const CACHE = 'digitmind';
const FILES = [
    './', 'manifest.webmanifest', 'lib/three.min.js',
    'icons/favicon.svg', 'icons/favicon-32.png', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'
].map(file => new URL(file, self.location).href);
// The same address as in the page.
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@500;700;800&display=swap';
const HOME = FILES[0];   // the folder itself, which shows index.html
const FONT_HOSTS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

self.addEventListener('install', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE);
        await cache.addAll(FILES.map(url => new Request(url, { cache: 'reload' })));
        await saveFonts().catch(() => { /* the game falls back to a font of the device */ });
        await self.skipWaiting();
    })());
});
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
    if (event.request.method !== 'GET') return;
    const url = new URL(event.request.url);
    if (FONT_HOSTS.includes(url.origin)) event.respondWith(font(url.href));
    else {
        const address = url.origin + url.pathname, key = address === HOME + 'index.html' ? HOME : address;
        if (FILES.includes(key)) event.respondWith(newest(event, key));
    }
});

async function newest(event, key) {
    const cache = await caches.open(CACHE);
    try {
        const response = await fetch(event.request);
        if (response.ok) event.waitUntil(cache.put(key, response.clone()));
        return response;
    } catch (error) {
        const copy = await cache.match(key, { ignoreVary: true });
        if (copy) return copy;
        throw error;
    }
}
// The style sheet lists over a hundred font files, mostly Japanese; the game only needs the Latin ones.
async function saveFonts() {
    const css = await (await font(FONT_CSS)).text();
    const latin = css.split('@font-face').filter(rule => /U\+0000-00FF/i.test(rule)).map(rule => /url\((https:[^)]+)\)/.exec(rule)[1]);
    await Promise.all(latin.map(font));
}
async function font(url) {
    const cache = await caches.open(CACHE), copy = await cache.match(url, { ignoreVary: true });
    if (copy) return copy;
    const response = await fetch(url, { mode: 'cors', credentials: 'omit' });
    if (response.ok) await cache.put(url, response.clone());
    return response;
}

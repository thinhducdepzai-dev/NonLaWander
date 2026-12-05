import { createServer } from 'node:http';
import { open } from 'node:fs/promises';
import { extname } from 'node:path';
import { configuredWanderAi, handleWanderAi } from './wander-ai.mjs';
import { createLibraryGeocoder } from './library-geocoder.mjs';
import { createLibraryReviewHandler, createLibraryReviewStore } from './library-review-server.mjs';

const root = new URL('./public/', import.meta.url);
const mapAssets = new Map([
  ['vendor/leaflet.js', new URL('./node_modules/leaflet/dist/leaflet-src.esm.js', import.meta.url)],
  ['vendor/leaflet.css', new URL('./node_modules/leaflet/dist/leaflet.css', import.meta.url)],
]);
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);
const findLibraryLocation = createLibraryGeocoder(process.env.LIBRARY_GEOCODER_URL);
const handleLibrary = createLibraryReviewHandler(createLibraryReviewStore(process.env.NONLA_LIBRARY_DB || ':memory:'), {
  findLocation: findLibraryLocation,
});

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.geojson': 'application/geo+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

const ai = configuredWanderAi(process.env);
createServer(async (request, response) => {
  const [pathname] = request.url.split('?', 1);
  if (pathname.startsWith('/api/wander-ai/')) {
    try { await handleWanderAi(request, response, ai, pathname); }
    catch { if (!response.headersSent) response.writeHead(503).end(); else response.destroy(); }
    return;
  }
  if (pathname === '/api/library' || pathname.startsWith('/api/library/')) {
    await handleLibrary(request, response, pathname);
    return;
  }
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }

  const asset = pathname === '/' ? 'index.html' : pathname.slice(1);
  const type = contentTypes[extname(asset)];
  if (!type || !/^(?:[a-z0-9-]+\/)*[a-z0-9-]+\.[a-z0-9]+$/.test(asset)) {
    response.writeHead(404).end();
    return;
  }

  try {
    const file = await open(mapAssets.get(asset) ?? new URL(asset, root), 'r');
    if (request.method === 'HEAD') {
      await file.close();
      response.writeHead(200, { 'Content-Type': type }).end();
      return;
    }

    response.writeHead(200, {
      'Content-Type': type,
      'X-Content-Type-Options': 'nosniff',
    });
    const stream = file.createReadStream();
    stream.on('error', () => response.destroy());
    response.on('close', () => stream.destroy());
    stream.pipe(response);
  } catch (error) {
    response.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
  }
}).listen(port, host, () => {
  console.log(`NonLa Wander đang chạy tại http://${host}:${port}`);
});

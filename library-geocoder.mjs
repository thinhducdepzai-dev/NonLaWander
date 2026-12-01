import { setTimeout as delay } from 'node:timers/promises';

const normalize = (value) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd')
  .replace(/[^a-z0-9]+/g, ' ').trim();
const streetKey = (value) => normalize(value).replace(/^(?:duong|pho) /, '');
const hanoi = /^(?:(?:thanh pho|tp) )?ha noi$/;

function streetAddress(address) {
  const [line, ...locality] = address.split(',').map(normalize);
  const parts = /^(?:so )?(\d+[a-z]?) (.+)$/.exec(line);
  if (!parts || !streetKey(parts[2]) || !locality.some((part) => hanoi.test(part))) return null;
  return { number: parts[1].replace(/^0+(?=\d)/, ''), street: streetKey(parts[2]) };
}

export function matchLibraryLocation(results, name, address) {
  const expected = streetAddress(address);
  if (!expected) return null;
  const nameKey = normalize(name);
  const matches = new Map();
  for (const result of results) {
    if (typeof result?.lat !== 'string' || typeof result.lon !== 'string' ||
        !result.lat.trim() || !result.lon.trim()) continue;
    const { address: location, name: label, namedetails, osm_type, osm_id } = result;
    if (location?.country_code !== 'vn' ||
        ![location.city, location.state, location.municipality].some((part) => typeof part === 'string' && hanoi.test(normalize(part))) ||
        typeof location.house_number !== 'string' ||
        normalize(location.house_number).replace(/^0+(?=\d)/, '') !== expected.number ||
        typeof location.road !== 'string' || streetKey(location.road) !== expected.street ||
        ![label, namedetails?.name, namedetails?.['name:vi'], namedetails?.['name:en']]
          .some((alias) => typeof alias === 'string' && normalize(alias) === nameKey)) continue;
    const lat = Number(result.lat);
    const lon = Number(result.lon);
    if (!(lat >= 20.5 && lat <= 21.5 && lon >= 105 && lon <= 106.2) ||
        !['node', 'way', 'relation'].includes(osm_type) || !Number.isSafeInteger(osm_id) || osm_id < 1) continue;
    matches.set(`${osm_type}/${osm_id}`, { lat, lon, url: `https://www.openstreetmap.org/${osm_type}/${osm_id}` });
  }
  return matches.size === 1 ? matches.values().next().value : null;
}

export function createLibraryGeocoder(endpoint, lookup = fetch) {
  const cache = new Map();
  let queue = Promise.resolve();
  let nextRequest = 0;
  let pending = 0;

  return async (name, address) => {
    if (typeof name !== 'string' || typeof address !== 'string' || name.length > 160 || address.length > 250 ||
        !normalize(name) || !streetAddress(address)) return null;
    if (!endpoint) throw new Error('Máy tra vị trí chưa được cấu hình.');
    const key = JSON.stringify([normalize(name), normalize(address)]);
    const cached = cache.get(key);
    if (cached?.until > Date.now()) return cached.result;
    if (pending >= 8) throw new Error('Máy tra vị trí đang bận.');
    pending++;
    const result = queue.then(async () => {
      const wait = nextRequest - Date.now();
      if (wait > 1100) throw new Error('Máy tra vị trí đang giới hạn lượt gọi.');
      if (wait > 0) await delay(wait);
      nextRequest = Date.now() + 1100;
      const url = new URL(endpoint);
      for (const [key, value] of Object.entries({ q: `${name}, ${address}`, format: 'jsonv2',
        addressdetails: '1', namedetails: '1', countrycodes: 'vn', limit: '10', 'accept-language': 'vi,en' })) {
        url.searchParams.set(key, value);
      }
      const response = await lookup(url, {
        headers: { 'User-Agent': 'NonLaWander/0.1 (https://github.com/thinhducdepzai-dev/NonLaWander)' },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) {
        if ([403, 429].includes(response.status)) nextRequest = Date.now() + 60_000;
        throw new Error('Máy tra vị trí không phản hồi thành công.');
      }
      const locations = await response.json();
      if (!Array.isArray(locations)) throw new Error('Kết quả tra vị trí không hợp lệ.');
      return matchLibraryLocation(locations, name, address);
    }).finally(() => { pending--; });
    queue = result.catch(() => {});
    const record = { result, until: Infinity };
    if (cache.size >= 256) cache.delete(cache.keys().next().value);
    cache.set(key, record);
    result.then((point) => { record.until = Date.now() + (point ? 86400_000 : 60_000); },
      () => { if (cache.get(key) === record) cache.delete(key); });
    return result;
  };
}

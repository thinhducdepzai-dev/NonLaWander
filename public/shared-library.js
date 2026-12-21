export const sharedLibraryCacheKey = 'nonla-wander-shared-library-v1';

function publishedPlaces(value) {
  if (value?.version !== 1 || !Array.isArray(value.places) || !value.places.every((place) =>
    typeof place?.id === 'string' && /^[a-z0-9-]+$/.test(place.id) && typeof place.name === 'string')) {
    throw new Error('Dữ liệu Library dùng chung không hợp lệ.');
  }
  return value.places;
}

export async function readSharedLibrary(request = fetch) {
  const response = await request('/api/library', { cache: 'no-store', signal: AbortSignal.timeout(2500) });
  if (!response.ok) throw new Error('Chưa đọc được Library dùng chung.');
  const snapshot = await response.json();
  const places = publishedPlaces(snapshot);
  if (new Set(places.map(({ id }) => id)).size !== places.length || places.some((place) =>
    !Array.isArray(place.vibes) || !Number.isSafeInteger(place.duration) || place.duration <= 0 ||
    place.cost != null && (!Number.isSafeInteger(place.cost) || place.cost < 0))) {
    throw new Error('Dữ liệu Library dùng chung chưa đủ để kiểm tra lịch.');
  }
  const retired = (snapshot.testData === true || snapshot.explore) && snapshot.retired ? publishedPlaces({ version: 1, places: snapshot.retired }) : [];
  const ids = new Set(places.map(p => p.id));
  const historical = retired.map(({ id, name, unavailable }) => {
    if (ids.has(id) || !['temporary','moved','closed','permanent','expired','revoked','uncertain'].includes(unavailable))
      throw new Error('Trạng thái chi nhánh không hợp lệ.');
    ids.add(id);
    return { id, name, unavailable, vibes: [] };
  });
  return { places, ...(snapshot.explore && { explore:snapshot.explore }), retired: historical, testData: snapshot.testData === true };
}

export function cachedSharedPlaces(storage) {
  try { return publishedPlaces(JSON.parse(storage?.getItem(sharedLibraryCacheKey))); }
  catch { return []; }
}

export function rememberSharedPlaces(storage, places) {
  if (!places.length) return;
  const byId = new Map([...cachedSharedPlaces(storage), ...places].map((place) => [place.id, place]));
  try { storage?.setItem(sharedLibraryCacheKey, JSON.stringify({ version: 1, places: [...byId.values()] })); }
  catch { /* Cache is optional. */ }
}

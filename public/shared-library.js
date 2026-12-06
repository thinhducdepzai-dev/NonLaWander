export const sharedLibraryCacheKey = 'nonla-wander-shared-library-v1';

function publishedPlaces(value) {
  if (value?.version !== 1 || !Array.isArray(value.places) || !value.places.every((place) =>
    typeof place?.id === 'string' && /^[a-z0-9-]+$/.test(place.id) && typeof place.name === 'string')) {
    throw new Error('Dữ liệu Library dùng chung không hợp lệ.');
  }
  return value.places;
}

export async function fetchSharedPlaces(storage, request = fetch, { requireFresh = false } = {}) {
  try {
    const response = await request('/api/library', { cache: 'no-store', signal: AbortSignal.timeout(2500) });
    if (!response.ok) throw new Error('Chưa đọc được Library dùng chung.');
    const snapshot = await response.json();
    const places = publishedPlaces(snapshot);
    if (requireFresh && (new Set(places.map(({ id }) => id)).size !== places.length || places.some((place) =>
      !Array.isArray(place.vibes) || !Number.isSafeInteger(place.duration) || place.duration <= 0 ||
      place.cost != null && (!Number.isSafeInteger(place.cost) || place.cost < 0)))) {
      throw new Error('Dữ liệu Library dùng chung chưa đủ để kiểm tra lịch.');
    }
    try { storage?.setItem(sharedLibraryCacheKey, JSON.stringify(snapshot)); } catch { /* Cache is optional. */ }
    return places;
  } catch (error) {
    if (requireFresh) throw error;
    try { return publishedPlaces(JSON.parse(storage?.getItem(sharedLibraryCacheKey))); }
    catch { return []; }
  }
}

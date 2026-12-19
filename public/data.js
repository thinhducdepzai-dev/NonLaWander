import { applyLibraryUpdates, sourcedPlaces, sourcedSessions } from './library-sources.js';
import { materializeLibrary, readLibrary } from './library-import.js';
import { topicKey, matchesTopic } from './library-topics.js';
import { cachedSharedPlaces, readSharedLibrary, rememberSharedPlaces } from './shared-library.js';

export const periods = [
  { id: 'morning', label: 'Sáng', icon: 'sunrise', start: '08:00', end: '11:00' },
  { id: 'afternoon', label: 'Chiều', icon: 'sun', start: '14:00', end: '17:00' },
  { id: 'evening', label: 'Tối', icon: 'moon', start: '18:00', end: '21:00' },
];

export const vibes = [
  { id: 'culture', label: 'Văn hóa', icon: 'landmark' },
  { id: 'cafe', label: 'Cà phê', icon: 'coffee' },
  { id: 'food', label: 'Ăn ngon', icon: 'food' },
  { id: 'photo', label: 'Chụp ảnh', icon: 'camera' },
  { id: 'slow', label: 'Thư thả', icon: 'leaf' },
];

export const areas = [
  { id: 'lake', label: 'Hồ Gươm' },
  { id: 'quarter', label: 'Phố cổ' },
];

export const transports = [
  { id: 'walk', label: 'Đi bộ', icon: 'walk' },
  { id: 'bike', label: 'Xe đạp', icon: 'bike' },
  { id: 'car', label: 'Taxi / xe công nghệ', icon: 'car' },
];

const daily = (start, end) => [{ start, end }];
const weekend = [0, 6];

// Toàn bộ thời gian, chi phí, độ đông và tọa độ bên dưới là dữ liệu demo.
const demoPlaces = [
  { id: 'ho-guom', name: 'Dạo quanh Hồ Gươm', category: 'Dạo phố', icon: 'leaf', area: 'lake', vibes: ['slow', 'photo'], cost: 0, duration: 55, lat: 21.02884, lon: 105.85244, hours: daily('06:00', '22:00'), crowd: 'Đông hơn vào tối cuối tuần' },
  { id: 'ngoc-son', name: 'Đền Ngọc Sơn', category: 'Văn hóa', icon: 'landmark', area: 'lake', vibes: ['culture', 'photo'], cost: 30_000, duration: 50, lat: 21.03070, lon: 105.85249, hours: daily('08:00', '17:30'), crowd: 'Vừa phải vào buổi sáng' },
  { id: 'dinh-cafe', name: 'Cà phê Đinh', category: 'Cà phê', icon: 'coffee', area: 'lake', vibes: ['cafe', 'slow'], cost: 55_000, duration: 55, lat: 21.03164, lon: 105.85206, hours: daily('08:00', '22:00'), crowd: 'Thường đông vào buổi chiều' },
  { id: 'nha-tho', name: 'Nhà thờ Lớn', category: 'Kiến trúc', icon: 'landmark', area: 'lake', vibes: ['culture', 'photo'], cost: 0, duration: 35, lat: 21.02873, lon: 105.84904, hours: daily('07:00', '21:00') },
  { id: 'trang-tien', name: 'Kem Tràng Tiền', category: 'Ăn nhẹ', icon: 'food', area: 'lake', vibes: ['food'], cost: 35_000, duration: 30, lat: 21.02538, lon: 105.85364, hours: daily('09:00', '22:00') },
  { id: 'ma-may', name: 'Nhà cổ 87 Mã Mây', category: 'Văn hóa', icon: 'landmark', area: 'quarter', vibes: ['culture', 'photo'], cost: 20_000, duration: 60, lat: 21.03381, lon: 105.85274, hours: [{ start: '08:30', end: '11:30' }, { start: '13:30', end: '17:00' }], crowd: 'Thường yên tĩnh đầu giờ chiều' },
  { id: 'giang-cafe', name: 'Cà phê Giảng', category: 'Cà phê', icon: 'coffee', area: 'quarter', vibes: ['cafe', 'slow'], cost: 60_000, duration: 60, lat: 21.03274, lon: 105.85372, hours: daily('08:00', '21:30') },
  { id: 'pho-gia-truyen', name: 'Phở Bát Đàn', category: 'Ăn uống', icon: 'food', area: 'quarter', vibes: ['food'], cost: 75_000, duration: 45, lat: 21.03309, lon: 105.84745, hours: [{ start: '06:00', end: '10:00' }, { start: '18:00', end: '21:00' }], crowd: 'Có thể phải xếp hàng đầu buổi sáng' },
  { id: 'dong-xuan', name: 'Chợ Đồng Xuân', category: 'Mua sắm', icon: 'bag', area: 'quarter', vibes: ['food', 'photo'], cost: 30_000, duration: 50, lat: 21.03704, lon: 105.85004, hours: daily('08:00', '18:00') },
  { id: 'cho-dem', name: 'Chợ đêm Phố cổ', category: 'Dạo phố', icon: 'bag', area: 'quarter', vibes: ['food', 'slow'], cost: 50_000, duration: 70, lat: 21.03440, lon: 105.85072, hours: [{ start: '19:00', end: '23:00', days: [5, ...weekend] }], crowd: 'Đông từ khoảng 20:00' },
];

export const wardLibraryPlaces = [
  { id: 'nha-hat-lon', name: 'Nhà hát Lớn Hà Nội', category: 'Kiến trúc', icon: 'landmark', vibes: ['culture', 'photo'],
    duration: 35, lat: 21.02417, lon: 105.85744, description: 'Ngắm kiến trúc Nhà hát Lớn từ quảng trường. Thời lượng gợi ý dành cho lượt ghé bên ngoài.' },
];

export const baseLibraryPlaces = applyLibraryUpdates([...demoPlaces, ...wardLibraryPlaces], sourcedPlaces);
export const reviewLibraryBase = applyLibraryUpdates(
  [{ id: 'nha-hat-lon', name: 'Nhà hát Lớn Hà Nội', category: 'Kiến trúc', icon: 'landmark', vibes: [],
    duration: 35, durationEstimated: true }], sourcedPlaces);
const libraryCache = {
  getItem: (key) => globalThis.localStorage.getItem(key),
  setItem: (key, value) => globalThis.localStorage.setItem(key, value),
};

let sharedPlaces = [], retired = [];
export let exploreVersion;
export let libraryReadFailed = false;
// Node's test runner and explicit test servers opt in independently of the model.
export let usesTestLibrary = typeof document === 'undefined' && Boolean(globalThis.process?.env.NODE_TEST_CONTEXT);
if (typeof document !== 'undefined') {
  try {
    const snapshot = await readSharedLibrary();
    exploreVersion = snapshot.explore;
    ({ places: sharedPlaces, retired, testData: usesTestLibrary } = snapshot);
    if (exploreVersion) {
      // These three polygons only locate a map pin. They do not certify an address.
      try {
        const {features} = await (await fetch('/assets/hanoi-wards.geojson')).json();
        for (const p of sharedPlaces) p.explore.zone = pinZone(p, features);
      } catch { /* Missing boundaries must not prevent browsing. */ }
    }
    rememberSharedPlaces(libraryCache, [...sharedPlaces, ...retired]);
  } catch { libraryReadFailed = true; }
}

let legacyPlaces = [];
try {
  const entries = readLibrary(globalThis.localStorage);
  const ids = new Set(entries.map(({ libraryId }) => libraryId));
  legacyPlaces = materializeLibrary(baseLibraryPlaces, entries).filter(({ id }) => ids.has(id));
} catch { /* Legacy storage is optional. */ }
// Cached pilot IDs support older trips only. Prices require a current server view.
const historyCache = cachedSharedPlaces(libraryCache).map(p =>
  /^discovery-pilot-d(?:9|11)-/.test(p.id) ? {id:p.id,name:p.name,vibes:[],unavailable:p.unavailable || 'expired'} : p);
const historicalPlaces = new Map([...baseLibraryPlaces, ...historyCache, ...legacyPlaces, ...retired].map((place) => [place.id, place]));
const knownSharedPlaces = new Map([...sharedPlaces, ...retired].map(({ id, name }) => [id, name]));

export function loadLibrary() {
  return usesTestLibrary ? [...new Map([...baseLibraryPlaces, ...legacyPlaces, ...sharedPlaces].map((place) => [place.id, place])).values()].filter(place => !retired.some(r => r.id === place.id))
    : [...sharedPlaces];
}
export const libraryPlaces = loadLibrary();
export const placeById = Object.fromEntries([...historicalPlaces, ...libraryPlaces.map((place) => [place.id, place])]);
export function isDiscoverablePlace(id) {
  return libraryPlaces.some((place) => place.id === id);
}

export async function refreshAgentLibrary(ids, request, { forSearch = false } = {}) {
  const relevant = ids.filter((id) => knownSharedPlaces.has(id));
  if (!forSearch && !relevant.length) return { library: loadLibrary() };
  try {
    const snapshot = await readSharedLibrary(request);
    if (snapshot.testData !== usesTestLibrary || snapshot.explore !== exploreVersion) return { reason: 'Nguồn Library đã đổi. Hãy tải lại trang trước khi lưu.' };
    const latest = snapshot.places;
    const currentIds = new Set(latest.map(({ id }) => id));
    const missing = relevant.find((id) => !currentIds.has(id));
    retired = snapshot.retired;
    if (exploreVersion) {
      for (const p of latest) p.explore.zone = placeById[p.id]?.explore?.zone;
    }
    rememberSharedPlaces(libraryCache, [...latest, ...retired]);
    libraryReadFailed = false;
    sharedPlaces = latest;
    for (const { id, name } of [...latest, ...retired]) knownSharedPlaces.set(id, name);
    const library = loadLibrary();
    libraryPlaces.splice(0, libraryPlaces.length, ...library);
    // Keep IDs already known to this session available for reading older trips.
    for (const place of [...library, ...retired]) placeById[place.id] = place;
    if (missing) return { reason: `Chưa xác minh được “${knownSharedPlaces.get(missing)}” trong Library dùng chung.` };
    return { library };
  } catch {
    if (forSearch) return { reason: 'Chưa lấy được danh sách địa điểm mới nhất. Bạn thử lại nhé.' };
    return { reason: 'Chưa đọc được Library dùng chung để xác minh các địa điểm trong phương án.' };
  }
}
export const places = libraryPlaces;
// Fictional times and tickets for testing. Venue names refer to existing Library entries.
const historicalSessions = applyLibraryUpdates([
  { id: 'hoa-nhac-20261218-1730', name: 'Hòa nhạc cuối tuần', date: '2026-12-18', starts: '17:30', ends: '19:00', placeId: 'nha-hat-lon', price: 120_000 },
  { id: 'hoa-nhac-20261218-1930', name: 'Hòa nhạc cuối tuần', date: '2026-12-18', starts: '19:30', ends: '21:00', placeId: 'nha-hat-lon', price: 180_000 },
  { id: 'ky-uc-pho-20261219-1600', name: 'Ký ức phố cổ', date: '2026-12-19', starts: '16:00', ends: '17:00', placeId: 'ma-may', price: 0 },
  { id: 'dem-nghe-thuat-20261219-2330', name: 'Đêm nghệ thuật', date: '2026-12-19', starts: '23:30', endDate: '2026-12-20', ends: '00:30', placeId: 'nha-hat-lon' },
], sourcedSessions);
export const eventSessions = historicalSessions.filter(({ id, placeId }) =>
  usesTestLibrary || Object.hasOwn(sourcedSessions, id) && isDiscoverablePlace(placeId));
export const eventSessionById = Object.fromEntries(historicalSessions.map((session) => [session.id, session]));
export const periodById = Object.fromEntries(periods.map((period) => [period.id, period]));

// Liên kết demo dựa trên tên, nhóm hoặc vibe đã có của địa điểm.
export const experiences = [
  { id: 'pho', name: 'Phở', kind: 'Món ăn', icon: 'food', placeIds: ['pho-gia-truyen'] },
  { id: 'kem', name: 'Kem', kind: 'Món ăn', icon: 'food', placeIds: ['trang-tien'] },
  { id: 'uong-ca-phe', name: 'Uống cà phê', kind: 'Hoạt động', icon: 'coffee', placeIds: ['dinh-cafe', 'giang-cafe'] },
  { id: 'dao-pho', name: 'Dạo phố', kind: 'Hoạt động', icon: 'walk', placeIds: ['ho-guom', 'cho-dem'] },
  { id: 'chup-anh', name: 'Chụp ảnh', kind: 'Hoạt động', icon: 'camera', placeIds: ['ho-guom', 'ngoc-son', 'nha-tho', 'ma-may', 'dong-xuan', 'nha-hat-lon'] },
  { id: 'ca-phe-trung', name: 'Cà phê trứng', kind: 'Món ăn', icon: 'coffee', placeIds: [] },
  { id: 'bun-cha', name: 'Bún chả', kind: 'Món ăn', icon: 'food', placeIds: [] },
];

export const experienceById = Object.fromEntries(experiences.map((item) => [item.id, item]));

export function experiencePlaces(experience) {
  const verified = libraryPlaces.filter((place) => place.topicEvidence?.some(({ kind, label }) =>
    kind === 'topic' && topicKey(label) === topicKey(experience.name)));
  return [...new Set([...(usesTestLibrary ? experience.placeIds.map((id) => placeById[id]).filter(Boolean) : []), ...verified])];
}

export function pinZone({lat,lon}, features) {
  const inside = ring => {
    let hit = false;
    for (let i=0,j=ring.length-1; i<ring.length; j=i++) {
      const [x,y]=ring[i], [u,v]=ring[j];
      if ((y>lat)!==(v>lat) && lon < x+(lat-y)*(u-x)/(v-y)) hit=!hit;
    }
    return hit;
  };
  const found=features.filter(f=>f.geometry.coordinates.some(([outer,...holes])=>inside(outer)&&!holes.some(inside)));
  return found.length===1 ? found[0].properties.name : undefined;
}

export function exploreMatch(place, zone, ceiling) {
  if (!place.explore) return !zone && !ceiling;
  if (zone && (place.explore.zone ?? 'other')!==zone) return false;
  if (ceiling?.startsWith('visit-')) {
    return Number.isSafeInteger(place.cost) && place.cost>=0 && place.cost<=Number(ceiling.slice(6));
  }
  const amount=place.ticket?.amount ?? place.explore.reference?.amount;
  return !ceiling || (ceiling==='unknown' ? amount==null : Number.isSafeInteger(amount)&&amount<=Number(ceiling));
}

// Compose preferences only in signed Explore. A missing feature is not a match.
// Use the existing accent folding for both source labels and user input.
const alternatives = {
  green: ['khong gian xanh','nhieu cay xanh'], lake: ['ngam ho','view dep','tam nhin'],
  rooftop: ['rooftop'], study: ['hoc','tu hoc'], friends: ['ban be'],
  vintage: ['co dien'], food: ['an uong'], hoankiem: ['ho hoan kiem'],
};
function exploreRank(place, name) {
  if (!name) return 1;
  const title = topicKey(place.name);
  if (title === name) return 100;
  if (title.includes(name)) return 90;
  if (topicKey([place.address,place.category,place.explore.zone,place.description].join(' ')).includes(name)) return 80;
  const features = place.explore.features ?? [];
  // Longer phrases first so "học tập" cannot leave a dangling "tập".
  const phrases = features.flatMap(({ id, label, kind }) =>
    [topicKey(label), ...(alternatives[id] ?? [])].map(key => ({ key, kind })));
  if (place.icon === 'coffee' && /cà phê/i.test(place.description)) phrases.push({key:'ca phe'});
  if (place.icon === 'food') phrases.push({key:'an uong'});
  let rest = ' ' + name + ' ';
  let score = 0;
  for (const {key,kind} of phrases.sort((a,b)=>b.key.length-a.key.length)) {
    if (!rest.includes(' '+key+' ')) continue;
    rest = rest.replace(' '+key+' ', ' ');
    score += kind === 'suggestion' ? 1 : kind === 'review' ? 2 : 3;
  }
  rest = rest.replace(/\b(dia diem|di choi|trai nghiem|cung|de|khi|uong|co|va|cho|quan|o|ha noi|quanh)\b/g,' ').trim();
  return rest ? 0 : score;
}

export function exploreSearchLinks(place) {
  const query = [place.name,place.address || 'Hà Nội'].join(' ');
  return ['https://www.tiktok.com/search','https://www.threads.com/search'].map((base,i)=>{
    const url = new URL(base);
    url.searchParams.set('q',query);
    return {title:'Tìm trên '+(i ? 'Threads' : 'TikTok'),url:url.href};
  });
}

export function searchLibraryPlaces(query, group, catalog = libraryPlaces) {
  const name = topicKey(query);
  if (catalog.length && catalog.every(p=>p.explore?.features)) {
    return catalog.filter(p=>!group || p.category===group)
      .map(place=>({place,score:exploreRank(place,name)})).filter(r=>r.score>0)
      .sort((a,b)=>b.score-a.score).map(r=>r.place);
  }
  const related = new Set(usesTestLibrary
    ? experiences.filter((item) => topicKey(item.name).includes(name)).flatMap(({ placeIds }) => placeIds) : []);
  return catalog.filter((place) => (!group || place.category === group) &&
    (topicKey(place.name).includes(name) || (place.explore && topicKey([place.address,place.category,place.explore.zone,place.description].join(" ")).includes(name)) || related.has(place.id) ||
      place.topicEvidence?.some(({ label }) => topicKey(label).includes(name) || matchesTopic(name, label))));
}

export function exampleDraft() {
  return {
    startDate: '2026-11-27',
    endDate: '2026-11-29',
    days: {
      '2026-11-27': { morning: { enabled: true, start: '08:00', end: '11:00' } },
      '2026-11-28': { afternoon: { enabled: true, start: '14:00', end: '17:00' } },
    },
    vibes: ['culture', 'cafe'],
    areas: ['lake', 'quarter'],
    mustVisit: ['ngoc-son'],
    budget: '350000',
    transport: 'walk',
    notes: { vibes: '', areas: '', mustVisit: '', budget: '', transport: '' },
  };
}

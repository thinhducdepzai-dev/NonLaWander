import { baseLibraryPlaces, loadLibrary, reviewLibraryBase, usesTestLibrary } from './data.js';
import { fields, isFixture, topicEvidenceNote, validateBatch } from './library-handoff.js';
import { currentPriceEvidence, priceEvidenceFor, hasCoordinates, materializeLibrary, reviewCandidate } from './library-import.js';

const $ = (id) => document.getElementById(id);
const file = $('review-file');
const form = $('review-form');
const rows = $('review-rows');
const publish = $('review-publish');
const reviewUrl = '/api/library/review';
const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const selections = new Map();
let batch;
let busy = false;
let loadId = 0;
let allowed = false;
let entries = [];
const locating = new Set();
const lookupStatus = new Map();

async function reviewRequest(path = '', body) {
  const response = await fetch(reviewUrl + path, {
    cache: 'no-store', signal: AbortSignal.timeout(body ? 12_000 : 3000),
    ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? 'Kho Library dùng chung chưa sẵn sàng.');
  if (result.entries) entries = result.entries;
  return result;
}

function reviewPlaces() {
  return allowed ? materializeLibrary(usesTestLibrary ? baseLibraryPlaces : reviewLibraryBase, entries) : loadLibrary();
}

function refreshPins() {
  renderPendingPins(entries, reviewPlaces());
}

async function locatePlace(place) {
  if (locating.has(place.id) || hasCoordinates(place) || !place.address) return false;
  locating.add(place.id);
  lookupStatus.set(place.id, 'Đang tìm vị trí…');
  refreshPins();
  try {
    const { found } = await reviewRequest('/locate', { libraryId: place.id });
    if (!found) {
      lookupStatus.set(place.id, 'Chờ ghim vị trí · Chưa tìm thấy kết quả khớp tên và địa chỉ.');
    }
    return found;
  } catch {
    lookupStatus.set(place.id, 'Chờ ghim vị trí · Chưa tra được. Bạn có thể thử lại hoặc đặt ghim.');
    return false;
  } finally {
    locating.delete(place.id);
    if (lookupStatus.get(place.id) === 'Đang tìm vị trí…') lookupStatus.delete(place.id);
    refreshPins();
  }
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function externalLink(title, url) {
  const link = element('a', title, 'back-link');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function feedback(message, error = '') {
  $('review-message').textContent = message;
  $('review-error').textContent = error;
  $('review-error').hidden = !error;
}

function syncSelection() {
  $('review-selected').textContent = `Đã chọn ${selections.size}`;
  publish.disabled = busy || !allowed || !selections.size;
}

function sourceInfo({ url, note }) {
  const { hostname, pathname, searchParams } = new URL(url);
  const on = (domain) => hostname === domain || hostname.endsWith('.' + domain);
  const path = pathname.split('/').filter(Boolean);
  const [first = ''] = path;
  const networks = [
    ['TikTok', 'tiktok.com', path[1] === 'video' || path[1] === 'photo' || first === 't' || /^(?:vm|vt)\./.test(hostname), first.startsWith('@') && path.length === 1],
    ['Facebook', 'facebook.com', path.some((part) => ['posts', 'videos', 'reel', 'reels', 'photos'].includes(part))
      || (['watch', 'permalink.php', 'story.php'].includes(first) && (searchParams.has('v') || searchParams.has('story_fbid')))
      || (first === 'share' && ['p', 'v', 'r'].includes(path[1])),
    first === 'profile.php' ? searchParams.has('id') : first === 'people' || (path.length === 1 && !['events', 'groups', 'login', 'share', 'watch', 'pages'].includes(first))],
    ['Instagram', 'instagram.com', ['p', 'reel', 'reels', 'tv'].includes(first) && path.length > 1,
      path.length === 1 && !['accounts', 'explore', 'stories', 'p', 'reel', 'reels', 'tv'].includes(first)],
    ['Threads', on('threads.net') ? 'threads.net' : 'threads.com', path[1] === 'post' || first === 't', first.startsWith('@') && path.length === 1],
  ];
  const [channel, , post, profile] = networks.find(([, domain]) => on(domain)) ?? [];
  const snippet = /chỉ (?:đọc|xem) được (?:tiêu đề|snippet)|chỉ có (?:tiêu đề|trích đoạn)/iu.test(note ?? '');
  const type = post ? 'Bài đăng / video' : profile ? 'Hồ sơ' : 'Nguồn';
  return { label: [channel, type, snippet && 'Chỉ đọc được tiêu đề/snippet'].filter(Boolean).join(' · '),
    rank: post ? Number(snippet) : profile ? 4 : 2 + Number(snippet) };
}

function sourceList(sources, topics = []) {
  const list = element('ul', undefined, 'review-sources');
  const topicSources = new Map();
  for (const { sourceUrl, checkedOn } of topics) {
    if (!sources.some(({ url }) => url === sourceUrl) && !topicSources.has(sourceUrl)) {
      topicSources.set(sourceUrl, { url: sourceUrl, checkedOn, supports: [] });
    }
  }
  const sorted = [...sources, ...topicSources.values()].map((source) => ({ source, ...sourceInfo(source) })).sort((a, b) => a.rank - b.rank);
  const shownTopics = new Set();
  for (const { source, label } of sorted) {
    const item = element('li');
    item.append(element('small', label, 'review-source-label'), externalLink(source.title ?? new URL(source.url).hostname, source.url));
    const coverage = source.supports.map((key) => fields[key]).join(', ');
    if (coverage || source.checkedOn) item.append(element('p',
      [coverage, source.checkedOn && `Đối chiếu ${source.checkedOn}`].filter(Boolean).join(' · '), 'helper'));
    if (source.note) item.append(element('p', source.note, 'review-quote'));
    if (!shownTopics.has(source.url)) {
      for (const fact of topics.filter(({ sourceUrl }) => sourceUrl === source.url)) {
        item.append(element('p', topicEvidenceNote(fact), 'review-quote'));
      }
      shownTopics.add(source.url);
    }
    list.append(item);
  }
  return list;
}

const priceLabel = (amount) => currency.format(amount) + '/người';

function priceLine(label, amount, facts, fallback = '') {
  const line = element('p', '', 'helper');
  line.append(element('strong', label + ' · ' + priceLabel(amount)));
  for (const { title, url, checkedOn } of facts) {
    line.append(' · ', externalLink(title ?? new URL(url).hostname, url));
    if (checkedOn) {
      const date = element('time', checkedOn);
      date.dateTime = checkedOn;
      line.append(' ', date);
    }
  }
  if (!facts.length && fallback) line.append(' · ', fallback);
  return line;
}

function candidateRow(candidate, plan) {
  const row = element('li', undefined, 'review-row');
  const select = document.createElement('input');
  select.type = 'checkbox';
  select.id = `review-candidate-${candidate.id}`;
  const title = element('h3', candidate.name);
  const label = element('label', 'Chọn ' + candidate.name, 'sr-only');
  label.htmlFor = select.id;
  const identity = element('div', undefined, 'review-identity');
  identity.append(title, element('p', [candidate.branch, candidate.address].filter(Boolean).join(' · ') || 'Chưa có địa chỉ', 'helper'));
  const fixture = isFixture(candidate);
  const caption = fixture ? 'Dữ liệu thử · Chỉ xem trước' : plan.action === 'merge' ? 'Bổ sung nguồn'
    : plan.action === 'new' ? 'Ứng viên mới' : 'Cần đối chiếu chi nhánh';
  identity.append(element('strong', caption, 'review-action'));
  if (plan.action === 'merge') identity.append(element('p', `Library · ${plan.places[0].id}`, 'helper'));
  if (!fixture && plan.reason) identity.append(element('p', plan.reason, 'helper'));

  const selectedPlace = () => plan.action === 'merge' ? plan.places[0] : plan.places.find(({ id }) => id === choice?.value);
  function hasPin() {
    const place = selectedPlace();
    return (place && hasCoordinates(place)) || (candidate.coordinates && candidate.sources.some(({ supports }) => supports.includes('coordinates')));
  }
  const pin = element('p', 'Chờ ghim vị trí', 'review-pin');
  identity.append(pin);
  let choice;
  if (!fixture && plan.action === 'choose' && (plan.places.length || plan.allowNew)) {
    const field = element('label', 'Chi nhánh nhận nguồn', 'review-choice');
    choice = document.createElement('select');
    choice.disabled = !allowed;
    choice.add(new Option('Bỏ qua', ''));
    for (const place of plan.places) choice.add(new Option(`${place.name} · ${place.address ?? 'Chưa có địa chỉ'} · ${place.id}`, place.id));
    if (plan.allowNew) choice.add(new Option('Thêm địa điểm tại địa chỉ trong tệp', 'new'));
    choice.addEventListener('change', () => {
      select.disabled = !choice.value || !allowed;
      select.checked = !!choice.value && allowed;
      pin.hidden = !!hasPin();
      renderPrice();
      changeSelection();
    });
    field.append(choice);
    identity.append(field);
  }
  const price = element('div', '', 'review-price');
  const incoming = priceEvidenceFor(candidate);
  const incomingPrice = incoming[0]?.amount;
  let priceSelect;
  function renderPrice() {
    const place = selectedPlace();
    priceSelect = undefined;
    price.replaceChildren();
    if (incomingPrice === undefined || place?.cost == null || incomingPrice === place.cost) {
      if (Object.hasOwn(candidate, 'pricePerPersonVnd')) {
        price.append(priceLine('Giá trong lô', candidate.pricePerPersonVnd, [], incoming.length ? '' : 'Chưa có nguồn hỗ trợ'));
      }
      return;
    }
    const heading = element('strong', 'Xung đột giá', 'review-price-title');
    const current = priceLine('Đang dùng', place.cost, currentPriceEvidence(place),
      place.importedPrice ? 'Cần đối chiếu lại nguồn' : 'Ước tính demo');
    current.id = select.id + '-price-current';
    const proposed = priceLine('Lô mới', incomingPrice, incoming);
    proposed.id = select.id + '-price-incoming';
    price.append(heading, current, proposed);
    if (fixture || !allowed) return;
    const field = element('label', 'Giá dùng để tính lịch', 'review-choice');
    priceSelect = document.createElement('select');
    priceSelect.dataset.priceChoice = '';
    priceSelect.setAttribute('aria-describedby', current.id + ' ' + proposed.id);
    priceSelect.add(new Option('Giữ ' + priceLabel(place.cost), 'keep'));
    priceSelect.add(new Option('Dùng ' + priceLabel(incomingPrice), 'incoming'));
    priceSelect.addEventListener('change', changeSelection);
    field.append(priceSelect);
    price.append(field);
  }
  identity.append(price);
  if (candidate.image) {
    const image = element('p', undefined, 'helper');
    image.append(externalLink('Ảnh tham khảo', candidate.image.referenceUrl));
    if (candidate.image.displayPermission) image.append(' · ', externalLink('Căn cứ quyền dùng ảnh', candidate.image.displayPermission.evidenceUrl));
    identity.append(image);
  }

  pin.hidden = fixture || !!hasPin();
  select.disabled = !allowed || fixture || plan.action === 'choose';
  const changeSelection = () => {
    const priceChoice = priceSelect?.value === 'incoming' ? { current: selectedPlace().cost, incoming: incomingPrice } : undefined;
    if (select.checked) selections.set(candidate.id, [choice?.value ?? (plan.action === 'new' ? 'new' : 'auto'), priceChoice]);
    else selections.delete(candidate.id);
    syncSelection();
  };
  select.addEventListener('change', changeSelection);
  renderPrice();
  const selectable = element('div', undefined, 'review-checkbox');
  selectable.append(select, label);
  row.append(selectable, identity, sourceList(candidate.sources, candidate.topicEvidence));
  return row;
}

function renderPendingPins(entries, places) {
  const ids = new Set(entries.map(({ libraryId }) => libraryId));
  const pending = places.filter((place) => ids.has(place.id));
  $('review-pending-pins').hidden = !pending.length;
  $('review-pins').replaceChildren(...pending.map((place) => {
    const item = element('li');
    const link = element('a', place.name, 'back-link');
    link.href = `/#library/${place.id}`;
    item.append(link);
    if (place.address) item.append(' · ', place.address);
    const edit = element('button', hasCoordinates(place) ? 'Chỉnh ghim' : 'Đặt ghim');
    edit.type = 'button';
    edit.className = 'text-button';
    edit.disabled = !allowed;
    edit.onclick = () => openPin(place);
    const actions = element('div', '', 'review-pin-actions');
    if (!hasCoordinates(place) && place.address) {
      const find = element('button', 'Tìm vị trí', 'text-button');
      find.type = 'button';
      find.disabled = !allowed || locating.has(place.id);
      find.onclick = async () => {
        const found = await locatePlace(place);
        if (found) feedback('Đã tìm và lưu vị trí cho ' + place.name + '.');
        if (document.activeElement === document.body) {
          const row = Array.from($('review-pins').children).find((entry) => entry.dataset.placeId === place.id);
          row?.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
        }
      };
      actions.append(find);
    }
    actions.append(edit);
    item.dataset.placeId = place.id;
    item.append(actions);
    if (!hasCoordinates(place)) {
      item.append(element('p', lookupStatus.get(place.id) || 'Chờ ghim vị trí', 'review-pin'));
    }
    return item;
  }));
}

function render() {
  const places = reviewPlaces();
  renderPendingPins(entries, places);
  rows.replaceChildren(...batch.candidates.map((candidate) => candidateRow(candidate, reviewCandidate(candidate, places, entries))));
  $('review-total').textContent = `${batch.candidates.length} ứng viên`;
  form.hidden = false;
  syncSelection();
}

async function refreshAccess() {
  const googleStatus = fetch('/auth/google/status', { signal: AbortSignal.timeout(3000) })
    .then((response) => response.ok ? response.json() : null).catch(() => null);
  try {
    const [access, google] = await Promise.all([reviewRequest(), googleStatus]);
    allowed = access.canApprove === true;
    $('review-login').hidden = !google?.enabled || !!google.googleSubject;
    $('review-logout').hidden = !google?.googleSubject;
    $('review-google-sub').textContent = google?.googleSubject ?? '';
    $('review-access').textContent = allowed ? 'Chọn tệp library-handoff-v1.json để xem trước.'
      : google?.googleSubject ? 'Chỉ xem trước. Tài khoản chưa có quyền duyệt.'
        : 'Chỉ xem trước. Cần phiên có quyền duyệt để lưu.';
  } catch {
    allowed = false;
    $('review-access').textContent = 'Chưa kiểm tra được quyền duyệt. Bạn vẫn có thể xem trước tệp.';
  }
  if (!allowed) entries = [];
  $('review-actions').hidden = !allowed;
}

await refreshAccess();
refreshPins();
file.disabled = false;
const pageUrl = new URL(location.href);
if (pageUrl.searchParams.get('google') === 'error') {
  feedback('', 'Đăng nhập Google chưa thành công. Bạn có thể thử lại.');
  pageUrl.searchParams.delete('google');
  history.replaceState(history.state, '', pageUrl);
}

file.addEventListener('change', async () => {
  const version = ++loadId;
  const [selected] = file.files;
  batch = undefined;
  selections.clear();
  form.hidden = true;
  feedback(selected ? 'Đang đọc tệp…' : '');
  if (!selected) return;
  try {
    const parsed = JSON.parse((await selected.text()).replace(/^\uFEFF/, ''));
    validateBatch(parsed);
    await refreshAccess();
    if (version !== loadId) return;
    batch = parsed;
    render();
    feedback(parsed.candidates.length ? '' : 'Tệp này chưa có ứng viên.');
  } catch (error) {
    if (version === loadId) feedback('', error.message);
  }
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!allowed || !batch || busy || !selections.size) return;
  const chosen = [...selections].map(([id, [selection, priceChoice]]) => [id, selection, priceChoice]);
  busy = true;
  file.disabled = true;
  syncSelection();
  try {
    const { approved } = await reviewRequest('', { batch, selections: chosen });
    const ids = new Set(approved.map(({ libraryId }) => libraryId));
    const places = reviewPlaces();
    const toLocate = places.filter((place) => ids.has(place.id) && !hasCoordinates(place) && place.address);
    selections.clear();
    render();
    if (toLocate.length) feedback(`Đã duyệt ${approved.length} mục. Đang tìm vị trí cho ${toLocate.length} mục…`);
    for (const place of toLocate) await locatePlace(place);
    const current = reviewPlaces();
    const waiting = current.filter((place) => ids.has(place.id) && !hasCoordinates(place)).length;
    render();
    feedback(`Đã duyệt ${approved.length} mục.${waiting ? ` ${waiting} mục chờ ghim vị trí.` : ''}`);
  } catch (error) {
    await refreshAccess();
    selections.clear();
    render();
    feedback('', error.message);
  } finally {
    busy = false;
    file.disabled = false;
    syncSelection();
  }
});

const dialog = $('pin-editor');
const pinForm = $('pin-form');
let targetPlace;
let map;
function openPin(place) {
  targetPlace = place;
  $('pin-name').textContent = place.name;
  $('pin-address').textContent = place.address ?? '';
  $('pin-error').textContent = '';
  pinForm.elements.lat.value = place.lat ?? '';
  pinForm.elements.lon.value = place.lon ?? '';
  dialog.showModal();
  import('/vendor/leaflet.js').then(L => {
    if (!dialog.open || targetPlace !== place || map) return;
    const point = hasCoordinates(place) ? [place.lat, place.lon] : [21.027, 105.849];
    map = L.map('pin-map').setView(point, 16);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(map);
    let marker;
    function draw() {
      marker?.remove();
      const lat = pinForm.elements.lat.valueAsNumber, lon = pinForm.elements.lon.valueAsNumber;
      if (pinForm.checkValidity() && Number.isFinite(lat) && Number.isFinite(lon)) {
        marker = L.circleMarker([lat, lon], { radius: 8, color: '#175545' }).addTo(map);
        map.panTo([lat, lon]);
      }
    }
    draw();
    pinForm.onchange = draw;
    map.on('click', ({ latlng }) => {
      pinForm.elements.lat.value = latlng.lat.toFixed(6);
      pinForm.elements.lon.value = latlng.lng.toFixed(6);
      draw();
    });
  }).catch(() => { $('pin-error').textContent = 'Có thể nhập tọa độ trực tiếp khi bản đồ chưa tải được.'; });
}
$('pin-cancel').onclick = () => dialog.close();
dialog.onclose = () => { map?.remove(); map = undefined; pinForm.onchange = null; };
pinForm.onsubmit = async event => {
  event.preventDefault();
  if (!allowed) return;
  const id = targetPlace.id, lat = pinForm.elements.lat.valueAsNumber, lon = pinForm.elements.lon.valueAsNumber;
  try {
    await reviewRequest('/pin', { libraryId: id, lat, lon });
    dialog.close();
    refreshPins();
    feedback('Đã lưu vị trí vào Library.');
  } catch (error) { $('pin-error').textContent = error.message; }
};

import { fieldEvidence, fields, isFixture, isPriceEvidence, isVnd, sameBranchAddress, suggestMatch, topicEvidenceNote, validateBatch } from './library-handoff.js';
import { mergeTopicEvidence } from './library-topics.js';

export const libraryStorageKey = 'nonla-wander-library-v1';
export const isLocalLibrary = (hostname) => ['localhost', '127.0.0.1', '[::1]'].includes(hostname);
export const hasCoordinates = ({ lat, lon }) => Number.isFinite(lat) && Number.isFinite(lon);

export function readLibrary(storage) {
  const stored = storage?.getItem(libraryStorageKey);
  if (!stored) return [];
  const { version, entries } = JSON.parse(stored);
  if (version !== 1 || !Array.isArray(entries) || entries.some((entry) => !entry || typeof entry.libraryId !== 'string'
    || !/^[a-z0-9-]+$/.test(entry.libraryId))) throw new Error('Dữ liệu Library cục bộ không hợp lệ.');
  validateBatch({ version, candidates: entries.map(({ candidate }) => candidate) });
  if (entries.some(({ candidate }) => isFixture(candidate))) throw new Error('Library cục bộ chứa mục dữ liệu thử.');
  if (entries.some(({ priceEvidence, activePrice }) =>
    (priceEvidence !== undefined && (!Array.isArray(priceEvidence) || !priceEvidence.every(isPriceEvidence))) ||
    (activePrice !== undefined && !isVnd(activePrice)))) throw new Error('Dữ liệu giá Library cục bộ không hợp lệ.');
  return entries;
}

export function sourceKey(value) {
  const url = new URL(value);
  for (const key of [...url.searchParams.keys()]) {
    if (/^(?:utm_|fbclid$|gclid$)/i.test(key)) url.searchParams.delete(key);
  }
  return url.href;
}

const priceField = 'pricePerPersonVnd';
const supportsPrice = ({ supports }) => supports?.includes(priceField);

function withoutPriceSupport(source) {
  return supportsPrice(source) ? { ...source, supports: source.supports.filter((key) => key !== priceField) } : source;
}

export function priceEvidenceFor(candidate) {
  return mergePriceEvidence(candidate.sources.filter(supportsPrice).map(({ url, title, checkedOn, note }) =>
    ({ amount: candidate[priceField], url, ...(title && { title }), ...(checkedOn && { checkedOn }), ...(note && { note }) })));
}

export function currentPriceEvidence(place) {
  return (place.priceEvidence ?? []).filter(({ amount }) => amount === place.cost);
}

function mergePriceEvidence(facts) {
  const byAmountAndUrl = new Map();
  for (const fact of facts) {
    const key = JSON.stringify([fact.amount, sourceKey(fact.url)]);
    const prior = byAmountAndUrl.get(key);
    if (!prior || (fact.checkedOn ?? '') > (prior.checkedOn ?? '')) byAmountAndUrl.set(key, fact);
  }
  return [...byAmountAndUrl.values()];
}

function mergeSources(sources) {
  const unique = new Map();
  for (const source of sources) {
    const key = sourceKey(source.url);
    if (!unique.has(key)) unique.set(key, { ...source });
    else {
      const saved = unique.get(key);
      saved.title ??= source.title;
      if (source.checkedOn && (!saved.checkedOn || source.checkedOn > saved.checkedOn)) saved.checkedOn = source.checkedOn;
      if (source.note && !saved.note?.includes(source.note)) saved.note = [saved.note, source.note].filter(Boolean).join(' · ');
      if (source.coverage && !saved.coverage?.includes(source.coverage)) saved.coverage = [saved.coverage, source.coverage].filter(Boolean).join(' · ');
      if (source.supports) saved.supports = [...new Set([...(saved.supports ?? []), ...source.supports])];
    }
  }
  return [...unique.values()];
}

function locatedPinIsValid(pin) {
  return pin && hasCoordinates(pin) && Math.abs(pin.lat) <= 90 && Math.abs(pin.lon) <= 180 &&
    typeof pin.url === 'string' && /^https:\/\/www\.openstreetmap\.org\/(?:node|way|relation)\/[1-9]\d*$/.test(pin.url);
}

export function materializeLibrary(base, entries) {
  const result = new Map(base.map((place) => [place.id, place]));
  for (const { libraryId, candidate, priceEvidence } of entries) {
    const evidence = fieldEvidence(candidate);
    const place = { ...(result.get(libraryId) ?? {
      id: libraryId, name: candidate.name, category: 'Địa điểm', icon: 'landmark', duration: 45, durationEstimated: true, vibes: [],
    }) };
    if (evidence.address.length) place.address ??= candidate.address;
    if (evidence.branch.length) place.branch ??= candidate.branch;
    if (place.cost == null && evidence.pricePerPersonVnd.length) {
      place.cost = candidate.pricePerPersonVnd;
      place.importedPrice = true;
    }
    if (!hasCoordinates(place) && evidence.coordinates.length) Object.assign(place, { lat: candidate.coordinates.lat, lon: candidate.coordinates.lon });
    const priceSources = (priceEvidence ?? []).map(({ url, title }) => ({ url, title }));
    place.sources = mergeSources([...(place.sources ?? []), ...candidate.sources.map(withoutPriceSupport), ...priceSources]);
    if (priceEvidence?.length) place.priceEvidence = mergePriceEvidence([...(place.priceEvidence ?? []), ...priceEvidence]);
    if (candidate.topicEvidence?.length && sameBranchAddress(place.address, candidate.address)) {
      place.topicEvidence = mergeTopicEvidence([...(place.topicEvidence ?? []), ...candidate.topicEvidence]);
      place.sources = mergeSources([...place.sources, ...candidate.topicEvidence.map((fact) => ({
        url: fact.sourceUrl, checkedOn: fact.checkedOn, coverage: topicEvidenceNote(fact),
      }))]);
    }
    result.set(libraryId, place);
  }
  for(const {libraryId,candidate,approvedBy,sandboxEvidence:facts} of entries){
    if(approvedBy!=='discovery:d11:sandbox'||!candidate.id.startsWith('pilot:d11:')||!facts?.length)continue;
    const place=result.get(libraryId);
    place.sandboxEvidence=facts;
    const find=k=>facts.find(f=>f.field===k);
    place.unverified=['hours','price','coordinates','event','date','time','duration','status'].filter(k=>!find(k));
    if(find('hours')){
      const [start,end]=find('hours').value.split('-');
      place.hours=[{start,end}];
    }
    if(find('price')?.ticket)place.ticket=find('price').ticket;
    place.performances=facts.filter(f=>f.occurrence);
    place.sources=mergeSources([...place.sources,...facts.flatMap(f=>[
      {url:f.url,note:f.attribution,checkedOn:f.verifiedAt.slice(0,10)},
      {url:f.checks.operator,coverage:'Đối chiếu với đơn vị quản lý'},
      {url:f.checks.control,coverage:'Đối chiếu chi nhánh'},
      {url:f.checks.entity,coverage:'Wikidata · CC0'}
    ])]);
  }
  for (const { libraryId, activePrice } of entries) {
    if (activePrice === undefined) continue;
    const place = result.get(libraryId);
    if (place.cost !== activePrice) {
      place.cost = activePrice;
      place.importedPrice = true;
    }
  }
  const manuallyPinnedIds = new Set(entries.filter(({ reviewedPin }) => reviewedPin && hasCoordinates(reviewedPin))
    .map(({ libraryId }) => libraryId));
  for (const { libraryId, locatedPin } of entries) {
    const place = result.get(libraryId);
    if (!hasCoordinates(place) && !manuallyPinnedIds.has(libraryId) && locatedPinIsValid(locatedPin)) {
      Object.assign(place, { lat: locatedPin.lat, lon: locatedPin.lon });
      place.sources = mergeSources([...place.sources, { url: locatedPin.url,
        title: 'OpenStreetMap contributors', coverage: 'Vị trí tra theo tên và địa chỉ' }]);
    }
  }
  for (const { libraryId, reviewedPin } of entries) {
    if (reviewedPin && hasCoordinates(reviewedPin)) {
      Object.assign(result.get(libraryId), { lat: reviewedPin.lat, lon: reviewedPin.lon });
    }
  }
  return [...result.values()];
}

export function reviewCandidate(candidate, places, entries) {
  const saved = entries.find((entry) => entry.candidate.id === candidate.id);
  const existing = saved && places.find((place) => place.id === saved.libraryId);
  if (existing) return { action: 'merge', places: [existing], reason: 'Ứng viên đã được duyệt vào chi nhánh này.' };

  const evidence = fieldEvidence(candidate);
  const match = suggestMatch(candidate, evidence, places);
  if (match.review === 'Có thể khớp ID') return { ...match, action: 'merge' };
  if (match.review === 'Ứng viên mới') return { ...match, action: 'new' };
  return { ...match, action: 'choose', allowNew: !!(evidence.name.length && evidence.address.length && !match.exactCount) };
}

function newLibraryId(candidate, places) {
  const stem = `discovery-${candidate.id.replace(/[^a-z0-9]/g, '-')}`;
  const ids = new Set(places.map((place) => place.id));
  let id = stem;
  for (let suffix = 2; ids.has(id); suffix += 1) id = `${stem}-${suffix}`;
  return id;
}

function mergeCandidate(prior, candidate) {
  if (!prior) return { ...candidate, sources: mergeSources(candidate.sources) };
  const current = { ...prior, ...candidate };
  const originalEvidence = fieldEvidence(prior);
  const newEvidence = fieldEvidence(candidate);
  for (const key of Object.keys(fields)) {
    if (originalEvidence[key].length || (!newEvidence[key].length && Object.hasOwn(prior, key))) current[key] = prior[key];
  }
  const sources = current[priceField] === candidate[priceField]
    ? candidate.sources
    : candidate.sources.map(withoutPriceSupport).filter(({ supports }) => supports.length);
  current.sources = mergeSources([...prior.sources, ...sources]);
  if (prior.topicEvidence?.length || candidate.topicEvidence?.length) {
    current.topicEvidence = mergeTopicEvidence([...(prior.topicEvidence ?? []), ...(candidate.topicEvidence ?? [])]);
  }
  return current;
}

export function approveLibrary(storage, base, batch, selections, { reviewerId = 'local-admin' } = {}) {
  validateBatch(batch);
  const candidates = new Map(batch.candidates.map((candidate) => [candidate.id, candidate]));
  const entries = readLibrary(storage);
  const approved = [];
  let places = materializeLibrary(base, entries);
  for (const [id, selection, priceChoice] of selections) {
    const candidate = candidates.get(id);
    if (!candidate) throw new Error('Ứng viên đã chọn không thuộc tệp hiện tại.');
    if (isFixture(candidate)) throw new Error('Dữ liệu thử chỉ được xem trước, không thể thêm vào Library.');
    const plan = reviewCandidate(candidate, places, entries);
    let libraryId;
    if (plan.action === 'merge' && (selection === 'auto' || selection === 'new' || selection === plan.places[0].id)) {
      libraryId = plan.places[0].id;
    } else if ((plan.action === 'new' && ['auto', 'new'].includes(selection)) || (plan.allowNew && selection === 'new')) {
      libraryId = newLibraryId(candidate, places);
    } else if (plan.action === 'choose' && plan.places.some((place) => place.id === selection)) {
      libraryId = selection;
    } else {
      throw new Error(`Hãy kiểm tra lại chi nhánh đã chọn cho ${candidate.name}.`);
    }
    const existing = places.find(({ id }) => id === libraryId);
    const existingAddress = existing?.address;
    if (candidate.topicEvidence?.length && existingAddress && !sameBranchAddress(existingAddress, candidate.address)) {
      throw new Error(`Địa chỉ có bằng chứng món hoặc vibe không khớp với chi nhánh đã chọn cho ${candidate.name}.`);
    }
    const incomingPrices = priceEvidenceFor(candidate);
    if (incomingPrices.length && existingAddress && candidate.address && !sameBranchAddress(existingAddress, candidate.address)) {
      throw new Error(`Địa chỉ trên lô giá không khớp với chi nhánh đã chọn cho ${candidate.name}.`);
    }
    if (existingAddress && fieldEvidence(candidate).address.length && !sameBranchAddress(existingAddress, candidate.address)) {
      throw new Error(`Địa chỉ từ nguồn không khớp với chi nhánh đã chọn cho ${candidate.name}.`);
    }
    const incomingPrice = incomingPrices[0]?.amount;
    if (priceChoice && (incomingPrice === undefined || existing?.cost == null ||
        priceChoice.current !== existing.cost || priceChoice.incoming !== incomingPrice)) {
      throw new Error(`Giá của ${candidate.name} vừa thay đổi. Hãy mở lại tệp để đối chiếu rồi chọn giá.`);
    }
    const index = entries.findIndex((entry) => entry.candidate.id === id);
    const entry = { ...entries[index], libraryId, approvedBy: entries[index]?.approvedBy ?? reviewerId, candidate: mergeCandidate(entries[index]?.candidate, candidate) };
    if (incomingPrices.length) entry.priceEvidence = mergePriceEvidence([...(entry.priceEvidence ?? []), ...incomingPrices]);
    if (index >= 0) entries[index] = entry;
    else entries.push(entry);
    if (incomingPrice !== undefined) {
      const first = entries.find((entry) => entry.libraryId === libraryId);
      first.activePrice = priceChoice ? incomingPrice : existing?.cost ?? incomingPrice;
    }
    places = materializeLibrary(base, entries);
    approved.push({ candidateId: id, libraryId });
  }
  if (approved.length) storage.setItem(libraryStorageKey, JSON.stringify({ version: 1, entries }));
  return approved;
}

export function saveReviewedPin(storage, libraryId, lat, lon, { reviewerId = 'local-admin', reviewedAt = new Date().toISOString() } = {}) {
  if (!Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lon) || Math.abs(lon) > 180)
    throw new Error('Tọa độ ngoài phạm vi bản đồ.');
  const entries = readLibrary(storage);
  const target = entries.find(entry => entry.libraryId === libraryId);
  if (!target) throw new Error('Địa điểm chưa được duyệt.');
  target.reviewedPin = { lat, lon, reviewedBy: reviewerId, reviewedAt };
  storage.setItem(libraryStorageKey, JSON.stringify({ version: 1, entries }));
}

export function saveLocatedPin(storage, base, place, point) {
  if (!locatedPinIsValid(point)) return false;
  const entries = readLibrary(storage);
  const target = entries.find(({ libraryId }) => libraryId === place.id);
  const current = materializeLibrary(base, entries).find(({ id }) => id === place.id);
  if (!target || !current || hasCoordinates(current) || current.name !== place.name || current.address !== place.address) {
    return false;
  }
  target.locatedPin = { lat: point.lat, lon: point.lon, url: point.url };
  storage.setItem(libraryStorageKey, JSON.stringify({ version: 1, entries }));
  return true;
}

export function topicKey(value) {
  return (value ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\bcafe\b/gu, 'ca phe');
}

export function matchesTopic(label, query) {
  const key = topicKey(query);
  return Boolean(key && ` ${topicKey(label)} `.includes(` ${key} `));
}

export function topicEvidenceFor(place, request, kind) {
  return (place?.topicEvidence ?? []).filter((fact) => (!kind || fact.kind === kind) && matchesTopic(request, fact.label));
}

export function mergeTopicEvidence(facts) {
  const unique = new Map();
  for (const fact of facts) {
    const key = JSON.stringify([fact.kind, topicKey(fact.label), fact.sourceUrl, fact.basis]);
    const previous = unique.get(key);
    if (!previous || (fact.checkedOn ?? '') >= (previous.checkedOn ?? '')) unique.set(key, fact);
  }
  return [...unique.values()];
}

export const topicBasisLabels = {
  offer: 'Nguồn xác nhận tại chi nhánh',
  review: 'Review nhắc tại chi nhánh',
  roundup: 'Bài tổng hợp có mục riêng cho chi nhánh',
  description: 'Mô tả không gian tại chi nhánh',
};

// Ignore presentation fields while retaining branch, evidence, opening and pricing data.
export function placeDecision(place) {
  if (!place) return null;
  const { image, thumbnail, ...decision } = place;
  return JSON.stringify(decision, (_, value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]));
  });
}

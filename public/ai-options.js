import { isTopicEvidence } from './library-handoff.js';
import { topicBasisLabels } from './library-topics.js';

export const candidateLimit = 8;

export function optionReason(candidates, facts = []) {
  return candidates.map(({ id, name, evidence, duration, topicEvidence }) => {
    const cited = facts.filter((fact) => fact.id === id).map((fact) => fact.evidence);
    const known = topicEvidence?.length ? topicEvidence.map(({ label }) => label)
      : cited.length ? cited : evidence.filter((entry) => entry !== 'Địa điểm').slice(0, 2);
    const detail = known.length ? known.join(', ') : duration ? `thời lượng gợi ý ${duration} phút` : 'có trong Library';
    return `${name} · ${detail}.`;
  }).join(' ');
}

export function optionCitations(candidates) {
  return candidates.flatMap(({ name, topicEvidence = [] }) => topicEvidence.map((fact) => ({ ...fact, name })));
}

export function appendTopicCitations(parent, citations) {
  if (!Array.isArray(citations)) return;
  for (const { name, label, basis, sourceUrl } of citations.filter(isTopicEvidence)) {
    const link = document.createElement('a');
    link.className = 'back-link';
    link.href = sourceUrl;
    link.textContent = [typeof name === 'string' && name, label, topicBasisLabels[basis]].filter(Boolean).join(' · ');
    parent.append(' ', link);
  }
}

export const optionLimits = (count) => ({ minItems: Math.min(2, count), maxItems: Math.min(3, count) });

export function validateOptions(value, candidates) {
  const allowed = new Map(candidates.map((candidate) => [candidate.id, candidate]));
  const { minItems, maxItems } = optionLimits(allowed.size);
  if (!Array.isArray(value?.options)) return { reason: 'options-shape' };
  if (!minItems || value.options.length < minItems || value.options.length > maxItems) return { reason: 'options-count' };
  const unique = new Set();
  const options = [];
  for (const option of value.options) {
    const ids = option?.ids;
    if (!Array.isArray(ids) || !ids.length || ids.length > 3 || !ids.every((id) => typeof id === 'string')) {
      return { reason: 'option-ids-shape' };
    }
    if (!ids.every((id) => allowed.has(id))) return { reason: 'candidate-id' };
    if (new Set(ids).size !== ids.length) return { reason: 'candidate-duplicate' };
    const key = JSON.stringify(ids.toSorted());
    if (unique.has(key)) return { reason: 'options-duplicate' };
    unique.add(key);
    // Reasons cite exact Library facts for the selected ID. Free text and invalid citations
    // do not invalidate the schedule option or reach the UI.
    const cited = option.facts;
    const facts = Array.isArray(cited) && cited.length <= 3 && cited.every((fact) =>
      ids.includes(fact?.id) && allowed.get(fact.id).evidence.includes(fact.evidence))
      ? cited.map(({ id, evidence }) => ({ id, evidence })) : [];
    const selected = ids.map((id) => allowed.get(id));
    const citations = optionCitations(selected);
    options.push({ ids, facts, reason: optionReason(selected, facts), ...(citations.length && { citations }) });
  }
  return { options };
}

export function checkedOptions(value, candidates) {
  return validateOptions(value, candidates).options ?? null;
}

export function createAiClient(fetcher = globalThis.fetch) {
  let mode;
  let checking;
  let previewOnly = false;
  let intake = false;
  return {
    get intake() { return intake; },
    get previewOnly() { return previewOnly; },
    get availability() { return { mode, checking: Boolean(checking) }; },
    available({ retry = false } = {}) {
      if (checking) return checking;
      if (!retry && mode !== undefined) return Promise.resolve(mode);
      checking = Promise.resolve()
        .then(() => fetcher('/api/wander-ai/status', { cache: 'no-store' }))
        .then((response) => response.ok ? response.json() : null)
        .then((result) => {
          intake = result?.intake === true;
          previewOnly = result?.previewOnly === true;
          return ['mock', 'openai'].includes(result?.mode) ? result.mode : null;
        })
        .catch(() => null)
        .then((result) => { mode = result; return mode; })
        .finally(() => { checking = undefined; });
      return checking;
    },
    async options(input) {
      try {
        const response = await fetcher('/api/wander-ai/options', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
        });
        const data = await response.json();
        if (input.task === 'intent' || input.task === 'intake') return response.ok && data?.intent ? data :
          { code: data?.code ?? 'provider', reason: data?.reason, usage: data?.usage };
        const options = response.ok && checkedOptions(data, input.candidates);
        const usage = input.agent && data?.usage ? { usage: data.usage } : {};
        if (options) return { options, ...usage };
        const notice = data?.reason === 'output-token-limit' ? 'AI đã hết token đầu ra. Đang dùng luật cục bộ.'
          : data?.code === 'budget' ? 'Đã chạm trần chi phí AI. Đang dùng luật cục bộ.'
            : data?.code === 'attempt-limit' ? 'Đã hết lượt AI của pilot. Đang dùng luật cục bộ.'
              : data?.code === 'agent-turn' ? 'Đã hết lượt model cho lần xử lý này. Đang dùng luật cục bộ.'
                : 'AI chưa trả được phương án hợp lệ. Đang dùng luật cục bộ.';
        return { notice, ...(input.agent && { code: data?.code }), ...usage };
      } catch {
        return { notice: 'Không kết nối được AI. Đang dùng luật cục bộ.' };
      }
    },
  };
}

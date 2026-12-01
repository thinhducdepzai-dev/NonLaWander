export const candidateLimit = 8;

export function optionReason(candidates, facts = []) {
  return candidates.map(({ id, name, evidence, duration }) => {
    const cited = facts.filter((fact) => fact.id === id).map((fact) => fact.evidence);
    const known = cited.length ? cited : evidence.filter((entry) => entry !== 'Địa điểm').slice(0, 2);
    const detail = known.length ? known.join(', ') : duration ? `thời lượng gợi ý ${duration} phút` : 'có trong Library';
    return `${name} · ${detail}.`;
  }).join(' ');
}

export function checkedOptions(value, candidates) {
  const allowed = new Map(candidates.map((candidate) => [candidate.id, candidate]));
  const count = Math.min(2, allowed.size);
  if (!count || !Array.isArray(value?.options) || value.options.length < count ||
      value.options.length > Math.min(3, allowed.size)) return null;
  const unique = new Set();
  const options = [];
  for (const option of value.options) {
    const ids = option?.ids;
    if (!Array.isArray(ids) || !ids.length || ids.length > 3 || new Set(ids).size !== ids.length ||
        !ids.every((id) => allowed.has(id))) return null;
    const key = JSON.stringify(ids.toSorted());
    if (unique.has(key)) return null;
    unique.add(key);
    // Reasons cite exact Library facts for the selected ID. Free text and invalid citations
    // do not invalidate the schedule option or reach the UI.
    const cited = option.facts;
    const facts = Array.isArray(cited) && cited.length <= 3 && cited.every((fact) =>
      ids.includes(fact?.id) && allowed.get(fact.id).evidence.includes(fact.evidence))
      ? cited.map(({ id, evidence }) => ({ id, evidence })) : [];
    options.push({ ids, facts, reason: optionReason(ids.map((id) => allowed.get(id)), facts) });
  }
  return options;
}

export function createAiClient(fetcher = globalThis.fetch) {
  let capability;
  return {
    available() {
      capability ??= fetcher('/api/wander-ai/status', { cache: 'no-store' })
        .then((response) => response.ok ? response.json() : null)
        .then((result) => ['mock', 'openai'].includes(result?.mode) ? result.mode : null)
        .catch(() => null);
      return capability;
    },
    async options(input) {
      try {
        const response = await fetcher('/api/wander-ai/options', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
        });
        const data = await response.json();
        const options = response.ok && checkedOptions(data, input.candidates);
        if (options) return { options };
        return { notice: data?.code === 'budget' ? 'Đã chạm trần chi phí AI. Đang dùng luật cục bộ.'
          : 'AI chưa trả được phương án hợp lệ. Đang dùng luật cục bộ.' };
      } catch {
        return { notice: 'Không kết nối được AI. Đang dùng luật cục bộ.' };
      }
    },
  };
}

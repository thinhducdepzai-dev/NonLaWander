// The runtime supplies only the implementations it can run. Keep the same records for a future backend.
export const chatModelConfiguration = {
  defaultId: 'local-demo',
  models: [
    { id: 'local-demo', label: 'Demo cục bộ', provider: 'demo' },
    { id: 'wander-mock', label: 'AI giả lập', provider: 'mock' },
    { id: 'wander-openai', label: 'OpenAI', provider: 'openai' },
  ],
};

export function availableChatModels(providers, config = chatModelConfiguration) {
  return config.models.filter(({ provider }) => Object.hasOwn(providers, provider));
}

export function activeChatModel(models, savedId, config = chatModelConfiguration) {
  return models.find(({ id }) => id === savedId) ?? models.find(({ id }) => id === config.defaultId) ?? models[0];
}

export function chatReasoningEffort(savedEffort) {
  return ['low', 'medium', 'high'].includes(savedEffort) ? savedEffort : 'medium';
}

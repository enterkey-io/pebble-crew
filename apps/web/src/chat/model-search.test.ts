import { describe, expect, it } from 'vitest';
import { searchModels, searchProviders } from './model-search';

const providers = [
  { id: 'ollama-cloud', name: 'Ollama Cloud', models: ['kimi-k2:1t-cloud', 'glm-4.6:cloud'] },
  { id: 'openrouter', name: 'OpenRouter', models: ['moonshotai/kimi-k2', 'openai/gpt-5'] },
  { id: 'anthropic', name: 'Anthropic', models: ['claude-sonnet-5-5'] },
];

describe('model picker search', () => {
  it('finds models across every provider, ignoring the separators in model ids', () => {
    expect(searchModels(providers, 'kimi k2')).toEqual([
      { provider: providers[0], models: ['kimi-k2:1t-cloud'] },
      { provider: providers[1], models: ['moonshotai/kimi-k2'] },
    ]);
    expect(searchModels(providers, 'Kimi-K2-1T')).toEqual([
      { provider: providers[0], models: ['kimi-k2:1t-cloud'] },
    ]);
  });

  it('narrows by provider name and never matches scattered letters', () => {
    expect(searchModels(providers, 'openrouter kimi')).toEqual([
      { provider: providers[1], models: ['moonshotai/kimi-k2'] },
    ]);
    expect(searchModels(providers, 'kmi')).toEqual([]);
    expect(searchProviders(providers, 'cloud')).toEqual([providers[0]]);
  });
});

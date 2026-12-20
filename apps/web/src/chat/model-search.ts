import type { ModelProvider } from './model-groups';

/** Lowercase, and treat the separators model ids use (`-_:/.`) as spaces. */
const normalize = (value: string) =>
  value
    .toLowerCase()
    .replace(/[-_:/.\s]+/g, ' ')
    .trim();

/** The query's words; empty when there is nothing to search for. */
export function searchTerms(query: string): string[] {
  const text = normalize(query);
  return text ? text.split(' ') : [];
}

/** True when every term appears in one of the texts (provider name, id, model id). */
function matches(terms: string[], texts: string[]) {
  const haystack = normalize(texts.join(' '));
  return terms.every((term) => haystack.includes(term));
}

export type ModelMatches = { provider: ModelProvider; models: string[] };

/**
 * Models whose id (together with their provider's name and id) contains every word of
 * `query`, grouped by provider in Hermes's order. "kimi k2" finds `kimi-k2:1t-cloud`,
 * and "ollama kimi" narrows to the Ollama rows. Providers with no match are left out.
 */
export function searchModels(providers: ModelProvider[], query: string): ModelMatches[] {
  const terms = searchTerms(query);
  if (!terms.length) return providers.map((provider) => ({ provider, models: provider.models }));
  return providers
    .map((provider) => ({
      provider,
      models: provider.models.filter((model) =>
        matches(terms, [provider.name, provider.id, model]),
      ),
    }))
    .filter((group) => group.models.length > 0);
}

/** Providers whose name or id contains every word of `query`. */
export function searchProviders(providers: ModelProvider[], query: string): ModelProvider[] {
  const terms = searchTerms(query);
  return providers.filter((provider) => matches(terms, [provider.name, provider.id]));
}

import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { SessionClient } from '@hermes-client/protocol';
import { ClientError } from '@hermes-client/core';
import { Button } from '../components/ui/button';
import { Alert, AlertDescription } from '../components/ui/alert';
import { LoadingBar } from '../components/ui/loading-bar';
import { IconButton } from '../components/ui/icon-button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '../components/ui/command';
import {
  decodeModelGroupRules,
  groupOllamaProviders,
  selectionProvider,
  type ModelCatalog,
  type ModelProvider,
} from './model-groups';
import { searchModels, searchProviders, searchTerms } from './model-search';

type Provider = ModelProvider;
type Catalog = ModelCatalog;

function catalog(value: unknown): Catalog {
  const data = value as (Partial<Catalog> & { model_groups?: unknown }) | null;
  if (
    !data ||
    typeof data.model !== 'string' ||
    typeof data.provider !== 'string' ||
    !Array.isArray(data.providers) ||
    data.providers.length > 80 ||
    data.providers.some(
      (p) =>
        typeof p?.id !== 'string' ||
        typeof p.name !== 'string' ||
        !Array.isArray(p.models) ||
        p.models.length > 3000 ||
        p.models.some((m) => typeof m !== 'string'),
    )
  )
    throw new ClientError('INVALID_RESPONSE');
  const rules = decodeModelGroupRules(data.model_groups);
  return {
    model: data.model,
    provider: data.provider,
    providers: data.providers,
    ...(rules ? { rules } : {}),
  };
}

/** Search results show this many models per provider; the rest open with that provider. */
const RESULTS_PER_PROVIDER = 8;
const rowClass =
  'min-h-11 gap-3 rounded-lg px-3 py-3 text-sm pointer-coarse:min-h-12 pointer-coarse:text-base';

/**
 * The model picker for /model and /models. It opens from the composer as a panel in
 * `ComposerOverlay`, not as a page dialog. Search on the first level looks through every
 * model of every provider; choosing a provider narrows the list and the search to it.
 */
export function ModelPicker({
  client,
  sessionId,
  onClose,
  onResult,
}: {
  client: SessionClient;
  sessionId: string;
  onClose: () => void;
  onResult: (message: string) => void;
}) {
  const [data, setData] = useState<Catalog>();
  const [provider, setProvider] = useState<Provider>();
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [pending, setPending] = useState(false);
  const [confirmation, setConfirmation] = useState<{
    provider: Provider;
    model: string;
    message: string;
  }>();
  const titleId = useId(),
    descriptionId = useId();
  const surface = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const close = useRef(onClose);
  close.current = () => {
    if (!pending) onClose();
  };
  useEffect(() => {
    const target = confirmation
      ? cancel.current
      : data && matchMedia('(pointer: fine)').matches
        ? search.current
        : surface.current;
    target?.focus({ preventScroll: true });
  }, [data, provider, confirmation]);
  useEffect(() => {
    // Like a popover: a press anywhere else closes it, and focus goes back where it was.
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const outside = (event: PointerEvent) => {
      if (!surface.current?.contains(event.target as Node)) close.current();
    };
    document.addEventListener('pointerdown', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
      const focus = document.activeElement;
      if (
        opener?.isConnected &&
        matchMedia('(pointer: fine)').matches &&
        (!focus || focus === document.body || surface.current?.contains(focus))
      )
        opener.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    let current = true;
    setError('');
    void client
      .invoke('chat.model.options', { session_id: sessionId })
      .then(catalog)
      .then(groupOllamaProviders)
      .then(
        (result) => {
          if (current) setData(result);
        },
        () => {
          if (current) setError('Hermes couldn’t load the model list.');
        },
      );
    return () => {
      current = false;
    };
  }, [client, sessionId, retry]);
  function open(next: Provider | undefined, nextQuery = '') {
    setProvider(next);
    setQuery(nextQuery);
  }
  async function choose(from: Provider, model: string, confirm = false) {
    if (pending) return;
    setPending(true);
    setError('');
    try {
      const result = (await client.invoke('chat.model.select', {
        session_id: sessionId,
        provider: selectionProvider(from, model),
        model,
        confirm,
      })) as { value?: unknown; confirm_required?: unknown; message?: unknown; deferred?: unknown };
      if (result.confirm_required === true) {
        setConfirmation({
          provider: from,
          model,
          message: typeof result.message === 'string' ? result.message : '',
        });
        return;
      }
      if (typeof result.value !== 'string' || !result.value)
        throw new ClientError('INVALID_RESPONSE');
      onResult(
        result.deferred === true
          ? `Hermes will switch to ${result.value} on the next turn.`
          : `Switched to ${result.value}.`,
      );
      onClose();
    } catch {
      setError('Hermes couldn’t confirm the model switch.');
    } finally {
      setPending(false);
    }
  }
  const currentProvider =
    data?.providers.find((item) => item.id === data.provider)?.name ?? data?.provider;
  const searching = searchTerms(query).length > 0;
  const modelRow = (from: Provider, model: string) => (
    <CommandItem
      key={from.id + '\u0000' + model}
      value={from.id + '\u0000' + model}
      disabled={pending}
      className={rowClass}
      onSelect={() => void choose(from, model)}
    >
      <span className="min-w-0 flex-1 whitespace-normal [overflow-wrap:anywhere]">{model}</span>
      {from.id === data?.provider && model === data.model && <Check aria-label="Current model" />}
    </CommandItem>
  );
  const providerRow = (item: Provider) => (
    <CommandItem
      key={item.id}
      value={item.id}
      className="min-h-12 gap-3 rounded-lg px-3 py-3 text-sm pointer-coarse:text-base"
      onSelect={() => open(item)}
    >
      <span className="min-w-0 flex-1 truncate">{item.name}</span>
      <span aria-hidden="true" className="text-xs tabular-nums text-muted-foreground">
        {item.models.length}
      </span>
      <ChevronRight aria-hidden="true" />
    </CommandItem>
  );
  function results(catalog: Catalog) {
    if (provider) {
      const [found] = searchModels([provider], query);
      return found?.models.map((model) => modelRow(provider, model));
    }
    if (!searching) return catalog.providers.map(providerRow);
    const providers = searchProviders(catalog.providers, query);
    return (
      <>
        {providers.length > 0 && (
          <CommandGroup heading="Providers">{providers.map(providerRow)}</CommandGroup>
        )}
        {searchModels(catalog.providers, query).map(({ provider: from, models }) => (
          <CommandGroup key={from.id} heading={from.name}>
            {models.slice(0, RESULTS_PER_PROVIDER).map((model) => modelRow(from, model))}
            {models.length > RESULTS_PER_PROVIDER && (
              <CommandItem
                value={from.id + '\u0000more'}
                className="min-h-11 gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground"
                onSelect={() => open(from, query)}
              >
                <span className="min-w-0 flex-1">
                  {models.length - RESULTS_PER_PROVIDER} more in {from.name}
                </span>
                <ChevronRight aria-hidden="true" />
              </CommandItem>
            )}
          </CommandGroup>
        ))}
      </>
    );
  }
  return (
    <div
      ref={surface}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      tabIndex={-1}
      className="relative flex h-(--composer-overlay-height) min-h-0 flex-col overflow-hidden rounded-[18px] border bg-popover text-popover-foreground shadow-[0_12px_48px_#0006] outline-none"
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        if (confirmation && !pending) setConfirmation(undefined);
        else close.current();
      }}
    >
      <div className="shrink-0 px-5 pt-4 pb-2 pr-14">
        <h2 id={titleId} className="text-base font-semibold">
          {provider ? provider.name : 'Choose a model'}
        </h2>
        <p
          id={descriptionId}
          className="min-w-0 break-words text-sm text-muted-foreground [overflow-wrap:anywhere]"
        >
          {data?.model
            ? `Current: ${data.model}${currentProvider ? ` · ${currentProvider}` : ''}`
            : 'Models for this conversation'}
        </p>
      </div>
      <IconButton
        label="Close"
        icon={X}
        tooltip={false}
        className="absolute top-2 right-2 size-11"
        disabled={pending}
        onClick={() => close.current()}
      />
      <div className="shrink-0 px-5">
        <LoadingBar active={pending} label="Updating model" />
      </div>
      {!data && !error && (
        <div className="px-5 pb-5">
          <LoadingBar active label="Loading models" />
        </div>
      )}
      {error && (
        <Alert className="mx-5 mb-4 w-auto shrink-0">
          <AlertDescription>
            {error}
            {!data && (
              <Button variant="link" onClick={() => setRetry((value) => value + 1)}>
                Retry
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}
      {confirmation ? (
        <>
          <Alert className="mx-5 mb-4 w-auto">
            <AlertDescription>
              {confirmation.message || 'Hermes requires confirmation for this model.'}
            </AlertDescription>
          </Alert>
          <div className="flex justify-end gap-2 px-5 pb-5">
            <Button
              ref={cancel}
              variant="quiet"
              disabled={pending}
              onClick={() => setConfirmation(undefined)}
            >
              Cancel
            </Button>
            <Button
              disabled={pending}
              onClick={() => void choose(confirmation.provider, confirmation.model, true)}
            >
              Switch model
            </Button>
          </div>
        </>
      ) : (
        data && (
          <Command
            shouldFilter={false}
            aria-label={provider ? 'Models' : 'Providers'}
            className="min-h-0 flex-1 rounded-none bg-transparent **:data-[slot=command-input-wrapper]:shrink-0"
          >
            <CommandInput
              ref={search}
              variant="search"
              value={query}
              onValueChange={setQuery}
              placeholder={provider ? `Search ${provider.name}` : 'Search models'}
            />
            {(provider || !searching) && (
              <div className="flex h-10 shrink-0 items-center px-3">
                {provider ? (
                  <Button
                    type="button"
                    variant="quiet"
                    size="sm"
                    className="h-8 px-2 text-muted-foreground"
                    onClick={() => open(undefined)}
                    disabled={pending}
                  >
                    <ChevronLeft aria-hidden="true" /> Providers
                  </Button>
                ) : (
                  <span className="px-2 text-xs text-muted-foreground">Providers</span>
                )}
              </div>
            )}
            <CommandList className="min-h-0 max-h-none flex-1 scroll-py-2 px-2 pb-2">
              <CommandEmpty>
                {searching || provider ? 'No models found' : 'No configured providers found'}
              </CommandEmpty>
              {results(data)}
            </CommandList>
          </Command>
        )
      )}
    </div>
  );
}

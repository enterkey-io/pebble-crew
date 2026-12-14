import { useEffect, useRef, useState } from 'react';
import type { SessionClient } from '@hermes-client/protocol';
import { parseSearchResult } from './hits';
import type { Hit } from './hits';

/**
 * Server content search for the open palette: debounced, and only the latest
 * query may update the results.
 */
export function useContentSearch(client: SessionClient, open: boolean, query: string) {
  const [hits, setHits] = useState<Hit[]>([]),
    [busy, setBusy] = useState(false),
    [coverage, setCoverage] = useState(''),
    [error, setError] = useState('');
  const generation = useRef(0);
  useEffect(() => {
    if (open) setCoverage('');
  }, [open]);
  useEffect(() => {
    const ticket = ++generation.current;
    setHits([]);
    setError('');
    if (!open || !query.trim()) {
      setBusy(false);
      return;
    }
    setBusy(true);
    const timer = setTimeout(() => {
      void client
        .invoke('search.query', { query: query.trim() })
        .then((value) => {
          if (generation.current !== ticket) return;
          const data = parseSearchResult(value);
          setHits(data.hits);
          setCoverage(data.coverage);
        })
        .catch(() => {
          if (generation.current === ticket)
            setError('Search is unavailable. Try again in a moment.');
        })
        .finally(() => {
          if (generation.current === ticket) setBusy(false);
        });
    }, 180);
    return () => {
      clearTimeout(timer);
      generation.current++;
    };
  }, [query, open, client]);
  return { hits, busy, coverage, error };
}

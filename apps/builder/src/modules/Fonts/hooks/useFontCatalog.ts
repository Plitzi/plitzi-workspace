import { useCallback, useEffect, useState } from 'react';

import { platformFetch } from '@pmodules/Network/helpers/platformVersion';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import type { FontStyle } from '@plitzi/sdk-shared';

export type FontCatalogEntry = {
  family: string;
  category: string;
  weights: number[];
  styles: FontStyle[];
  subsets: string[];
};

/** Why there is no catalog, as the server says it: no key on this deployment, or Google refusing or not answering. */
export type CatalogUnavailable = 'no-api-key' | 'upstream-failed';

/** Long enough that typing a family name is one request rather than eight. */
const DEBOUNCE_MS = 250;

/**
 * The Google catalog, through this deployment's own endpoint.
 *
 * `unavailable` is a state of its own, not an empty result: a server with no API key — or one Google refuses — cannot
 * ask what exists, and telling somebody "no fonts matched" when nothing was searched would send them looking for a
 * typo. The server says it as an answer (`available: false`), not an error; once said, the panel asks no more while
 * it is open, rather than once a keystroke.
 */
const useFontCatalog = (query: string, enabled: boolean) => {
  const { server, userKey } = useBuilderNetwork();
  const [fonts, setFonts] = useState<FontCatalogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [unavailable, setUnavailable] = useState<CatalogUnavailable>();
  const [error, setError] = useState<string>();

  const load = useCallback(
    async (signal: AbortSignal, search: string) => {
      setLoading(true);
      setError(undefined);

      try {
        const response = await platformFetch(`${server.apiServer}/fonts/catalog?q=${encodeURIComponent(search)}`, {
          signal,
          credentials: 'include',
          headers: { 'plitzi-access-token': userKey }
        });

        if (!response.ok) {
          setError(`The server answered ${response.status}.`);

          return;
        }

        const body = (await response.json()) as {
          fonts: FontCatalogEntry[];
          available: boolean;
          reason?: CatalogUnavailable;
        };
        setUnavailable(body.available ? undefined : (body.reason ?? 'upstream-failed'));
        setFonts(body.fonts);
      } catch (err) {
        // An abort is the next keystroke, not a failure.
        if (!signal.aborted) {
          setError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (!signal.aborted) {
          setLoading(false);
        }
      }
    },
    [server.apiServer, userKey]
  );

  useEffect(() => {
    if (!enabled || unavailable !== undefined) {
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => void load(controller.signal, query), DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [enabled, unavailable, query, load]);

  return { fonts, loading, unavailable, error };
};

export default useFontCatalog;

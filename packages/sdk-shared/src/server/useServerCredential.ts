import { useCommonStore, useCommonStoreSync } from '../store';

import type { ServerSSR } from '../types';

/** Seeds `serverCredential` at the SDK root from what the server published (`ServerSSR.credential`). */
export const useServerCredentialSync = (ssr?: ServerSSR): void => {
  useCommonStoreSync(['serverCredential'], [ssr?.credential]);
};

/** The credential the page's server calls carry (`withServerCredential`), read from the store. */
export const useServerCredential = (): string | undefined => {
  const [credential] = useCommonStore('serverCredential');

  return credential;
};

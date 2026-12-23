import { useCallback, useState } from 'react';

import type { Asset } from '../../types';

const keyOf = (url: string): string => btoa(url);

/**
 * The stylesheets and scripts an element registers while it is on the page — the published one's or the builder's
 * canvas —, each once by its address, and the way to add some and to take them back.
 */
const useCustomAssets = () => {
  const [customAssets, setCustomAssets] = useState<Record<string, Asset>>({});

  const registerCustomAssets = useCallback((assets: Asset[] = []) => {
    const added = Object.fromEntries(
      assets.flatMap(asset => {
        const url = asset.type === 'script' ? asset.params.src : asset.params.href;

        return url ? [[keyOf(url), { ...asset, key: keyOf(url) }]] : [];
      })
    );
    if (Object.keys(added).length > 0) {
      setCustomAssets(state => ({ ...state, ...added }));
    }
  }, []);

  const unregisterCustomAssets = useCallback((urls: string[] = []) => {
    const removed = new Set(urls.filter(Boolean).map(keyOf));
    setCustomAssets(state => Object.fromEntries(Object.entries(state).filter(([key]) => !removed.has(key))));
  }, []);

  return { customAssets, registerCustomAssets, unregisterCustomAssets };
};

export default useCustomAssets;

import { useCallback } from 'react';

import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import type { Snippet } from '@plitzi/sdk-shared';

export type SnippetTarget = { cdnIdentifier: string; bucketIdentifier: string };

export type SnippetSaved = { saved: true } | { saved: false; reason: string };

/** A snippet uploaded into the bucket chosen, as the space's assets list it: saved only once the upload answered. */
const useUploadSnippet = () => {
  const { mutate } = useBuilderNetwork();

  return useCallback(
    async ({ cdnIdentifier, bucketIdentifier }: SnippetTarget, snippet: Snippet): Promise<SnippetSaved> => {
      const file = new File([JSON.stringify(snippet, null, 2)], `${snippet.definition.name}.json`, {
        type: 'application/json',
        lastModified: Date.now()
      });
      const { error } = await mutate(
        'SpaceAddResource',
        { cdnIdentifier, bucketIdentifier, resource: file, type: 'snippet', compression: undefined },
        false,
        false,
        { customFetch: true }
      );

      return error ? { saved: false, reason: error instanceof Error ? error.message : error } : { saved: true };
    },
    [mutate]
  );
};

export default useUploadSnippet;

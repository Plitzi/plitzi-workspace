import { EMPTY_SCHEMA } from '@plitzi/sdk-shared/schema';

import type { Snippet, SpaceFont } from '@plitzi/sdk-shared';

/** What the server takes for "find which format this is". */
export const AUTO_PROVIDER = 'auto';

/** A format the server reads (`GET /utils/import/providers`). */
export type ImportProviderOption = { id: string; label: string; description: string };

/** What was left behind, and why. */
export type ImportDropped = { what: string; why: string };

/** `POST /utils/import`: the snippet sdk-authoring wrote, and what came with it. */
export type ImportResult = {
  provider: string;
  snippet: Snippet;
  warnings: string[];
  dropped: ImportDropped[];
  fonts: SpaceFont[];
};

export type ImportAnswer = ImportResult | { error: string };

/** A snippet as the preview draws it: a space of its elements alone. */
export const previewOf = (snippet: Snippet): typeof EMPTY_SCHEMA => ({
  schema: { ...EMPTY_SCHEMA.schema, flat: snippet.schema.flat, variables: snippet.schema.variables },
  style: snippet.style,
  definition: { rootId: snippet.definition.baseElementId }
});

/** How the editor colours what is pasted: JSON for Webflow's clipboard, plain text for Markdown, markup otherwise. */
export const editorModeOf = (provider: string, content: string): 'json' | 'text' | 'html' => {
  if (provider === 'webflow' || (provider === AUTO_PROVIDER && /^\s*\{/.test(content))) {
    return 'json';
  }

  if (provider === 'markdown' || (provider === AUTO_PROVIDER && content.trim() !== '' && !/^\s*</.test(content))) {
    return 'text';
  }

  return 'html';
};

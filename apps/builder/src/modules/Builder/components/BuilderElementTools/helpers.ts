import { DEFAULT_DEFER_AFTER_MS } from '@plitzi/sdk-shared/schema';

import type { ElementLoadStrategy } from '@plitzi/sdk-shared';

export const LOAD_STRATEGIES: Record<ElementLoadStrategy, { label: string; help: string }> = {
  eager: { label: 'Eager', help: 'Its content is always loaded, even while hidden.' },
  lazy: {
    label: 'Lazy',
    help: 'Its content loads the first time it is shown and then stays. A modal nobody opens costs nothing, and text typed into it is kept when it closes.'
  },
  visible: {
    label: 'Only while visible',
    help: 'Its content is loaded only while it is shown, and again each time it opens. Best for heavy content, such as a live map or a video.'
  }
};

/** Whether the page waits for a server element's data, by how `defer` writes it: `''` is left out. */
export const DEFER_MODES: Record<'' | 'true' | 'false', { label: string; help: string }> = {
  '': {
    label: `Up to ${String(DEFAULT_DEFER_AFTER_MS)} ms`,
    help: `The page waits for its data as long as the server allows (${String(DEFAULT_DEFER_AFTER_MS)} ms by default). If the data takes longer, the page is sent without it and the data arrives afterwards.`
  },
  true: {
    label: 'Never: load it after the page',
    help: 'The page is sent without waiting for this data, which arrives afterwards. Best for slow data that can wait.'
  },
  false: {
    label: 'Always',
    help: 'The page waits for this data as long as it takes, up to its limit. Best for content that search engines must find.'
  }
};

export const NO_FLAGS: string[] = [];

export const isLoadStrategy = (value: string): value is ElementLoadStrategy => Object.hasOwn(LOAD_STRATEGIES, value);

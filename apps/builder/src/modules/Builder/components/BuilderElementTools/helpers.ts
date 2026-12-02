import { DEFAULT_DEFER_AFTER_MS } from '@plitzi/sdk-shared/schema';

import type { ElementLoadStrategy } from '@plitzi/sdk-shared';

export const LOAD_STRATEGIES: Record<ElementLoadStrategy, { label: string; help: string }> = {
  eager: { label: 'Eager', help: 'Its content is always mounted, shown or not.' },
  lazy: {
    label: 'Lazy',
    help: 'Its content mounts the first time it is shown and then stays — nothing is built for a modal nobody opens, and what was typed into it survives closing it.'
  },
  visible: {
    label: 'Only while visible',
    help: 'Its content is mounted only while it is shown, and rebuilt on every opening — for content that is expensive to keep, like a live map or a video.'
  }
};

/** Whether the page waits for a server element's data, by how `defer` writes it: `''` is left out. */
export const DEFER_MODES: Record<'' | 'true' | 'false', { label: string; help: string }> = {
  '': {
    label: `Up to ${String(DEFAULT_DEFER_AFTER_MS)} ms`,
    help: `The page waits for its data for as long as the server allows (${String(DEFAULT_DEFER_AFTER_MS)} ms unless it says otherwise); slower, the page is sent without it, and it arrives once the page is up.`
  },
  true: {
    label: 'Never — load after the page',
    help: 'The page is sent without waiting for its data, which arrives once the page is up — loading until then. For what is slow and can wait.'
  },
  false: {
    label: 'Always',
    help: 'The page waits for its data however long it takes, up to its limit — for what a search engine must read in the page.'
  }
};

export const NO_FLAGS: string[] = [];

export const isLoadStrategy = (value: string): value is ElementLoadStrategy => Object.hasOwn(LOAD_STRATEGIES, value);

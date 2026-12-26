import type { TestsStanding } from '@plitzi/sdk-shared/spaceTests';

/** What a version's badge says for each standing worth one. */
export const BADGE: Partial<Record<TestsStanding['state'], { words: string; icon: string; tone: string }>> = {
  playing: {
    words: 'testing',
    icon: 'fa-solid fa-spinner fa-spin',
    tone: 'bg-ui-hover text-ui-fg-muted'
  },
  passed: {
    words: 'tests pass',
    icon: 'fa-solid fa-check',
    tone: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
  },
  failed: {
    words: 'tests fail',
    icon: 'fa-solid fa-xmark',
    tone: 'bg-red-500/15 text-red-700 dark:text-red-300'
  },
  notRun: {
    words: 'tests not run',
    icon: 'fa-solid fa-triangle-exclamation',
    tone: 'bg-amber-500/15 text-amber-800 dark:text-amber-200'
  }
};

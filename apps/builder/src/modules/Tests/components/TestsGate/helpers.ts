import type { TestsStanding } from '@plitzi/sdk-shared/spaceTests';

/** The failing tests shown by name: the rest are counted. */
export const FAILURES_SHOWN = 4;

/** The icon each standing is told by. */
export const STANDING_MARK: Record<TestsStanding['state'], string> = {
  none: '',
  unplayed: 'fa-solid fa-flask-vial text-ui-fg-subtle',
  playing: 'fa-solid fa-spinner fa-spin text-primary-text',
  passed: 'fa-solid fa-circle-check text-emerald-700 dark:text-emerald-400',
  failed: 'fa-solid fa-circle-xmark text-red-600 dark:text-red-400',
  notRun: 'fa-solid fa-triangle-exclamation text-amber-500'
};

export const GO_ON_WORDS = { publish: 'Publish anyway…', save: 'Save anyway…', merge: 'Merge anyway…' } as const;

import type { SpaceStorage, SpaceStorageItem, SpaceStorageItemGroup, SpaceStorageItems } from '@plitzi/sdk-shared';

/** From here on the storage asks for a look: a save or two away from being refused. */
export const NEARLY_FULL = 80;

export type StorageStanding = 'none' | 'closed' | 'ending' | 'full' | 'nearly' | 'fine';

/** How much of what the plan includes is used, whole; more than 100 after a plan is lowered. */
export const percentOf = ({ used, included }: Pick<SpaceStorage, 'used' | 'included'>): number =>
  included === 0 ? 0 : Math.floor((used / included) * 100);

/** Where a space's storage stands, the most pressing first. */
export const standingOf = (storage: SpaceStorage): StorageStanding => {
  if (storage.closed) {
    return 'closed';
  }

  if (storage.closesAt !== null) {
    return 'ending';
  }

  if (storage.included === 0) {
    return 'none';
  }

  const percent = percentOf(storage);
  if (percent >= 100) {
    return 'full';
  }

  return percent >= NEARLY_FULL ? 'nearly' : 'fine';
};

export const PART_LABELS: Record<SpaceStorage['parts'][number]['kind'], string> = {
  'functions-source': 'Functions, as written',
  'functions-bundle': 'Functions, built',
  runtime: 'Runtime',
  data: 'Data',
  source: 'Plugin and runtime sources',
  deploy: 'Kept deploys'
};

export const GROUPS: { id: SpaceStorageItemGroup; title: string }[] = [
  { id: 'draft', title: 'Your draft' },
  { id: 'version', title: 'Versions' },
  { id: 'deploy', title: 'Kept deploys' },
  { id: 'plugin', title: 'Plugin functions' },
  { id: 'source', title: 'Sources' }
];

/** What the files of one item weigh, those it shares included. */
export const weightOf = (id: string, files: SpaceStorageItems['files']): number =>
  files.reduce((sum, file) => (file.items.includes(id) ? sum + file.bytes : sum), 0);

/** What removing these frees: the files nothing else names. */
export const freedBy = (chosen: ReadonlySet<string>, files: SpaceStorageItems['files']): number =>
  files.reduce((sum, file) => (file.items.every(id => chosen.has(id)) ? sum + file.bytes : sum), 0);

/** Everything that may go. */
export const removableOf = (items: SpaceStorageItem[]): string[] =>
  items.filter(({ heldBy }) => heldBy === null).map(({ id }) => id);

/** What may go and nothing loads: a version is history somebody may want, and the draft is what they work on. */
export const unusedOf = (items: SpaceStorageItem[]): string[] =>
  removableOf(items.filter(({ group }) => group !== 'version' && group !== 'draft'));

/** The versions that may go, but for the newest `keep` of each environment. */
export const olderThanLatest = (items: SpaceStorageItem[], keep: number): string[] => {
  const seen = new Map<string | null, number>();

  return items
    .filter(({ group }) => group === 'version')
    .toSorted((a, b) => (b.at ?? 0) - (a.at ?? 0))
    .filter(({ environment, heldBy }) => {
      const newer = seen.get(environment) ?? 0;
      seen.set(environment, newer + 1);

      return newer >= keep && heldBy === null;
    })
    .map(({ id }) => id);
};

const DAY = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

/** A day in the reader's own time zone, from unix seconds. */
export const dayOf = (at: number): string => DAY.format(new Date(at * 1000));

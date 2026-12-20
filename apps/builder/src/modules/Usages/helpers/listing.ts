import { isUnused } from './usageIndex';

import type { UsageItem } from './usageIndex';
import type { DisplayMode } from '@plitzi/sdk-shared';

/** How a list is ordered: by name, as the space declares them; or by how much they are used, either way. */
export type UsageSort = 'name' | 'mostUsed' | 'leastUsed';

export const USAGE_SORTS: readonly { id: UsageSort; label: string }[] = [
  { id: 'name', label: 'Name' },
  { id: 'mostUsed', label: 'Most used' },
  { id: 'leastUsed', label: 'Least used' }
];

export const isUsageSort = (value: string): value is UsageSort => USAGE_SORTS.some(sort => sort.id === value);

/** The width a class has rules at, or every width. */
export type UsageWidth = 'all' | DisplayMode;

export const USAGE_WIDTHS: readonly { id: UsageWidth; label: string }[] = [
  { id: 'all', label: 'Every width' },
  { id: 'desktop', label: 'Desktop' },
  { id: 'tablet', label: 'Tablet' },
  { id: 'mobile', label: 'Mobile' }
];

export const isUsageWidth = (value: string): value is UsageWidth => USAGE_WIDTHS.some(width => width.id === value);

export type UsageFilter = {
  query: string;
  unusedOnly: boolean;
  sort: UsageSort;
  width: UsageWidth;
};

/** How much a thing is used, to order by: the elements that use it, then the other things that read it. */
const weight = (item: UsageItem): number => item.elements.length * 1000 + item.references.length;

/**
 * What a list shows of its items: those the search names (by name or by what they are), unused only when asked, at the
 * width asked — a class with rules there — and in the order asked. A tie keeps the space's own order.
 */
export const listUsages = (
  items: readonly UsageItem[],
  { query, unusedOnly, sort, width }: UsageFilter
): UsageItem[] => {
  const needle = query.trim().toLowerCase();
  const listed = items.filter(
    item =>
      (!unusedOnly || isUnused(item)) &&
      (width === 'all' || (item.displayModes ?? []).includes(width)) &&
      (!needle || item.name.toLowerCase().includes(needle) || item.detail.toLowerCase().includes(needle))
  );
  if (sort === 'name') {
    return listed;
  }

  const direction = sort === 'mostUsed' ? -1 : 1;

  return listed
    .map((item, index) => ({ item, index }))
    .sort((a, b) => direction * (weight(a.item) - weight(b.item)) || a.index - b.index)
    .map(({ item }) => item);
};

import { REUSE } from '@pmodules/Builder/helpers/reuse';

import type { UsageCategory, UsageTreeKind } from './usageIndex';

/** The order the panel offers them in. */
export const USAGE_CATEGORIES: readonly UsageCategory[] = ['components', 'classes', 'variables', 'dataSources'];

export const isUsageCategory = (value: string): value is UsageCategory =>
  USAGE_CATEGORIES.some(category => category === value);

type CategoryCopy = {
  /** What the category is called. */
  label: string;
  /** Its tab's word, short enough for four of them in a panel. */
  tab: string;
  /** What the search box searches. */
  search: string;
  /** Said when the space declares none: an empty list's title, with no full stop. */
  empty: string;
  /** What the empty list shows beside it: a Font Awesome class. */
  icon: string;
  /** Said of an item nothing uses, under its name. */
  unused: string;
  /** What the unused filter is called. */
  unusedFilter: string;
};

export const CATEGORY_COPY: Record<UsageCategory, CategoryCopy> = {
  components: {
    label: 'Components',
    tab: 'Components',
    search: 'Search components',
    empty: 'This space has no components',
    icon: 'fa-solid fa-cubes',
    unused: 'Placed nowhere: no page, layout or component has a reference to it.',
    unusedFilter: 'Unused'
  },
  classes: {
    label: 'Classes',
    tab: 'Classes',
    search: 'Search classes',
    empty: 'This space declares no classes',
    icon: 'fa-solid fa-paintbrush',
    unused: 'Nothing in the space names it: no element, binding, flow, setting or other class.',
    unusedFilter: 'Unused'
  },
  variables: {
    label: 'Tokens and variables',
    tab: 'Tokens',
    search: 'Search tokens and variables',
    empty: 'This space declares no style tokens or variables',
    icon: 'fa-solid fa-palette',
    unused:
      'Nothing in this space reads it: no `var(--…)` of it anywhere, and for a space variable no template either.',
    unusedFilter: 'Unused'
  },
  dataSources: {
    label: 'Data sources',
    tab: 'Data',
    search: 'Search data sources',
    empty: 'Nothing in this space provides or reads data yet',
    icon: 'fa-solid fa-database',
    unused: 'Nothing binds to it or reads it in a template.',
    unusedFilter: 'Unread'
  }
};

/** What "unused" can and cannot know, said once over every list. */
export const UNUSED_NOTE =
  '“Unused” means nothing in this space uses it — a plugin’s own code or stylesheet may still.';

export const TREE_ICON: Record<UsageTreeKind, string> = {
  page: 'fa-solid fa-file',
  layout: 'fa-solid fa-border-all',
  component: REUSE.component.icon
};

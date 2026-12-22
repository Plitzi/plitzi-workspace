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
  /** Said under it: what the thing is for, and how the first one is made. */
  first: string;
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
    first:
      'A component is one block used in many places. Change it once, and it changes everywhere. Right-click an element of a page and choose Save as component, or start with an empty one.',
    icon: 'fa-solid fa-cubes',
    unused: 'Not used on any page, layout or component.',
    unusedFilter: 'Unused'
  },
  classes: {
    label: 'Classes',
    tab: 'Classes',
    search: 'Search classes',
    empty: 'This space has no classes',
    first:
      'A class is a style that several elements share. To create the first one, select an element on the page and change something in its Style tab.',
    icon: 'fa-solid fa-paintbrush',
    unused: 'Nothing in the space uses it: no element, binding, flow, setting or other class.',
    unusedFilter: 'Unused'
  },
  variables: {
    label: 'Tokens and variables',
    tab: 'Tokens',
    search: 'Search tokens and variables',
    empty: 'This space has no style tokens or variables',
    first:
      'A token is a colour, a spacing or a shadow that styles use by name. A variable is a text or a number that pages use. Change either in one place, and it changes everywhere.',
    icon: 'fa-solid fa-palette',
    unused: 'Nothing in this space uses it: no style with `var(--…)` and, for a space variable, no template.',
    unusedFilter: 'Unused'
  },
  dataSources: {
    label: 'Data sources',
    tab: 'Data',
    search: 'Search data sources',
    empty: 'This space does not use data yet',
    first:
      'A data source gives the elements inside it something to show, such as the answer of an API, a list or the signed-in user. Add one from Elements, then connect the elements inside it to its data.',
    icon: 'fa-solid fa-database',
    unused: 'No binding or template uses it.',
    unusedFilter: 'Unread'
  }
};

/** What "unused" can and cannot know, said once over every list. */
export const UNUSED_NOTE =
  '“Unused” means that nothing in this space uses it. The code or stylesheet of a plugin may still use it.';

export const TREE_ICON: Record<UsageTreeKind, string> = {
  page: 'fa-solid fa-file',
  layout: 'fa-solid fa-border-all',
  component: REUSE.component.icon
};

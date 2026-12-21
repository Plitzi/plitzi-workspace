import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { useCallback, useMemo } from 'react';

import ViewTabs from '@pmodules/App/components/ViewTabs';

import UsageList from './components/UsageList';
import { CATEGORY_COPY, isUsageCategory, USAGE_CATEGORIES } from './helpers/copy';
import useUsageIndex from './hooks/useUsageIndex';

import type { UsageCategory } from './helpers/usageIndex';

/**
 * Where the space uses what it declares — components, classes, style tokens and space variables, data sources — and
 * what nothing uses. Every use is a link to the element, on whichever page, layout or component it is.
 *
 * A panel beside the canvas rather than a dialog over it: following uses one after another is the job, and the list
 * has to stay where it is while each one is looked at. The kinds are tabs, each with how many there are — their icons
 * alone at the panel's narrowest — and what nobody uses is a filter of the list, with its count.
 */
const Usages = () => {
  const index = useUsageIndex();
  const [stored, setStored] = useStorage<string>('builder-state.usages.category', 'components');
  const category = isUsageCategory(stored) ? stored : 'components';

  const handleCategory = useCallback((value: UsageCategory) => setStored(value), [setStored]);
  const tabs = useMemo(
    () =>
      USAGE_CATEGORIES.map(option => ({
        id: option,
        label: CATEGORY_COPY[option].tab,
        icon: CATEGORY_COPY[option].icon,
        mark: <span className="text-ui-fg-subtle text-[11px] tabular-nums">{index[option].length}</span>
      })),
    [index]
  );

  return (
    <div className="flex h-full min-h-0 w-full grow basis-0 flex-col">
      <div className="px-2 pt-2">
        <ViewTabs label="What to find the uses of" tabs={tabs} selected={category} onSelect={handleCategory} dense />
      </div>
      <UsageList key={category} category={category} items={index[category]} />
    </div>
  );
};

export default Usages;

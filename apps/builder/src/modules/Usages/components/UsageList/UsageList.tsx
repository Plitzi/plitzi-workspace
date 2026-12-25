import Button from '@plitzi/plitzi-ui/Button';
import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, useMemo, useState } from 'react';

import EmptyState from '@pmodules/App/components/EmptyState';
import FilterChips from '@pmodules/App/components/FilterChips';
import PanelSearch from '@pmodules/App/components/PanelSearch';

import { CATEGORY_COPY, UNUSED_NOTE } from '../../helpers/copy';
import { isUsageSort, isUsageWidth, listUsages, USAGE_SORTS, USAGE_WIDTHS } from '../../helpers/listing';
import { isUnused } from '../../helpers/usageIndex';
import UsageRow from '../UsageRow';
import UsageStart from '../UsageStart';

import type { UsageCategory, UsageItem } from '../../helpers/usageIndex';

type Shown = 'all' | 'unused';

/** Rows drawn at first: a space with thousands of classes is searched, not scrolled. */
const PAGE_SIZE = 200;

export type UsageListProps = {
  category: UsageCategory;
  items: UsageItem[];
};

/**
 * What the space declares of one kind, each with where it is used — and, filtered, what nothing uses.
 *
 * The search, the filters, the order and the row open are kept among the builder's preferences: opening a component
 * from here draws every panel again inside it, and the list has to be where it was when that is done. The filters are
 * chips that say how many each leaves — what nothing uses, and for classes the width they have rules at — and the
 * order a menu beside them: a long list is narrowed and sorted, not scrolled.
 */
const UsageList = ({ category, items }: UsageListProps) => {
  const copy = CATEGORY_COPY[category];
  const [query, setQuery] = useStorage<string>(`builder-state.usages.${category}.query`, '');
  const [unusedOnly, setUnusedOnly] = useStorage<boolean>(`builder-state.usages.${category}.unusedOnly`, false);
  const [storedSort, setSort] = useStorage<string>(`builder-state.usages.${category}.sort`, 'name');
  const [storedWidth, setWidth] = useStorage<string>(`builder-state.usages.${category}.width`, 'all');
  const [openKey, setOpenKey] = useStorage<string>(`builder-state.usages.${category}.open`, '');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const sort = isUsageSort(storedSort) ? storedSort : 'name';
  // Only classes have widths: a width kept from them never narrows another kind.
  const width = category === 'classes' && isUsageWidth(storedWidth) ? storedWidth : 'all';
  const unusedCount = useMemo(() => items.filter(isUnused).length, [items]);
  const narrowed = query.trim() !== '' || unusedOnly || width !== 'all';

  const listed = useMemo(
    () => listUsages(items, { query, unusedOnly, sort, width }),
    [items, query, unusedOnly, sort, width]
  );
  const widthOptions = useMemo(
    () =>
      USAGE_WIDTHS.map(({ id, label }) => {
        const count = id === 'all' ? items.length : items.filter(item => item.displayModes?.includes(id)).length;

        return { value: id, label, count };
      }),
    [items]
  );

  const handleQuery = useCallback(
    (value: string) => {
      setQuery(value);
      setLimit(PAGE_SIZE);
    },
    [setQuery]
  );

  const handleShown = useCallback(
    (value: Shown) => {
      setUnusedOnly(value === 'unused');
      setLimit(PAGE_SIZE);
    },
    [setUnusedOnly]
  );

  const handleWidth = useCallback(
    (value: string) => {
      setWidth(value);
      setLimit(PAGE_SIZE);
    },
    [setWidth]
  );

  const handleSort = useCallback((value: string) => setSort(value), [setSort]);

  const handleToggle = useCallback((key: string) => setOpenKey(state => (state === key ? '' : key)), [setOpenKey]);

  const handleMore = useCallback(() => setLimit(state => state + PAGE_SIZE), []);

  const hidden = listed.length - limit;

  return (
    <div className="flex min-h-0 w-full grow basis-0 flex-col gap-2 px-3 pt-2 pb-3">
      {/* With nothing declared there is nothing to search or filter: the empty state alone says so. */}
      {items.length > 0 && (
        <>
          <PanelSearch placeholder={copy.search} value={query} onChange={handleQuery} />
          <div className="flex items-center gap-1.5">
            <FilterChips<Shown>
              label="Show"
              options={[
                { value: 'all', label: 'All', count: items.length },
                { value: 'unused', label: copy.unusedFilter, count: unusedCount, attention: unusedCount > 0 }
              ]}
              value={unusedOnly ? 'unused' : 'all'}
              onChange={handleShown}
            />
            {/* What "unused" can know, said where it is asked for rather than over every list. */}
            <i
              className="fa-solid fa-circle-info text-ui-fg-subtle shrink-0 text-[11px]"
              title={UNUSED_NOTE}
              aria-label={UNUSED_NOTE}
              role="img"
            />
            {category === 'classes' && narrowed && (
              <span className="text-ui-fg-subtle ml-auto shrink-0 text-[11px] tabular-nums">
                {`${String(listed.length)} of ${String(items.length)}`}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {category === 'classes' && (
              <Select
                size="xs"
                value={width}
                title="Classes with rules at"
                aria-label="Rules at"
                onChange={handleWidth}
                className="min-w-0 grow basis-0"
              >
                {widthOptions.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label} · {option.count}
                  </option>
                ))}
              </Select>
            )}
            {category !== 'classes' && (
              <span className="text-ui-fg-subtle min-w-0 grow truncate text-[11px] tabular-nums">
                {`${String(listed.length)} of ${String(items.length)}`}
              </span>
            )}
            <Select
              size="xs"
              value={sort}
              title="Order"
              aria-label="Order"
              onChange={handleSort}
              className={category === 'classes' ? 'min-w-0 grow basis-0' : 'w-auto shrink-0'}
            >
              {USAGE_SORTS.map(option => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
        </>
      )}
      <div className="flex min-h-0 grow basis-0 flex-col overflow-y-auto">
        {items.length === 0 && (
          <EmptyState
            size="panel"
            icon={copy.icon}
            title={copy.empty}
            description={copy.first}
            action={<UsageStart category={category} />}
          />
        )}
        {items.length > 0 && listed.length === 0 && (
          <EmptyState size="panel" icon="fa-solid fa-magnifying-glass" title="No matches" />
        )}
        {listed.slice(0, limit).map(item => (
          <UsageRow
            key={item.key}
            item={item}
            category={category}
            open={item.key === openKey}
            unusedText={copy.unused}
            onToggle={handleToggle}
          />
        ))}
        {hidden > 0 && (
          <Button className="mt-1 w-full" size="xs" intent="secondary" onClick={handleMore}>
            {`Show ${String(Math.min(hidden, PAGE_SIZE))} more of ${String(hidden)}`}
          </Button>
        )}
      </div>
    </div>
  );
};

export default UsageList;

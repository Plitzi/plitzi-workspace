import ContainerCollapsable from '@plitzi/plitzi-ui/ContainerCollapsable';
import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import Icon from '@plitzi/plitzi-ui/Icon';
import clsx from 'clsx';
import { use, useCallback } from 'react';

import useInspectorValues from '../../hooks/useInspectorValues';
import InspectorSearchContext from '../../InspectorSearchContext';
import { advancedMatches } from '../../search';
import CategoryAdvancedContext from '../CategoryAdvanced/CategoryAdvancedContext';
import CategoryRows from '../CategoryRows';
import InspectorDots from '../InspectorDots';

import type { StyleCategory } from '@plitzi/sdk-shared';
import type { MouseEvent, ReactNode } from 'react';

export type CategoryContainerProps = {
  className?: string;
  /** Its content fills the category edge to edge — a code view — rather than being its rows. */
  whole?: boolean;
  children?: ReactNode;
  title?: string;
  dotKeys?: StyleCategory[];
  advancedKeys?: StyleCategory[];
  isCollapsed?: boolean;
  onCollapse: (collapsed: boolean) => void;
};

const CHEVRON = 'text-ui-fg-subtle group-hover:text-ui-fg text-xs';

const CategoryContainer = ({
  className,
  whole = false,
  children,
  title = 'Title',
  dotKeys,
  advancedKeys,
  isCollapsed = true,
  onCollapse
}: CategoryContainerProps) => {
  const [showAdvanced, setShowAdvanced] = useStorage(`builder-state.styleInspector.advanced.${title}`, false);
  const { hasValues: hasAdvancedValues } = useInspectorValues({ keys: advancedKeys, asValue: false });
  const query = use(InspectorSearchContext);
  // A property searched for that lives behind the toggle is shown without touching the toggle: clearing the search
  // leaves the category as the person had it.
  const searchedAdvanced = advancedMatches(advancedKeys, query);
  const advancedVisible = showAdvanced || searchedAdvanced;

  const handleToggleAdvanced = useCallback(
    (e: MouseEvent) => {
      // The whole header toggles the category, so the button has to keep its click to itself.
      e.stopPropagation();
      setShowAdvanced(state => !state);
    },
    [setShowAdvanced]
  );

  return (
    <ContainerCollapsable className={className} collapsed={isCollapsed} onChange={onCollapse}>
      <ContainerCollapsable.Header
        className={clsx('group hover:bg-ui-raised h-9 px-3 transition-colors duration-150', {
          'border-ui-line border-b': isCollapsed
        })}
        title={<span className="text-ui-fg text-[13px] font-semibold">{title}</span>}
        placement="right"
        iconCollapsed={<Icon className={CHEVRON} icon="fa-solid fa-angle-down" />}
        iconExpanded={<Icon className={CHEVRON} icon="fa-solid fa-angle-up" />}
      >
        <div className="flex items-center gap-2">
          <InspectorDots styleKeys={dotKeys} />
          {!!advancedKeys?.length && !isCollapsed && (
            <Icon
              className={clsx('cursor-pointer text-xs', {
                'text-ui-fg': advancedVisible,
                // A value living in a hidden row would be invisible otherwise, so the toggle carries the hint.
                'text-sky-600 dark:text-sky-400': !advancedVisible && hasAdvancedValues,
                'text-ui-fg-subtle hover:text-ui-fg': !advancedVisible && !hasAdvancedValues
              })}
              icon="fa-solid fa-sliders"
              title={showAdvanced ? 'Hide advanced properties' : 'Show advanced properties'}
              onClick={handleToggleAdvanced}
            />
          )}
        </div>
      </ContainerCollapsable.Header>
      <ContainerCollapsable.Content
        className={clsx({ 'border-ui-line border-b': !isCollapsed, grow: whole && !isCollapsed })}
      >
        <CategoryAdvancedContext value={advancedVisible}>
          {whole ? children : <CategoryRows className="px-3 pt-1 pb-4">{children}</CategoryRows>}
        </CategoryAdvancedContext>
      </ContainerCollapsable.Content>
    </ContainerCollapsable>
  );
};

export default CategoryContainer;

import ContentEditable from '@plitzi/plitzi-ui/ContentEditable';
import clsx from 'clsx';
import { memo, use, useCallback, useMemo } from 'react';

import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { ComponentContext } from '@plitzi/sdk-shared/elements';
import { get } from '@plitzi/sdk-shared/helpers';

import ItemIcon from './ItemIcon';

import type { KeyboardEvent } from 'react';

export type BuilderBreadcrumbItemProps = {
  id?: string;
  label?: string;
  type?: string;
  isActive?: boolean;
  children?: React.ReactNode;
  className?: string;
  onMouseEnter?: (id: string) => void;
  onClick?: (id: string) => void;
};

const BuilderBreadcrumbItem = ({
  id = '',
  label = '',
  type = '',
  isActive = false,
  children,
  className = '',
  onMouseEnter,
  onClick
}: BuilderBreadcrumbItemProps) => {
  const { componentDefinitions } = use(ComponentContext);
  const { updateElement } = use(BuilderContext);

  const handleMouseEnter = useCallback(() => onMouseEnter?.(id), [onMouseEnter, id]);

  const handleClick = useCallback(() => onClick?.(id), [onClick, id]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.target === event.currentTarget && event.key === 'Enter') {
        onClick?.(id);
      }
    },
    [onClick, id]
  );

  const handleChange = useCallback(
    (value: string) => updateElement(id, 'label', value, 'definition'),
    [updateElement, id]
  );

  const icon = useMemo(
    () => get(componentDefinitions.current, `${type}.market.icon`, ''),
    [type, componentDefinitions]
  );

  return (
    <li
      className={clsx(
        'breadcrumb__item dark:before:text-ui-fg-subtle flex items-center gap-2 text-xs select-none before:text-black not-first:before:content-[">"] first:-ml-0.5 first:before:content-none',
        className,
        { 'hover:text-primary-text': !isActive, 'text-primary-text': isActive }
      )}
      onMouseEnter={handleMouseEnter}
    >
      {label && (
        // No `<button>`: its name is typed over in place, on a double click.
        <div
          role="button"
          tabIndex={0}
          aria-current={isActive}
          className="flex cursor-pointer items-center gap-0.5 truncate rounded-sm focus-visible:-outline-offset-2"
          onClick={handleClick}
          onKeyDown={handleKeyDown}
        >
          <ItemIcon icon={icon} />
          <ContentEditable
            className="focus-visible:m-px focus-visible:px-1 focus-visible:outline-1 focus-visible:outline-dashed"
            value={label}
            onChange={handleChange}
            openMode="doubleClick"
          />
        </div>
      )}
      {!label && (
        <button type="button" className="rounded-sm" onClick={handleClick}>
          {children}
        </button>
      )}
    </li>
  );
};

export default memo(BuilderBreadcrumbItem);

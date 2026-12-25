import clsx from 'clsx';
import { use, useCallback } from 'react';

import { ComponentContext } from '@plitzi/sdk-shared/elements';
import { get } from '@plitzi/sdk-shared/helpers';

import type { ElementUsage } from '../../../../helpers/usageIndex';

export type UsageElementProps = {
  usage: ElementUsage;
  onReveal: (usage: ElementUsage) => void;
};

/** An element that uses the item, and how: a link that takes the author to it. */
const UsageElement = ({ usage, onReveal }: UsageElementProps) => {
  const { componentDefinitions } = use(ComponentContext);
  const via = usage.via.join(' · ');

  const handleClick = useCallback(() => onReveal(usage), [onReveal, usage]);

  return (
    <button
      type="button"
      title={`Select ${usage.elementId}${via ? ` — ${via}` : ''}`}
      className="hover:bg-ui-hover flex w-full min-w-0 cursor-pointer items-center gap-2 rounded px-1.5 py-0.5 text-left"
      onClick={handleClick}
    >
      <i
        className={clsx(
          get(componentDefinitions.current, `${usage.elementType}.market.icon`, 'fa-solid fa-shapes'),
          'text-ui-fg-subtle w-3 shrink-0 text-center text-[11px]'
        )}
      />
      <span className="text-primary-text min-w-0 shrink truncate font-mono text-[11px]">
        {usage.elementId}
        {usage.label && <span className="text-ui-fg-subtle font-sans"> · {usage.label}</span>}
      </span>
      {via && (
        <span className="text-ui-fg-subtle ml-auto min-w-0 shrink-[2] truncate font-mono text-[11px]">{via}</span>
      )}
    </button>
  );
};

export default UsageElement;

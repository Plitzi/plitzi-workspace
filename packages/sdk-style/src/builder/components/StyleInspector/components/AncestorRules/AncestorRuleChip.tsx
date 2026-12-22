import clsx from 'clsx';
import { memo, useCallback } from 'react';

import { ancestorName } from '../../helpers';

import type { AncestorCondition } from '../../helpers';

export type AncestorRuleChipProps = {
  condition: AncestorCondition;
  active?: boolean;
  unused?: boolean;
  onSelect?: (condition: AncestorCondition) => void;
  onRemove?: (condition: AncestorCondition) => void;
};

const AncestorRuleChip = ({ condition, active = false, unused = false, onSelect, onRemove }: AncestorRuleChipProps) => {
  const handleSelect = useCallback(() => onSelect?.(condition), [condition, onSelect]);

  const handleRemove = useCallback(() => onRemove?.(condition), [condition, onRemove]);

  const name = ancestorName(condition.ancestor);
  const title = unused
    ? `None of the elements with this selector is inside ${name}, so this rule has no effect`
    : `Edit the rules that apply inside ${name} (${condition.label})`;

  return (
    <div
      className={clsx('flex max-w-full items-center overflow-hidden rounded-sm border text-[11px] leading-none', {
        'border-primary-500 bg-primary-500/15 text-primary-700 dark:text-primary-200': active,
        'border-amber-500/70 bg-amber-500/10 text-amber-700 dark:text-amber-300': unused && !active,
        'border-ui-line-strong bg-ui-raised text-ui-fg-muted': !unused && !active
      })}
    >
      <button
        type="button"
        className="flex min-w-0 items-center gap-1 px-1.5 py-1"
        title={title}
        onClick={handleSelect}
      >
        {unused && <i className="fas fa-triangle-exclamation" />}
        <span className="truncate">{name}</span>
        <span className="opacity-70">· {condition.label}</span>
      </button>
      <button
        type="button"
        className="cursor-pointer border-l border-inherit px-1.5 py-1 hover:bg-red-500/15 hover:text-red-600 dark:hover:text-red-400"
        title="Remove this rule"
        aria-label={`Remove the ${condition.label} rule under ${name}`}
        onClick={handleRemove}
      >
        <i className="fas fa-xmark" />
      </button>
    </div>
  );
};

export default memo(AncestorRuleChip);

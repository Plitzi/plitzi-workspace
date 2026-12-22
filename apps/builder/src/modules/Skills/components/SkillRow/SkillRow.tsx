import Button from '@plitzi/plitzi-ui/Button';
import { useCallback, useMemo } from 'react';

import { outlineOf } from '../../skillParts';
import PartMark from '../PartMark';

import type { SkillText } from '@plitzi/sdk-shared/instructions';

export type SkillRowProps = {
  skill: SkillText;
  onSelect: (name: string) => void;
  onRemove: (name: string) => void;
};

/** A skill of the space: when agents use it, and which of its parts it has — what it lacks is seen without opening it. */
const SkillRow = ({ skill, onSelect, onRemove }: SkillRowProps) => {
  const { name, description, body } = skill;
  const { parts } = useMemo(() => outlineOf(body), [body]);
  const handleSelect = useCallback(() => onSelect(name), [name, onSelect]);
  const handleRemove = useCallback(() => onRemove(name), [name, onRemove]);

  return (
    <li className="group border-ui-line bg-ui-panel hover:border-primary-300 dark:hover:border-primary-400/40 flex items-start gap-1 rounded-lg border pr-2 transition-colors duration-150">
      <button
        type="button"
        className="focus-visible:ring-primary-500/40 flex min-w-0 grow cursor-pointer items-start gap-3 rounded-lg p-4 text-left focus-visible:ring-2 focus-visible:outline-none"
        onClick={handleSelect}
      >
        <i
          className="fa-solid fa-graduation-cap text-primary-600 dark:text-primary-300 w-4 pt-0.5 text-center text-sm"
          aria-hidden
        />
        <span className="flex min-w-0 grow flex-col gap-1">
          <span className="text-ui-fg truncate text-sm font-medium">{name}</span>
          <span className="text-ui-fg-muted line-clamp-3 text-xs leading-relaxed">{description}</span>
          <span className="text-ui-fg-subtle flex flex-wrap gap-x-3 gap-y-1 pt-1 text-xs">
            {parts.map(({ label, standing }) => (
              <span key={label} className="flex items-center gap-1.5">
                <PartMark standing={standing} />
                {label}
                <span className="sr-only">{`, ${standing}`}</span>
              </span>
            ))}
            {parts.length === 0 && 'Written as one text. Open it to split it into parts.'}
          </span>
        </span>
        <i
          className="fa-solid fa-chevron-right group-hover:text-primary-500 text-ui-fg-subtle self-center text-[10px]"
          aria-hidden
        />
      </button>
      <Button
        size="xs"
        intent="secondary"
        border="none"
        className="text-ui-fg-subtle self-center hover:text-red-600 dark:hover:text-red-400"
        title={`Remove ${name}`}
        onClick={handleRemove}
      >
        <Button.Icon icon="fa-regular fa-trash-can" />
      </Button>
    </li>
  );
};

export default SkillRow;

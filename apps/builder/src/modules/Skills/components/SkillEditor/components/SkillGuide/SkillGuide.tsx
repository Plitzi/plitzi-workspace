import clsx from 'clsx';
import { useCallback } from 'react';

import Notice from '@pmodules/App/components/Notice';

export type SkillGuideItem = { id: string; label: string; done: boolean };

const GuideStep = ({ id, label, done }: SkillGuideItem) => {
  const handleClick = useCallback(() => document.getElementById(id)?.focus(), [id]);

  return (
    <li>
      <button
        type="button"
        aria-label={`${label}, ${done ? 'written' : 'empty'}`}
        className="border-ui-line bg-ui-panel text-ui-fg-muted hover:text-ui-fg focus-visible:ring-primary-500/40 flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none"
        onClick={handleClick}
      >
        <i
          className={clsx(
            'text-xs',
            done ? 'fa-solid fa-circle-check text-green-600 dark:text-green-400' : 'fa-regular fa-circle'
          )}
          aria-hidden
        />
        {label}
      </button>
    </li>
  );
};

export type SkillGuideProps = {
  items: SkillGuideItem[];
  /** What the template left for its writer to say, as it is written: `[our currency]`. */
  blanks: string[];
};

const summaryOf = (items: SkillGuideItem[], blanks: string[]): string => {
  if (items.some(({ done }) => !done)) {
    return 'The more of these a skill has, the better an agent follows it.';
  }

  return blanks.length > 0
    ? 'Every part is written. Now make the words yours.'
    : 'This skill has everything an agent needs.';
};

/** What makes a skill work, and what of it this one already has: each leads to where it is written. */
const SkillGuide = ({ items, blanks }: SkillGuideProps) => (
  <div className="flex flex-col gap-2">
    <p className="text-ui-fg-muted text-sm">{summaryOf(items, blanks)}</p>
    <ul aria-label="Parts of the skill" className="flex flex-wrap gap-2">
      {items.map(item => (
        <GuideStep key={item.id} {...item} />
      ))}
    </ul>
    {blanks.length > 0 && (
      <Notice tone="caution">{`Change what is in brackets to your own words: ${blanks.join(', ')}.`}</Notice>
    )}
  </div>
);

export default SkillGuide;

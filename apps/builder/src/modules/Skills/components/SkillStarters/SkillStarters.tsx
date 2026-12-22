import { useCallback } from 'react';

import { STARTERS } from '../../helpers';

import type { SkillText } from '@plitzi/sdk-shared/instructions';

type StarterProps = { icon: string; label: string; skill: SkillText; onChoose: (skill: SkillText) => void };

const Starter = ({ icon, label, skill, onChoose }: StarterProps) => {
  const handleClick = useCallback(() => onChoose(skill), [onChoose, skill]);

  return (
    <button
      type="button"
      className="border-ui-line bg-ui-panel hover:border-primary-300 dark:hover:border-primary-400/40 focus-visible:ring-primary-500/40 flex cursor-pointer flex-col gap-2 rounded-lg border p-4 text-left transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none"
      onClick={handleClick}
    >
      <i className={`${icon} text-primary-600 dark:text-primary-300 text-sm`} aria-hidden />
      <span className="text-ui-fg text-sm font-medium">{label}</span>
      <span className="text-ui-fg-subtle text-xs leading-relaxed">{skill.description}</span>
    </button>
  );
};

export type SkillStartersProps = { onChoose: (skill: SkillText) => void };

/** The first skill, started from one that is already whole: chosen, changed and saved. */
const SkillStarters = ({ onChoose }: SkillStartersProps) => (
  <div className="flex flex-col gap-3">
    <p className="text-ui-fg-muted text-sm leading-relaxed">
      No skills yet. Start from one of these and change the words, or write your own.
    </p>
    <div className="grid gap-3 @lg:grid-cols-3">
      {STARTERS.map(starter => (
        <Starter key={starter.label} {...starter} onChoose={onChoose} />
      ))}
    </div>
  </div>
);

export default SkillStarters;

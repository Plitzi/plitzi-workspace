import { useCallback } from 'react';

import { SCRATCH, TEMPLATES } from '../../skillTemplates';

import type { SkillText } from '@plitzi/sdk-shared/instructions';

type TemplateCardProps = {
  icon: string;
  label: string;
  about: string;
  skill: SkillText;
  onChoose: (skill: SkillText) => void;
};

const TemplateCard = ({ icon, label, about, skill, onChoose }: TemplateCardProps) => {
  const handleClick = useCallback(() => onChoose(skill), [onChoose, skill]);

  return (
    <button
      type="button"
      className="border-ui-line bg-ui-panel hover:border-primary-300 dark:hover:border-primary-400/40 focus-visible:ring-primary-500/40 flex cursor-pointer items-start gap-3 rounded-lg border p-4 text-left transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none"
      onClick={handleClick}
    >
      <i className={`${icon} text-primary-600 dark:text-primary-300 w-4 pt-0.5 text-center text-sm`} aria-hidden />
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-ui-fg text-sm font-medium">{label}</span>
        <span className="text-ui-fg-subtle text-xs leading-relaxed">{about}</span>
      </span>
    </button>
  );
};

export type SkillTemplatesProps = { onChoose: (skill: SkillText) => void };

/** What a new skill starts from: every part of one ready to fill in, or one already whole, to change. */
const SkillTemplates = ({ onChoose }: SkillTemplatesProps) => (
  <div className="flex flex-col gap-3">
    <TemplateCard {...SCRATCH} onChoose={onChoose} />
    <h4 className="text-ui-fg-subtle pt-1 text-[11px] font-semibold tracking-wider uppercase">
      Or change one that is already written
    </h4>
    <div className="grid auto-rows-fr gap-3 @lg:grid-cols-2">
      {TEMPLATES.map(template => (
        <TemplateCard key={template.label} {...template} onChoose={onChoose} />
      ))}
    </div>
  </div>
);

export default SkillTemplates;

import { memo } from 'react';

import { DISPLAY_MODE_MIN_WIDTH } from '@plitzi/sdk-shared/style';

import type { DisplayMode } from '@plitzi/sdk-shared';

export type TargetSummaryProps = {
  selectorName?: string;
  parts: string[];
  displayMode: DisplayMode;
  /** Back to the plain rules; none when they are what is edited. */
  onReset?: () => void;
};

/** The widths a mode's rules reach, for whoever edits at it: a phone's reach phones alone, a desktop's every width. */
const REACH: Record<DisplayMode, string | undefined> = {
  desktop: undefined,
  tablet: `${String(DISPLAY_MODE_MIN_WIDTH.desktop)} px and narrower`,
  mobile: `${String(DISPLAY_MODE_MIN_WIDTH.tablet)} px and narrower`
};

/**
 * Says what the categories below are writing to when it is not the selector's plain rules — a state, a variant, an
 * ancestor, a pseudo-element, a condition, another part, one width — so an edit made there is never mistaken for one to the base.
 */
const TargetSummary = ({ selectorName, parts, displayMode, onReset }: TargetSummaryProps) => {
  const reach = REACH[displayMode];

  return (
    <div className="bg-primary-500/10 dark:bg-primary-400/10 flex items-center gap-2 rounded-sm px-2 py-1 text-xs">
      <span className="text-ui-fg-subtle shrink-0">Editing</span>
      <span className="text-primary-700 dark:text-primary-300 min-w-0 grow truncate font-medium">
        {[[selectorName, ...parts].filter(Boolean).join(' › '), reach && `only ${reach}`].filter(Boolean).join(' · ')}
      </span>
      {onReset && (
        <button
          type="button"
          className="text-ui-fg-subtle hover:text-ui-fg flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-sm"
          title="Back to the class's own rules"
          aria-label="Back to the class's own rules"
          onClick={onReset}
        >
          <i className="fa-solid fa-xmark" aria-hidden />
        </button>
      )}
    </div>
  );
};

export default memo(TargetSummary);

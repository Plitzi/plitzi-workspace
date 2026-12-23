import SpacingBox from './SpacingBox';

import type { SpacingValues } from './SpacingBox';
import type { StyleCategory } from '@plitzi/sdk-shared';

export type SpacingPaddingProps = {
  fragmentSelected?: StyleCategory;
  values?: SpacingValues;
  isLinked?: boolean;
  onLinkSelected?: () => void;
  onSelectFragment?: (fragment?: StyleCategory) => void;
};

const SpacingPadding = ({
  fragmentSelected,
  values,
  isLinked = false,
  onLinkSelected,
  onSelectFragment
}: SpacingPaddingProps) => (
  <SpacingBox
    property="padding"
    className="border-ui-line-strong bg-ui-raised relative min-w-0 grow rounded-md border"
    values={values}
    fragmentSelected={fragmentSelected}
    onSelectFragment={onSelectFragment}
  >
    <button
      type="button"
      aria-pressed={isLinked}
      aria-label="Link the four sides"
      className="focus-visible:outline-primary-500 border-ui-line-strong bg-ui-panel text-ui-fg-subtle hover:text-ui-fg aria-pressed:text-primary-ui flex h-6 min-w-0 grow cursor-pointer items-center justify-center rounded-sm border focus-visible:outline-2"
      title={isLinked ? 'Sides are linked: a change applies to all four' : 'Link the four sides'}
      onClick={onLinkSelected}
    >
      <i className={isLinked ? 'fa-solid fa-link text-xs' : 'fa-solid fa-link-slash text-xs'} />
    </button>
  </SpacingBox>
);

export default SpacingPadding;

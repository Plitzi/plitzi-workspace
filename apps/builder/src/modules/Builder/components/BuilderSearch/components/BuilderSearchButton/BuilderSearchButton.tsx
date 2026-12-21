import { memo, use } from 'react';

import KeyboardKey from '@pmodules/Keyboard';

import BuilderSearchContext from '../../BuilderSearchContext';

const BuilderSearchButton = () => {
  const { openSearch } = use(BuilderSearchContext);

  return (
    <button
      type="button"
      title="Find an element in any page or layout"
      aria-label="Find an element"
      onClick={openSearch}
      className="text-ui-fg-subtle hover:text-ui-fg border-ui-line-strong hover:bg-ui-hover focus-visible:ring-primary-500 flex h-8 cursor-pointer items-center gap-2 rounded-lg border px-2.5 text-xs transition-colors outline-none focus-visible:ring-2"
    >
      <i className="fa-solid fa-magnifying-glass" />
      {/* Under 1,536 px the bar holds the icon alone: it needed 1,564 px, and Publish was past the window. */}
      <span className="hidden 2xl:inline">Find</span>
      <KeyboardKey className="hidden 2xl:inline-flex" char="P" />
    </button>
  );
};

export default memo(BuilderSearchButton);

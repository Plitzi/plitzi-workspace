import { use, useCallback } from 'react';

import { ComponentContext } from '@plitzi/sdk-shared/elements';
import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';

import StartButton from './components/StartButton';
import usePageMiddle from './usePageMiddle';

import type { RefObject } from 'react';

export type EmptyPageStartProps = {
  pageId: string;
  frame: RefObject<HTMLIFrameElement | null>;
};

/** What a page usually starts with. */
const STARTS = ['heading', 'container', 'image'] as const;

/** Half the card, so it never leaves the canvas: a page of a tall layout may have its middle past the bottom. */
const HALF = 84;

/**
 * What an empty page offers in its place: the first element, added for real, or every one there is. The builder's own,
 * drawn over the canvas and never in the page; gone with the first element.
 */
const EmptyPageStart = ({ pageId, frame }: EmptyPageStartProps) => {
  const { componentDefinitions } = use(ComponentContext);
  const { openPanel } = use(SidebarPanelContext);
  const middle = usePageMiddle(frame, pageId);
  const handleBrowse = useCallback(() => openPanel('elements'), [openPanel]);

  if (middle === undefined) {
    return null;
  }

  return (
    // Only the card is in the way: an element dragged anywhere else lands on the page under it.
    <div
      className="pointer-events-none absolute inset-x-0 z-10 flex -translate-y-1/2 justify-center px-3"
      style={{ top: `clamp(${String(HALF)}px, ${String(Math.round(middle))}px, calc(100% - ${String(HALF)}px))` }}
    >
      <section
        aria-label="Start this page"
        className="bg-ui-panel border-ui-line pointer-events-auto flex max-w-md flex-col items-center gap-3 rounded-xl border p-4 text-center shadow-md"
      >
        <div className="flex flex-col gap-0.5">
          <p className="text-ui-fg text-sm font-semibold">This page is empty</p>
          <p className="text-ui-fg-muted text-xs">Add its first element, or drag one here from Elements.</p>
        </div>
        <div className="flex flex-wrap justify-center gap-1.5">
          {STARTS.filter(type => Object.hasOwn(componentDefinitions.current, type)).map(type => (
            <StartButton key={type} definition={componentDefinitions.current[type]} />
          ))}
          <button
            type="button"
            className="text-primary-text hover:bg-ui-hover focus-visible:outline-primary-500 h-8 cursor-pointer rounded-md px-2.5 text-xs font-medium focus-visible:outline-2"
            onClick={handleBrowse}
          >
            All elements
          </button>
        </div>
      </section>
    </div>
  );
};

export default EmptyPageStart;

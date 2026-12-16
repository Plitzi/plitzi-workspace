import { use, useCallback } from 'react';

import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import WorkingPlaceContext from '@pmodules/App/WorkingPlaceContext';
import { BRANCHES_PANEL_ID } from '@pmodules/Branches';
import BranchPill from '@pmodules/Branches/components/BranchPill';
import { branchUrl } from '@pmodules/Branches/helpers';
import useOpenBranches from '@pmodules/Branches/hooks/useOpenBranches';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import BranchHoldContext from '@pmodules/Reviews/BranchHoldContext';

/** What the canvas is opened inside: a layout or a component, from a page — a level the person goes back up from. */
export type CanvasInside = {
  /** The page it was opened from. */
  page: string;
  /** What is edited: its name, and whether a layout (a page's shell) or a component. */
  name: string;
  kind: 'layout' | 'component';
  onBack: () => void;
};

export type CanvasPlaceProps = { inside?: CanvasInside };

const CRUMB =
  'text-ui-fg-muted hover:text-ui-fg hover:bg-ui-hover flex shrink-0 cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-xs';

/**
 * Where the canvas is, said as a breadcrumb at the start of its bar — the draft and the branch it works on, the page and
 * the layout or component opened in it — each level a way back to it, and the arrow one level up. The same for a branch
 * as for a layout: a place apart from what it came from, said and left the same way. Nothing when the canvas is on the
 * draft's page itself.
 */
const CanvasPlace = ({ inside }: CanvasPlaceProps) => {
  const { place } = useBuilderNetwork();
  const { go } = use(WorkingPlaceContext);
  const { openPanel } = use(SidebarPanelContext);
  const { review: holding } = use(BranchHoldContext);
  const { tones } = useOpenBranches();
  const branch = place.branch;

  const handleDraft = useCallback(() => go(branchUrl(window.location.href, undefined)), [go]);

  const handleBranches = useCallback(() => openPanel(BRANCHES_PANEL_ID), [openPanel]);

  if (branch === undefined && inside === undefined) {
    return null;
  }

  // One level up: out of the layout or component first, then out of the branch.
  const up = inside
    ? { onClick: inside.onBack, said: `Back to ${inside.page}` }
    : { onClick: handleDraft, said: 'Back to the draft' };

  return (
    // It keeps its room before the address does — where the canvas is matters more than its URL — up to half the bar,
    // past which each crumb is cut, never drawn over what comes after.
    <nav
      aria-label="Where the canvas is"
      className="flex max-w-[50%] min-w-0 shrink-0 items-center gap-0.5 overflow-hidden"
    >
      <button
        type="button"
        title={up.said}
        aria-label={up.said}
        className="bg-primary-500 hover:bg-primary-600 dark:bg-primary-400 dark:hover:bg-primary-500 mr-1 flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-white"
        onClick={up.onClick}
      >
        <i className="fa-solid fa-arrow-left text-[11px]" aria-hidden />
      </button>
      {branch !== undefined && (
        <>
          <button type="button" className={CRUMB} title="Back to the draft" onClick={handleDraft}>
            Draft
          </button>
          <span className="text-ui-fg-subtle shrink-0" aria-hidden>
            /
          </span>
          <button
            type="button"
            className="flex min-w-12 shrink cursor-pointer items-center gap-1 rounded"
            title={
              holding
                ? `${branch} is under review: read only until its reviewers decide. Open the Branches panel`
                : `You work on the branch ${branch}, apart from the draft. Open the Branches panel`
            }
            onClick={handleBranches}
          >
            <BranchPill name={branch} tone={tones[branch] ?? 'amber'} />
            {holding && (
              <span className="flex shrink-0 items-center gap-1 text-[11px] text-amber-700 dark:text-amber-300">
                <i className="fa-solid fa-lock text-[9px]" aria-hidden />
                In review
              </span>
            )}
          </button>
        </>
      )}
      {inside && (
        <>
          {branch !== undefined && (
            <span className="text-ui-fg-subtle shrink-0" aria-hidden>
              /
            </span>
          )}
          <button
            type="button"
            className={`${CRUMB} min-w-8 shrink`}
            title={`Back to ${inside.page}`}
            onClick={inside.onBack}
          >
            <span className="truncate">{inside.page}</span>
          </button>
          <span className="text-ui-fg-subtle shrink-0" aria-hidden>
            /
          </span>
          <span
            className="text-ui-fg flex min-w-10 shrink items-center gap-1 px-1 text-xs font-medium"
            title={`Editing the ${inside.kind} ${inside.name}`}
          >
            <i
              className={
                inside.kind === 'layout' ? 'fa-regular fa-window-restore text-[10px]' : 'fa-solid fa-cube text-[10px]'
              }
              aria-hidden
            />
            <span className="truncate">{inside.name}</span>
          </span>
        </>
      )}
    </nav>
  );
};

export default CanvasPlace;

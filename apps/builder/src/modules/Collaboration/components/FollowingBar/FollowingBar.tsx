import Switch from '@plitzi/plitzi-ui/Switch';
import clsx from 'clsx';
import { use, useCallback } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { collaboratorTitle } from '@pmodules/Collaboration/CollaborationHelper';
import CollaboratorPlacesContext from '@pmodules/Collaboration/contexts/CollaboratorPlacesContext';

import type { ChangeEvent } from 'react';

export type FollowingBarProps = {
  /**
   * Drawn in its place among others — a sketch's, over its tray — rather than floating over the canvas: where every
   * page is on one surface, and onto other pages means nothing.
   */
  inline?: boolean;
};

/**
 * Who is being followed, over the canvas, in their colour: whether the canvas goes onto the pages they open, and the
 * way to stop — as the avatar pressed again, or Escape.
 */
const FollowingBar = ({ inline = false }: FollowingBarProps) => {
  const { following, unfollow, acrossPages, setAcrossPages } = use(CollaboratorPlacesContext);
  const [collaborators] = useBuilderStore('collaboration.collaborators');
  const collaborator = collaborators.find(each => each.instanceId === following);

  const handleAcrossPages = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => setAcrossPages(event.target.checked),
    [setAcrossPages]
  );

  if (!collaborator) {
    return null;
  }

  const title = collaboratorTitle(collaborator);

  return (
    <div
      role="status"
      className={clsx(
        'bg-ui-overlay text-ui-fg flex items-center gap-3 rounded-full border-2 py-1 pr-1.5 pl-3 text-xs shadow-lg',
        { 'fixed bottom-6 left-1/2 z-50 -translate-x-1/2': !inline }
      )}
      style={{ borderColor: collaborator.color }}
    >
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: collaborator.color }} />
      <span className="font-semibold whitespace-nowrap">Following {title}</span>
      {collaborator.agent?.doing && (
        <span className="text-ui-fg-subtle whitespace-nowrap">{collaborator.agent.doing}</span>
      )}
      {!inline && (
        <label
          htmlFor="follow-across-pages"
          className="text-ui-fg-subtle flex cursor-pointer items-center gap-1.5 whitespace-nowrap"
          title="When off, the canvas stays on the current page even if they move to another"
        >
          <Switch
            id="follow-across-pages"
            name="followAcrossPages"
            size="sm"
            checked={acrossPages}
            onChange={handleAcrossPages}
          />
          Across pages
        </label>
      )}
      <button
        type="button"
        className="bg-ui-raised hover:bg-ui-hover cursor-pointer rounded-full px-2.5 py-1 font-medium whitespace-nowrap"
        title="Stop following (Esc)"
        onClick={unfollow}
      >
        Stop
      </button>
    </div>
  );
};

export default FollowingBar;

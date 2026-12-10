import Switch from '@plitzi/plitzi-ui/Switch';
import { use, useCallback } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { collaboratorTitle } from '@pmodules/Collaboration/CollaborationHelper';
import CollaboratorPlacesContext from '@pmodules/Collaboration/contexts/CollaboratorPlacesContext';

import type { ChangeEvent } from 'react';

/**
 * Who is being followed, over the canvas, in their colour: whether the canvas goes onto the pages they open, and the
 * way to stop — as the avatar pressed again, or Escape.
 */
const FollowingBar = () => {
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
      className="bg-ui-overlay text-ui-fg fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border-2 py-1 pr-1.5 pl-3 text-xs shadow-lg"
      style={{ borderColor: collaborator.color }}
    >
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: collaborator.color }} />
      <span className="font-semibold whitespace-nowrap">Following {title}</span>
      <label
        htmlFor="follow-across-pages"
        className="text-ui-fg-subtle flex cursor-pointer items-center gap-1.5 whitespace-nowrap"
        title="Off, the canvas stays on the page open while they work on another"
      >
        <Switch
          id="follow-across-pages"
          name="followAcrossPages"
          size="sm"
          checked={acrossPages}
          onChange={handleAcrossPages}
        />
        Onto other pages
      </label>
      <button
        type="button"
        className="bg-ui-raised hover:bg-ui-hover focus-visible:ring-primary-500 cursor-pointer rounded-full px-2.5 py-1 font-medium whitespace-nowrap outline-none focus-visible:ring-2"
        title="Stop following (Esc)"
        onClick={unfollow}
      >
        Stop
      </button>
    </div>
  );
};

export default FollowingBar;

import { use, useCallback, useEffect, useState } from 'react';

import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import { ACTIVITY_PANEL_ID } from '@pmodules/History';
import ActivityFocusContext from '@pmodules/History/ActivityFocusContext';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import { lastLookedWords } from '../../helpers';

import type { SinceLastLooked as Since } from '@plitzi/sdk-shared/reviews';

/**
 * What others changed in the draft since the reader last looked, said once as they open the builder — and a way to see
 * those changes in the Activity. Looking now is kept at once: a reload says nothing new.
 */
const SinceLastLooked = () => {
  const { query, mutate } = useBuilderNetwork();
  const { openPanel } = use(SidebarPanelContext);
  const { focusOn } = use(ActivityFocusContext);
  const [since, setSince] = useState<Since | undefined>();

  useEffect(() => {
    let live = true;
    void query('SpaceSinceLastLooked', {}, 'network-only', true).then(answer => {
      // Not read, not looked at: marked so, what changed meanwhile would never be said.
      if (!live || !answer.result) {
        return;
      }

      const said = answer.result.SpaceSinceLastLooked;
      if (said.since !== null && said.changes > 0) {
        setSince(said);
      }

      void mutate('SpaceMarkLooked', {}, true);
    });

    return () => {
      live = false;
    };
  }, [mutate, query]);

  const handleSee = useCallback(() => {
    if (since?.since) {
      openPanel(ACTIVITY_PANEL_ID);
      focusOn({ since: since.since, label: 'Changes since you last looked' });
    }

    setSince(undefined);
  }, [focusOn, openPanel, since]);

  const handleDismiss = useCallback(() => setSince(undefined), []);

  if (!since?.since) {
    return null;
  }

  return (
    <div
      role="status"
      className="bg-ui-overlay border-ui-line text-ui-fg fixed bottom-4 left-4 z-[1000] flex max-w-sm items-center gap-3 rounded-lg border px-3 py-2 text-xs shadow-lg"
    >
      <i className="fa-solid fa-clock-rotate-left text-ui-fg-subtle" aria-hidden />
      <span className="min-w-0 grow">{lastLookedWords(since)}</span>
      <button
        type="button"
        className="text-primary-600 dark:text-primary-400 cursor-pointer font-medium"
        onClick={handleSee}
      >
        See changes
      </button>
      <button
        type="button"
        className="text-ui-fg-subtle hover:text-ui-fg cursor-pointer"
        aria-label="Dismiss"
        onClick={handleDismiss}
      >
        <i className="fa-solid fa-xmark" aria-hidden />
      </button>
    </div>
  );
};

export default SinceLastLooked;

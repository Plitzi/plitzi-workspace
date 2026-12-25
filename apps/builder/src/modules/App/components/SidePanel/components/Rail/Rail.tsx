import { usePopup } from '@plitzi/plitzi-ui/Popup';
import clsx from 'clsx';
import { useCallback, useMemo } from 'react';

import usePanelsAttention from '@pmodules/App/hooks/usePanelsAttention';

import { isPanelId, PANELS } from '../../../../panels';
import { splitRail } from '../../helpers';
import RailGroups from '../RailGroups';

import type { RailEntry } from '../../helpers';

export type RailProps = {
  placement: 'left' | 'right';
};

/** The panels of a side, each named — in its tooltip alone under 1440 px, where the canvas needs the room. A click opens one in place of what
 * was open — five side by side left none of them readable — or closes it; with Shift, beside it. */
const Rail = ({ placement }: RailProps) => {
  const { popups, popupActiveIds, popupManager } = usePopup(placement);
  const attention = usePanelsAttention();

  const { panels, foot } = useMemo(
    () =>
      splitRail(
        popups.flatMap(({ id, settings: { icon } }): RailEntry[] => {
          if (!isPanelId(id)) {
            return [];
          }

          const { title, name = title, word = title } = PANELS[id];

          return [{ id, icon, word, name, active: popupActiveIds.includes(id), attention: attention[id] }];
        })
      ),
    [attention, popupActiveIds, popups]
  );

  const handleToggle = useCallback(
    (id: string, beside: boolean) =>
      popupManager.setActiveMany(
        popupActiveIds.includes(id)
          ? popupActiveIds.filter(active => active !== id)
          : beside
            ? [...popupActiveIds, id]
            : [id],
        placement
      ),
    [placement, popupActiveIds, popupManager]
  );

  return (
    <nav
      aria-label={placement === 'left' ? 'Panels' : 'Panels on the right'}
      className={clsx(
        'border-ui-line bg-ui-panel flex w-18 shrink-0 flex-col max-[1440px]:w-12',
        placement === 'left' ? 'border-r' : 'border-l'
      )}
    >
      <div className="flex min-h-0 grow [scrollbar-width:none] flex-col items-center gap-0.5 overflow-y-auto py-2">
        <RailGroups groups={panels} onToggle={handleToggle} />
      </div>
      {foot.length > 0 && (
        <div className="border-ui-line flex shrink-0 flex-col items-center gap-0.5 border-t py-1.5">
          <RailGroups groups={foot} onToggle={handleToggle} />
        </div>
      )}
    </nav>
  );
};

export default Rail;

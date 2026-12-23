import { usePopup } from '@plitzi/plitzi-ui/Popup';
import clsx from 'clsx';
import { Fragment, useCallback, useMemo } from 'react';

import usePanelsAttention from '@pmodules/App/hooks/usePanelsAttention';

import { RAIL_LABELS, RAIL_NAMES, RAIL_SEPARATORS, splitRail } from '../../helpers';
import RailButton from '../RailButton';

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
        popups.map(({ id, settings: { icon, title } }): RailEntry => {
          const name = typeof title === 'string' ? title : id;

          return {
            id,
            icon: typeof icon === 'string' ? <i className={icon} aria-hidden /> : icon,
            label: RAIL_LABELS[id] ?? name,
            name: RAIL_NAMES[id] ?? name,
            active: popupActiveIds.includes(id),
            attention: attention[id]
          };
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
        {panels.map((entry, index) => (
          <Fragment key={entry.id}>
            {index > 0 && RAIL_SEPARATORS.has(entry.id) && (
              <span className="bg-ui-line my-1 h-px w-8 shrink-0" aria-hidden />
            )}
            <RailButton {...entry} onToggle={handleToggle} />
          </Fragment>
        ))}
      </div>
      {foot.length > 0 && (
        <div className="border-ui-line flex shrink-0 flex-col items-center border-t py-1.5">
          {foot.map(entry => (
            <RailButton key={entry.id} {...entry} onToggle={handleToggle} />
          ))}
        </div>
      )}
    </nav>
  );
};

export default Rail;

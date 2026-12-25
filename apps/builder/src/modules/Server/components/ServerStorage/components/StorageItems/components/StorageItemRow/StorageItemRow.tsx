import Button from '@plitzi/plitzi-ui/Button';
import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import { use, useCallback } from 'react';

import { ageAgo } from '@pmodules/App/helpers/age';
import { formatBytes } from '@pmodules/App/helpers/bytes';
import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';

import type { SpaceStorageItem } from '@plitzi/sdk-shared';
import type { PanelId } from '@pmodules/App/panels';

export type StorageItemRowProps = {
  item: SpaceStorageItem;
  /** What its files weigh, those it shares included. */
  weight: number;
  /** Whether some of them are also another item's. */
  shared: boolean;
  checked: boolean;
  /** Whether this person may remove anything. */
  editable: boolean;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
};

/** The way to what holds an item, for what holds it in the builder. */
const PLACES: Record<NonNullable<SpaceStorageItem['place']>, { label: string; panel: PanelId; section?: string }> = {
  domains: { label: 'Open Domains', panel: 'settings', section: 'domains' },
  reviews: { label: 'Open Reviews', panel: 'reviews' }
};

/** One thing the storage keeps files for: one to remove, or held — with no box to tick, why, and the way to let it go. */
const StorageItemRow = ({ item, weight, shared, checked, editable, onToggle, onRemove }: StorageItemRowProps) => {
  const { id, label, detail, at, heldBy, place } = item;
  const { openPanel } = use(SidebarPanelContext);
  const holder = editable && place !== null ? PLACES[place] : undefined;
  const handleToggle = useCallback(() => onToggle(id), [id, onToggle]);
  const handleRemove = useCallback(() => onRemove(id), [id, onRemove]);
  const handleOpen = useCallback(() => {
    if (holder) {
      openPanel(holder.panel, holder.section === undefined ? undefined : { section: holder.section });
    }
  }, [holder, openPanel]);
  const said = [detail, at === null ? '' : ageAgo(at * 1000)].filter(part => part !== '').join(' · ');

  const named = (
    <span className="flex min-w-0 flex-col">
      <span className="text-ui-fg truncate text-sm font-medium">{label}</span>
      {said && <span className="text-ui-fg-subtle truncate text-xs font-normal">{said}</span>}
    </span>
  );

  return (
    <li className="flex items-center gap-4 px-5 py-2.5">
      <div className="min-w-0 grow">
        {editable && heldBy === null && (
          <Checkbox
            size="xs"
            value={id}
            checked={checked}
            label={<span className="ml-1 flex min-w-0">{named}</span>}
            onChange={handleToggle}
          />
        )}
        {(!editable || heldBy !== null) && named}
        {heldBy && (
          <p className="text-ui-fg-muted text-xs">
            <i className="fa-solid fa-lock mr-1.5 text-[10px]" />
            {heldBy}
          </p>
        )}
      </div>
      <span className="flex shrink-0 flex-col items-end text-xs">
        <span className="text-ui-fg tabular-nums">{weight === 0 ? 'No server code' : formatBytes(weight, 1)}</span>
        {shared && <span className="text-ui-fg-subtle">partly shared</span>}
      </span>
      {holder && (
        <Button size="xs" intent="secondary" className="shrink-0" onClick={handleOpen}>
          {holder.label}
        </Button>
      )}
      {editable && heldBy === null && (
        <Button
          size="xs"
          intent="secondary"
          border="none"
          className="text-ui-fg-subtle shrink-0 hover:text-red-600 dark:hover:text-red-400"
          title={`Remove ${label}`}
          onClick={handleRemove}
        >
          <Button.Icon icon="fa-regular fa-trash-can" />
        </Button>
      )}
    </li>
  );
};

export default StorageItemRow;

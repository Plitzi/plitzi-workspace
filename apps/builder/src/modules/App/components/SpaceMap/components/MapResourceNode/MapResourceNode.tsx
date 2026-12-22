import clsx from 'clsx';
import { useCallback } from 'react';

import { CARD_TONES } from '../../helpers/cardTones';
import { RESOURCE_SECTIONS } from '../../helpers/resourceSections';
import SitemapChip from '../SitemapChip';

import type { MapResourceEntry } from '../../types';
import type { SpaceMapResourceKind } from '@plitzi/sdk-authoring';
import type { MouseEvent, PointerEvent } from 'react';

export type MapResourceNodeProps = {
  entry: MapResourceEntry;
  selected: boolean;
  /** Where it is kept or configured, when the builder has a place for it. */
  onOpen?: (entry: MapResourceEntry) => void;
};

const ACTION =
  'flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-ui-fg-muted hover:bg-ui-hover hover:text-ui-fg';

const keepPress = (e: PointerEvent) => e.stopPropagation();

const ICONS: Record<SpaceMapResourceKind, string> = {
  kv: 'fa-solid fa-box-archive',
  settings: 'fa-solid fa-sliders',
  database: 'fa-solid fa-database',
  connector: 'fa-solid fa-plug',
  email: 'fa-regular fa-envelope',
  http: 'fa-solid fa-globe',
  realtime: 'fa-solid fa-tower-broadcast',
  tenants: 'fa-solid fa-store',
  accounts: 'fa-solid fa-user-shield',
  code: 'fa-solid fa-code'
};

/** What a resource of each kind is, said under its name when nothing more particular names it. */
const SAYS: Record<SpaceMapResourceKind, string> = {
  kv: 'What the space stores: key-value data and lists',
  settings: 'Changed by its team from its pages',
  database: 'A database, through its credential',
  connector: 'Records read through a connector',
  email: 'Sent through a mail server',
  http: 'An outside service',
  realtime: 'Messages to the pages that listen',
  tenants: 'The tenants the space serves',
  accounts: 'Who is signed in, and their roles',
  code: 'The space’s own functions'
};

const plural = (count: number, word: string): string => `${String(count)} ${word}${count === 1 ? '' : 's'}`;

/** Something the actions reach, on the map: what it is, what names it, and how many actions use it — and write to it. */
const MapResourceNode = ({ entry, selected, onOpen }: MapResourceNodeProps) => {
  const { resource, usedBy, writtenBy } = entry;
  const opens = onOpen && RESOURCE_SECTIONS[resource.kind] !== undefined;

  const handleOpen = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      onOpen?.(entry);
    },
    [entry, onOpen]
  );

  return (
    <div
      className={clsx(
        'group relative flex h-full flex-col gap-2 overflow-hidden rounded-xl border py-3 pr-2 pl-3 shadow-sm transition-[translate,box-shadow,border-color,background-color] duration-200 ease-out hover:shadow-md motion-safe:hover:-translate-y-0.5',
        CARD_TONES.reach.card
      )}
    >
      <div className="flex items-start gap-2.5">
        <span
          className={clsx('flex size-8 shrink-0 items-center justify-center rounded-lg text-xs', CARD_TONES.reach.icon)}
        >
          <i className={ICONS[resource.kind]} />
        </span>
        <div className="flex min-w-0 grow flex-col">
          <span className="text-ui-fg truncate text-sm font-semibold" title={resource.label}>
            {resource.label}
          </span>
          <span className="text-ui-fg-subtle truncate text-[11px]" title={resource.details.join(', ')}>
            {resource.details.length > 0 ? resource.details.join(', ') : SAYS[resource.kind]}
          </span>
        </div>
        {opens && (
          <div
            className={clsx('flex shrink-0 items-center', {
              'opacity-0 group-hover:opacity-100 focus-within:opacity-100': !selected
            })}
            onPointerDown={keepPress}
          >
            <button type="button" className={ACTION} title="Open its settings" onClick={handleOpen}>
              <i className="fa-solid fa-arrow-up-right-from-square text-[11px]" />
            </button>
          </div>
        )}
      </div>
      <div className="mt-auto flex min-w-0 flex-wrap items-center gap-1.5 overflow-hidden">
        <SitemapChip icon="fa-solid fa-bolt">{plural(usedBy, 'action')}</SitemapChip>
        {writtenBy > 0 && (
          <SitemapChip
            icon="fa-solid fa-pen"
            className="border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
            title="Actions that change it, send through it or call it"
          >
            {`${String(writtenBy)} write${writtenBy === 1 ? 's' : ''}`}
          </SitemapChip>
        )}
      </div>
    </div>
  );
};

export default MapResourceNode;

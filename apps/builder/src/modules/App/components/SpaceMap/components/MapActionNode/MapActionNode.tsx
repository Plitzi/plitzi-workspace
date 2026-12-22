import clsx from 'clsx';
import { useCallback } from 'react';

import { CARD_TONES, ORIGIN_ICONS, toneOfOrigin } from '../../helpers/cardTones';
import SitemapChip from '../SitemapChip';

import type { MapActionEntry } from '../../types';
import type { SpaceMapTrigger } from '@plitzi/sdk-authoring';
import type { MouseEvent, PointerEvent } from 'react';

export type MapActionNodeProps = {
  entry: MapActionEntry;
  selected: boolean;
  /** Its editor, in the Server view. */
  onOpen?: (identifier: string) => void;
};

const ACTION =
  'flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-ui-fg-muted hover:bg-ui-hover hover:text-ui-fg';

const keepPress = (e: PointerEvent) => e.stopPropagation();

const ACCESS_SAID: Record<string, string> = { public: 'Anyone', session: 'Signed in', role: 'A role' };

const CAUTION =
  'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300';

/** One way into the action, as a chip: who calls it, its clock, its webhook — dimmed when switched off. */
const TriggerChip = ({ trigger }: { trigger: SpaceMapTrigger }) => {
  const off = trigger.enabled ? '' : ' (off)';
  switch (trigger.type) {
    case 'schedule':
      return (
        <SitemapChip icon="fa-regular fa-clock" title={`Runs at ${trigger.cron ?? '?'} (${trigger.timezone ?? 'UTC'})`}>
          {`${trigger.cron ?? 'Schedule'}${off}`}
        </SitemapChip>
      );
    case 'webhook':
      return trigger.signed ? (
        <SitemapChip icon="fa-solid fa-lock" title="The sender is checked by its signature">
          {`Webhook${off}`}
        </SitemapChip>
      ) : (
        <SitemapChip
          icon="fa-solid fa-lock-open"
          className={CAUTION}
          title="No signature is checked: anyone who knows the address can run it"
        >
          {`Webhook${off}`}
        </SitemapChip>
      );
    case 'render':
      return (
        <SitemapChip icon="fa-solid fa-server" title="Runs while a page is built">
          {`Page data${off}`}
        </SitemapChip>
      );
    case 'later':
      return (
        <SitemapChip icon="fa-regular fa-hourglass" title="Scheduled by a hook or by another run">
          {`Later${off}`}
        </SitemapChip>
      );
    case 'custom':
      return <SitemapChip icon="fa-solid fa-gears">{`${trigger.name ?? 'Custom'}${off}`}</SitemapChip>;
    case 'call':
      return (
        <SitemapChip icon="fa-solid fa-bolt" title="Who can run it">
          {`${ACCESS_SAID[trigger.access ?? ''] ?? 'Called'}${off}`}
        </SitemapChip>
      );
  }
};

const plural = (count: number, word: string): string => `${String(count)} ${word}${count === 1 ? '' : 's'}`;

/** A server action on the map: its name, how it starts, the tenant events handed to it, and who runs it. */
const MapActionNode = ({ entry, selected, onOpen }: MapActionNodeProps) => {
  const { action } = entry;
  const off = action.triggers.every(trigger => !trigger.enabled);

  const handleOpen = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      onOpen?.(action.id);
    },
    [action.id, onOpen]
  );

  const tone = CARD_TONES[toneOfOrigin(action.origin)];
  const runBy =
    action.calledBy.length > 0 ? plural(action.calledBy.length, 'page') : action.origin === 'unused' ? 'unused' : '';

  return (
    <div
      className={clsx(
        'group relative flex h-full flex-col gap-2 overflow-hidden rounded-xl border py-3 pr-2 pl-3 shadow-sm transition-[translate,box-shadow,border-color,background-color] duration-200 ease-out hover:shadow-md motion-safe:hover:-translate-y-0.5',
        tone.card,
        { 'opacity-70': off }
      )}
      title={action.description}
    >
      <div className="flex items-start gap-2.5">
        <span
          className={clsx(
            'flex size-8 shrink-0 items-center justify-center rounded-lg text-xs',
            off ? 'bg-ui-hover text-ui-fg-muted' : tone.icon
          )}
        >
          <i className={ORIGIN_ICONS[action.origin]} />
        </span>
        <div className="flex min-w-0 grow flex-col">
          <span className="text-ui-fg truncate text-sm font-semibold" title={action.name}>
            {action.name}
          </span>
          <span className="text-ui-fg-subtle truncate font-mono text-[11px]">
            {action.id}
            {runBy && <span className="font-sans"> · {runBy}</span>}
          </span>
        </div>
        {onOpen && (
          <div
            className={clsx('flex shrink-0 items-center', {
              'opacity-0 group-hover:opacity-100 focus-within:opacity-100': !selected
            })}
            onPointerDown={keepPress}
          >
            <button type="button" className={ACTION} title="Open its editor" onClick={handleOpen}>
              <i className="fa-solid fa-arrow-up-right-from-square text-[11px]" />
            </button>
          </div>
        )}
      </div>
      <div className="mt-auto flex min-w-0 flex-wrap items-center gap-1.5 overflow-hidden">
        {off && <SitemapChip icon="fa-solid fa-power-off">Off</SitemapChip>}
        {action.triggers.map((trigger, index) => (
          <TriggerChip key={`${trigger.type}-${String(index)}`} trigger={trigger} />
        ))}
        {action.hooks.length > 0 && (
          <SitemapChip icon="fa-regular fa-bell" title="The tenant events that run it">
            {action.hooks.join(', ')}
          </SitemapChip>
        )}
      </div>
    </div>
  );
};

export default MapActionNode;

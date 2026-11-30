import clsx from 'clsx';
import { useCallback, useState } from 'react';

import type { SpaceMapMissing } from '@plitzi/sdk-authoring';
import type { PointerEvent } from 'react';

export type MapMissingProps = {
  missing: SpaceMapMissing[];
  /** The name each page, layout or component is shown by. */
  nameOf: (id: string) => string;
  /** Brings the page a reference is on forward. */
  onShow: (from: string) => void;
};

const keepPress = (e: PointerEvent) => e.stopPropagation();

const whatOf = (entry: SpaceMapMissing): string =>
  entry.kind === 'action'
    ? `runs the action “${entry.name}”, which the space does not have`
    : `leads to ${entry.name}, which no page answers`;

const fromOf = (entry: SpaceMapMissing, nameOf: (id: string) => string): string =>
  entry.from.startsWith('hook:') ? `The tenants’ ${entry.from.slice('hook:'.length)} hook` : nameOf(entry.from);

/**
 * What the space refers to and does not have — an action no flow can run, a page no link reaches — said where the map is
 * read, each with where it is: never something a map leaves out because it has nowhere to draw it.
 */
const MapMissing = ({ missing, nameOf, onShow }: MapMissingProps) => {
  const [open, setOpen] = useState(false);

  const handleToggle = useCallback(() => setOpen(current => !current), []);

  if (missing.length === 0) {
    return null;
  }

  return (
    <div className="relative" onPointerDown={keepPress}>
      <button
        type="button"
        className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 text-xs font-medium text-amber-800 hover:border-amber-300 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
        aria-expanded={open}
        onClick={handleToggle}
      >
        <i className="fa-solid fa-link-slash text-[11px]" />
        {missing.length === 1 ? '1 reference to nothing' : `${String(missing.length)} references to nothing`}
      </button>
      {open && (
        <ul className="border-ui-line dark:bg-ui-panel absolute top-10 left-0 z-30 flex max-h-80 w-96 flex-col gap-1 overflow-y-auto rounded-xl border bg-white p-1.5 shadow-lg">
          {missing.map(entry => (
            <li key={`${entry.kind}:${entry.name}:${entry.from}:${entry.elementId ?? ''}`}>
              <button
                type="button"
                className={clsx(
                  'hover:bg-ui-hover flex w-full cursor-pointer flex-col items-start rounded-lg px-2 py-1.5 text-left'
                )}
                onClick={() => onShow(entry.from)}
              >
                <span className="text-ui-fg text-xs font-semibold">{fromOf(entry, nameOf)}</span>
                <span className="text-ui-fg-muted text-xs">
                  {entry.elementId ? `${entry.elementId} ` : ''}
                  {whatOf(entry)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default MapMissing;

import clsx from 'clsx';

import { TONE_TEXT_CLASS_NAME } from '../StatusBadge';

import type { StatusTone } from '../StatusBadge';
import type { ReactNode } from 'react';

export type StatTile = {
  label: string;
  value: ReactNode;
  /** What it is out of, when it is a count of a whole (`/3`), or its unit (` s`) — quieter, after the value. */
  of?: string;
  /** The value in a state's colour: a number that asks for a look. */
  tone?: Exclude<StatusTone, 'neutral'>;
};

export type StatTilesProps = {
  tiles: readonly StatTile[];
  className?: string;
};

/** A subject's few numbers at the top of its page, before its list: how many, how many wait, what they bring. */
const StatTiles = ({ tiles, className }: StatTilesProps) => (
  <dl className={clsx('@container', className)}>
    <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-4">
      {tiles.map(tile => (
        <div key={tile.label} className="border-ui-line bg-ui-panel flex flex-col gap-1 rounded-xl border px-4 py-3">
          <dt className="text-ui-fg-subtle text-xs">{tile.label}</dt>
          <dd
            className={clsx(
              'text-xl font-semibold tabular-nums',
              tile.tone ? TONE_TEXT_CLASS_NAME[tile.tone] : 'text-ui-fg'
            )}
          >
            {tile.value}
            {tile.of && <span className="text-ui-fg-subtle text-sm font-normal">{tile.of}</span>}
          </dd>
        </div>
      ))}
    </div>
  </dl>
);

export default StatTiles;

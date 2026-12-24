import Button from '@plitzi/plitzi-ui/Button';

import AskAgent from './components/AskAgent';
import PeerChip from './components/PeerChip';
import SketchMenu from './components/SketchMenu';
import SketchPicker from './components/SketchPicker';
import SketchSearch from './components/SketchSearch';
import { UNDO_KEYS } from '../../helpers/keys';

import type { AskAgentProps } from './components/AskAgent';
import type { SketchMenuProps } from './components/SketchMenu';
import type { SketchPickerProps } from './components/SketchPicker';
import type { SketchPeer } from '../../hooks/useSketchPresence';
import type { FormEvent } from 'react';

export type SketchToolbarProps = SketchPickerProps & {
  /** A page is selected: it can be duplicated. */
  canDuplicate: boolean;
  onDuplicatePage: () => void;
  /** Lays the sketch out in rows, nothing on anything: one change ⌘Z undoes. */
  onTidy: () => void;
  query: string;
  onQuery: (query: string) => void;
  /** How many a search found; Enter goes to the next. */
  found: number;
  onNextFound: (e: FormEvent) => void;
  /** Who else is in the sketch, and whose view this one follows. */
  peers: readonly SketchPeer[];
  following?: string;
  onFollow: (instanceId: string) => void;
  /** What the "…" holds: the open sketch's, once it is read. */
  menu?: SketchMenuProps;
  /** Where an agent asked from here works: the open sketch, and the page in hand. */
  agent?: AskAgentProps;
};

/**
 * Along the sketch's top, its whole width, beside its tools: which sketch, who else is in it, finding on it, and the
 * rest of the sketch's own behind "…". What is put on it is the rail's; its zoom is the minimap's and the header's.
 * One row however wide the window: as wide as what it holds on a wide one, the whole width below 1080 px, and
 * narrower still finding folds into a button and the actions keep their icons alone — measured on the room it has
 * (the `@container` around it), never on itself.
 */
const SketchToolbar = ({
  canDuplicate,
  onDuplicatePage,
  onTidy,
  query,
  onQuery,
  found,
  onNextFound,
  peers,
  following,
  onFollow,
  menu,
  agent,
  ...picker
}: SketchToolbarProps) => (
  <div
    role="toolbar"
    aria-label="Sketch"
    className="border-ui-line bg-ui-panel pointer-events-auto relative z-10 flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 shadow-md *:shrink-0 @min-[1080px]:w-fit"
  >
    <SketchPicker {...picker} />
    <Button
      size="xs"
      intent="secondary"
      iconPlacement="before"
      aria-label="Duplicate page"
      title="Duplicate the selected page"
      disabled={!canDuplicate}
      onClick={onDuplicatePage}
    >
      <Button.Icon icon="fa-regular fa-clone" />
      <span className="@max-4xl:hidden">Duplicate page</span>
    </Button>
    <Button
      size="xs"
      intent="secondary"
      iconPlacement="before"
      aria-label="Tidy up"
      title={`Tidy up: arrange the sketch in rows without overlaps. ${UNDO_KEYS} undoes it`}
      onClick={onTidy}
    >
      <Button.Icon icon="fa-solid fa-table-cells-large" />
      <span className="@max-4xl:hidden">Tidy up</span>
    </Button>
    {agent && <AskAgent {...agent} />}
    {peers.length > 0 && (
      <div role="group" aria-label="Also here" className="flex items-center gap-1">
        {peers.map(peer => (
          <PeerChip key={peer.instanceId} peer={peer} following={following === peer.instanceId} onFollow={onFollow} />
        ))}
      </div>
    )}
    {/* What gives way when the room runs out: the search field narrows, the rest keeps its size. */}
    <div className="ml-auto flex min-w-0 shrink! items-center gap-2">
      <SketchSearch query={query} onQuery={onQuery} found={found} onNextFound={onNextFound} />
      {menu && <SketchMenu {...menu} />}
    </div>
  </div>
);

export default SketchToolbar;

import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';

import AskAgent from './components/AskAgent';
import PeerChip from './components/PeerChip';
import SketchMenu from './components/SketchMenu';
import SketchPicker from './components/SketchPicker';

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
 * Along the sketch's top, beside its tools: which sketch, who else is in it, finding on it, and the rest of the sketch's
 * own behind "…". What is put on it is the rail's; its zoom is the minimap's and the header's.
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
    className="border-ui-line bg-ui-panel absolute top-3 left-16 z-10 flex max-w-[calc(100%-24rem)] flex-wrap items-center gap-2 rounded-lg border px-2 py-1.5 shadow-md"
  >
    <SketchPicker {...picker} />
    <Button size="xs" intent="secondary" disabled={!canDuplicate} onClick={onDuplicatePage}>
      Duplicate page
    </Button>
    <Button
      size="xs"
      intent="secondary"
      title="Tidy up: the sketch laid out in rows, nothing on anything — ⌘Z undoes it"
      onClick={onTidy}
    >
      <Button.Icon icon="fa-solid fa-table-cells-large" />
      Tidy up
    </Button>
    {agent && <AskAgent {...agent} />}
    {peers.length > 0 && (
      <div role="group" aria-label="Also here" className="flex items-center gap-1">
        {peers.map(peer => (
          <PeerChip key={peer.instanceId} peer={peer} following={following === peer.instanceId} onFollow={onFollow} />
        ))}
      </div>
    )}
    <form role="search" className="flex items-center gap-1" onSubmit={onNextFound}>
      <Input
        size="xs"
        aria-label="Find on the sketch"
        placeholder="Find: words, kind, token"
        value={query}
        onChange={onQuery}
      />
      {query !== '' && (
        <span className="text-ui-fg-subtle text-xs tabular-nums" aria-live="polite">{`${String(found)} found`}</span>
      )}
    </form>
    {menu && <SketchMenu {...menu} />}
  </div>
);

export default SketchToolbar;

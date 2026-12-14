import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';

import AddObjectButton from './components/AddObjectButton';
import PeerChip from './components/PeerChip';
import SketchPicker from './components/SketchPicker';
import { KIND_TOOLS } from '../../helpers/kinds';

import type { SketchPickerProps } from './components/SketchPicker';
import type { SketchPeer } from '../../hooks/useSketchPresence';
import type { SketchObjectKind } from '@plitzi/sdk-shared/sketch';
import type { FormEvent } from 'react';

export type SketchToolbarProps = SketchPickerProps & {
  /** A page is selected: objects are added to it. */
  canAdd: boolean;
  onAdd: (kind: SketchObjectKind) => void;
  onAddPage: () => void;
  onDuplicatePage: () => void;
  onAddNote: () => void;
  canGroup: boolean;
  onGroup: () => void;
  showLinks: boolean;
  onToggleLinks: () => void;
  layersOpen: boolean;
  onToggleLayers: () => void;
  query: string;
  onQuery: (query: string) => void;
  /** How many a search found; Enter goes to the next. */
  found: number;
  onNextFound: (e: FormEvent) => void;
  /** Who else is in the sketch, and whose view this one follows. */
  peers: readonly SketchPeer[];
  following?: string;
  onFollow: (instanceId: string) => void;
};

/**
 * The sketch's own commands, floating over it: which sketch, what to add, grouping, the links and the layers. Its zoom
 * and undo are the header's.
 */
const SketchToolbar = ({
  canAdd,
  onAdd,
  onAddPage,
  onDuplicatePage,
  onAddNote,
  canGroup,
  onGroup,
  showLinks,
  onToggleLinks,
  layersOpen,
  onToggleLayers,
  query,
  onQuery,
  found,
  onNextFound,
  peers,
  following,
  onFollow,
  ...picker
}: SketchToolbarProps) => (
  <div
    role="toolbar"
    aria-label="Sketch"
    className="border-ui-line bg-ui-panel absolute top-3 left-3 z-10 flex max-w-[calc(100%-24px)] flex-wrap items-center gap-2 rounded-lg border px-2 py-1.5 shadow-md"
  >
    <SketchPicker {...picker} />
    <div className="flex items-center gap-1">
      {KIND_TOOLS.map(tool => (
        <AddObjectButton
          key={tool.kind}
          kind={tool.kind}
          icon={tool.icon}
          label={tool.label}
          disabled={!canAdd}
          onAdd={onAdd}
        />
      ))}
    </div>
    <div className="flex items-center gap-1">
      <Button size="xs" intent="secondary" onClick={onAddPage}>
        New page
      </Button>
      <Button size="xs" intent="secondary" disabled={!canAdd} onClick={onDuplicatePage}>
        Duplicate page
      </Button>
      <Button size="xs" intent="secondary" onClick={onAddNote}>
        Note
      </Button>
      <Button
        size="xs"
        intent="secondary"
        disabled={!canGroup}
        title="Make a layer of what is selected (⌘G)"
        onClick={onGroup}
      >
        Group
      </Button>
      <Button
        size="xs"
        intent={showLinks ? 'primary' : 'secondary'}
        aria-pressed={showLinks}
        title="Show where each link goes"
        onClick={onToggleLinks}
      >
        Links
      </Button>
      <Button
        size="xs"
        intent={layersOpen ? 'primary' : 'secondary'}
        aria-pressed={layersOpen}
        title="The page's layers"
        onClick={onToggleLayers}
      >
        Layers
      </Button>
    </div>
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
  </div>
);

export default SketchToolbar;

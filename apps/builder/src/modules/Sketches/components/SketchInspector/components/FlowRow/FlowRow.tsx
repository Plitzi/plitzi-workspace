import Button from '@plitzi/plitzi-ui/Button';
import { useCallback } from 'react';

import type { SketchFlow } from '@plitzi/sdk-shared/sketch';

export type FlowRowProps = {
  flow: SketchFlow;
  /** Its pages' titles, by id. */
  titles: Record<string, string>;
  onPlay: (pageId: string) => void;
  onDelete: (flowId: string) => void;
  /** Its pages, in order, as a PDF. */
  onExport: (title: string, pageIds: readonly string[]) => void;
};

/** A flow of the sketch: its pages in order, played from its first, deleted. */
const FlowRow = ({ flow, titles, onPlay, onDelete, onExport }: FlowRowProps) => {
  const handlePlay = useCallback(() => onPlay(flow.startPageId), [flow.startPageId, onPlay]);

  const handleDelete = useCallback(() => onDelete(flow.id), [flow.id, onDelete]);

  const handleExport = useCallback(
    () => onExport(flow.name, [...new Set([flow.startPageId, ...flow.pageIds])]),
    [flow.name, flow.pageIds, flow.startPageId, onExport]
  );

  return (
    <li className="flex items-center gap-2 text-xs">
      <span className="text-ui-fg min-w-0 grow truncate">
        {`${flow.name}: ${flow.pageIds.map(id => titles[id] ?? id).join(' → ')}`}
      </span>
      <Button size="xs" intent="secondary" aria-label={`Play ${flow.name}`} onClick={handlePlay}>
        <Button.Icon icon="fa-solid fa-play" />
      </Button>
      <Button size="xs" intent="secondary" aria-label={`Export ${flow.name} as a PDF`} onClick={handleExport}>
        <Button.Icon icon="fa-solid fa-file-pdf" />
      </Button>
      <Button size="xs" intent="secondary" aria-label={`Delete ${flow.name}`} onClick={handleDelete}>
        <Button.Icon icon="fa-regular fa-trash-can" />
      </Button>
    </li>
  );
};

export default FlowRow;

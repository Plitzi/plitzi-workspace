import Button from '@plitzi/plitzi-ui/Button';
import { useCallback, useMemo } from 'react';

import ArrangeButton from './components/ArrangeButton';
import NodeInspector from './components/NodeInspector';
import PageInspector from './components/PageInspector';
import PartInspector from './components/PartInspector';
import SketchOverview from './components/SketchOverview';
import { ARRANGEMENTS, arrangeOperations } from '../../helpers/arrange';

import type { Arrangement } from '../../helpers/arrange';
import type { SketchSelection } from '../../helpers/selection';
import type { SketchSpace } from '@plitzi/sdk-authoring';
import type { Sketch, SketchIssue, SketchOperation, SketchPage, SketchUsageRead } from '@plitzi/sdk-shared/sketch';

export type SketchInspectorProps = {
  sketch: Sketch;
  pages: Record<string, SketchPage>;
  selection: SketchSelection;
  problems: Record<string, SketchIssue[]>;
  space: SketchSpace;
  usage?: SketchUsageRead;
  change: (operations: SketchOperation[], options?: { mergeKey?: string }) => void;
  onDone: () => void;
  onDelete: () => void;
  onGroup: () => void;
  onPlay: (pageId: string) => void;
  /** A page chosen to be made a page of the space. */
  onConvert: (pageId: string) => void;
  /** Pages of the sketch, in order, as a PDF. */
  onExport: (title: string, pageIds: readonly string[]) => void;
};

const NONE: SketchIssue[] = [];

/**
 * What is selected, floating over the sketch to change by its values — an object, a layer, a page, a note or a
 * reference; the sketch itself when nothing is — beside the builder's own sidebars, which stay as they are.
 */
const SketchInspector = ({
  sketch,
  pages,
  selection,
  problems,
  space,
  usage,
  change,
  onDone,
  onDelete,
  onGroup,
  onPlay,
  onConvert,
  onExport
}: SketchInspectorProps) => {
  const page =
    selection?.kind === 'page' && Object.hasOwn(pages, selection.pageId) ? pages[selection.pageId] : undefined;
  const nodes = useMemo(
    () => (page && selection?.kind === 'page' ? selection.nodeIds.filter(id => Object.hasOwn(page.nodes, id)) : []),
    [page, selection]
  );
  const pageProblems = page ? (problems[page.id] ?? NONE) : NONE;
  const note = selection?.kind === 'note' ? sketch.notes.find(each => each.id === selection.noteId) : undefined;
  const reference =
    selection?.kind === 'reference' ? sketch.references.find(each => each.id === selection.referenceId) : undefined;
  const others = sketch.pageIds.flatMap(id => (Object.hasOwn(pages, id) ? [{ id, title: pages[id].title }] : []));

  const handleArrange = useCallback(
    (how: Arrangement) => {
      if (page) {
        const operations = arrangeOperations(page, nodes, how);
        if (operations.length > 0) {
          change(operations);
        }
      }
    },
    [change, nodes, page]
  );

  return (
    <aside
      aria-label="Selected"
      className="border-ui-line bg-ui-panel absolute top-3 right-3 z-10 flex max-h-[calc(100%-24px)] w-72 flex-col gap-3 overflow-y-auto rounded-lg border p-3 shadow-md"
    >
      {!selection && (
        <SketchOverview
          sketch={sketch}
          pages={pages}
          usage={usage}
          change={change}
          onDone={onDone}
          onPlay={onPlay}
          onExport={onExport}
        />
      )}
      {page && nodes.length === 0 && (
        <PageInspector
          page={page}
          pages={pages}
          problems={pageProblems.filter(problem => problem.nodeId === undefined)}
          space={space}
          change={change}
          onDone={onDone}
          onDelete={onDelete}
          onConvert={onConvert}
          onExport={onExport}
        />
      )}
      {page && nodes.length === 1 && (
        <NodeInspector
          key={nodes[0]}
          page={page}
          node={page.nodes[nodes[0]]}
          pages={others}
          problems={pageProblems.filter(problem => problem.nodeId === nodes[0])}
          space={space}
          change={change}
          onDone={onDone}
          onDelete={onDelete}
        />
      )}
      {page && nodes.length > 1 && (
        <>
          <h3 className="text-ui-fg text-sm font-semibold">{`${String(nodes.length)} selected`}</h3>
          <p className="text-ui-fg-subtle text-xs">Drag one to move them together; arrows nudge them, ⇧ by 10.</p>
          <div role="group" aria-label="Line them up" className="flex flex-wrap gap-1">
            {ARRANGEMENTS.map(each => (
              <ArrangeButton
                key={each.id}
                how={each.id}
                icon={each.icon}
                label={each.label}
                onArrange={handleArrange}
              />
            ))}
          </div>
          <Button size="xs" intent="secondary" onClick={onGroup}>
            Make a layer of them
          </Button>
          <Button size="xs" intent="danger" onClick={onDelete}>
            Delete
          </Button>
        </>
      )}
      {note && <PartInspector part={{ kind: 'note', note }} change={change} onDone={onDone} onDelete={onDelete} />}
      {reference && (
        <PartInspector part={{ kind: 'reference', reference }} change={change} onDone={onDone} onDelete={onDelete} />
      )}
    </aside>
  );
};

export default SketchInspector;

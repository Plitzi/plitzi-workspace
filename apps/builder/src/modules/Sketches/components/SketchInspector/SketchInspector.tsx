import Button from '@plitzi/plitzi-ui/Button';
import { useCallback, useMemo } from 'react';

import ArrangeButton from './components/ArrangeButton';
import KeepBlock from './components/KeepBlock';
import NodeInspector from './components/NodeInspector';
import PageInspector from './components/PageInspector';
import PartInspector from './components/PartInspector';
import { ARRANGEMENTS, arrangeOperations } from '../../helpers/arrange';
import { isLoose } from '../../helpers/landing';

import type { Arrangement } from '../../helpers/arrange';
import type { SketchSelection } from '../../helpers/selection';
import type { SketchVariation } from '../../helpers/variations';
import type { SketchSpace } from '@plitzi/sdk-authoring';
import type { Sketch, SketchIssue, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

export type SketchInspectorProps = {
  sketch: Sketch;
  pages: Record<string, SketchPage>;
  selection: SketchSelection;
  problems: Record<string, SketchIssue[]>;
  space: SketchSpace;
  change: (operations: SketchOperation[], options?: { mergeKey?: string }) => readonly SketchIssue[];
  onDone: () => void;
  onDelete: () => void;
  onGroup: () => void;
  /** A page chosen to be made a page of the space. */
  onConvert: (pageId: string) => void;
  /** Another take on the page in hand, made beside it — or why it cannot be. */
  onVary: (variation: SketchVariation) => string | undefined;
};

const NONE: SketchIssue[] = [];

/**
 * What is selected, floating over the sketch to change by its values — an object, a layer, a page, a note or a
 * reference — beside the builder's own sidebars, which stay as they are. Nothing selected, nothing shown: the sketch's
 * own is its toolbar's.
 */
const SketchInspector = ({
  sketch,
  pages,
  selection,
  problems,
  space,
  change,
  onDone,
  onDelete,
  onGroup,
  onConvert,
  onVary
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
  const others = sketch.pageIds.flatMap(id =>
    Object.hasOwn(pages, id) && !isLoose(pages[id]) ? [{ id, title: pages[id].title }] : []
  );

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

  if (!selection) {
    return null;
  }

  return (
    <aside
      aria-label="Selected"
      className="border-ui-line bg-ui-panel absolute top-3 right-3 z-10 flex max-h-[calc(100%-200px)] w-72 flex-col gap-3 overflow-y-auto rounded-lg border p-3 shadow-md"
    >
      {page && nodes.length === 0 && isLoose(page) && (
        <>
          <h3 className="text-ui-fg text-sm font-semibold">Loose on the sketch</h3>
          <p className="text-ui-fg-subtle text-xs">
            What is put down outside every page, to sort by hand: drag any of it onto a page, or into a layer of one. It
            is never part of the space.
          </p>
        </>
      )}
      {page && nodes.length === 0 && !isLoose(page) && (
        <PageInspector
          page={page}
          sketch={sketch}
          pages={pages}
          problems={pageProblems.filter(problem => problem.nodeId === undefined)}
          space={space}
          change={change}
          onDone={onDone}
          onDelete={onDelete}
          onConvert={onConvert}
          onVary={onVary}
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
          <KeepBlock page={page} ids={nodes} suggested="A block" change={change} />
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

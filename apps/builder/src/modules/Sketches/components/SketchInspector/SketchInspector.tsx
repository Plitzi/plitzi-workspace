import { use, useCallback, useMemo, useState } from 'react';

import { sketchPageOverlaps } from '@plitzi/sdk-authoring';
import { isCommentPending } from '@plitzi/sdk-shared/comments';
import AttentionMark from '@pmodules/App/components/AttentionMark';
import ViewTabs from '@pmodules/App/components/ViewTabs';
import CommentsContext from '@pmodules/Comments/CommentsContext';
import { shiftKey } from '@pmodules/Keyboard';

import ArrangeButton from './components/ArrangeButton';
import InspectorAction from './components/InspectorAction';
import InspectorComments from './components/InspectorComments';
import { threadsOn } from './components/InspectorComments/helpers';
import InspectorIssues from './components/InspectorIssues';
import KeepBlock from './components/KeepBlock';
import NodeInspector from './components/NodeInspector';
import PageInspector from './components/PageInspector';
import PartInspector from './components/PartInspector';
import { ARRANGEMENTS, arrangeOperations } from '../../helpers/arrange';
import { INSPECTOR_TABS } from '../../helpers/inspectorTabs';
import { SKETCH_ACTION_SAID, UNDO_KEYS } from '../../helpers/keys';
import { isLoose } from '../../helpers/landing';

import type { Arrangement } from '../../helpers/arrange';
import type { InspectorTab } from '../../helpers/inspectorTabs';
import type { SketchSelection } from '../../helpers/selection';
import type { SketchVariation } from '../../helpers/variations';
import type { SketchSpace } from '@plitzi/sdk-authoring';
import type { Sketch, SketchIssue, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';
import type { ReactNode } from 'react';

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
  /** What it shows of a page or a layer or object: kept as the selection changes, and asked for by the sketch's marks. */
  tab: InspectorTab;
  onTab: (tab: InspectorTab) => void;
  /** Asks for a new comment's field, counted: each ask puts the pointer there. */
  composing: number;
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
  onVary,
  tab,
  onTab,
  composing
}: SketchInspectorProps) => {
  const page =
    selection?.kind === 'page' && Object.hasOwn(pages, selection.pageId) ? pages[selection.pageId] : undefined;
  const nodes = useMemo(
    () => (page && selection?.kind === 'page' ? selection.nodeIds.filter(id => Object.hasOwn(page.nodes, id)) : []),
    [page, selection]
  );
  const pageProblems = page ? (problems[page.id] ?? NONE) : NONE;
  const { threads } = use(CommentsContext);
  // A page, or one layer or object on it: what it is, what reads wrong on it and its comments, each a tab of its own.
  const inspected = page && !isLoose(page) && nodes.length <= 1 ? page : undefined;
  const nodeId = nodes.length === 1 ? nodes[0] : undefined;
  const issues = useMemo(
    () => (nodeId === undefined ? pageProblems : pageProblems.filter(problem => problem.nodeId === nodeId)),
    [nodeId, pageProblems]
  );
  const overlaps = useMemo(
    () => (inspected && nodeId === undefined ? sketchPageOverlaps({ sketch, pages }, inspected.id).length : 0),
    [inspected, nodeId, pages, sketch]
  );
  const waiting = useMemo(
    () =>
      inspected
        ? threadsOn(threads, inspected, nodeId).reduce(
            (sum, group) => sum + group.threads.filter(thread => isCommentPending(thread.status)).length,
            0
          )
        : 0,
    [inspected, nodeId, threads]
  );
  const open = issues.filter(problem => !problem.intended).length + overlaps;
  const tabs = useMemo(() => {
    const marks: Partial<Record<InspectorTab, ReactNode>> = {
      issues: open > 0 && <AttentionMark count={open} label={`${String(open)} to look at`} />,
      comments: waiting > 0 && <AttentionMark count={waiting} label={`${String(waiting)} waiting`} />
    };

    return INSPECTOR_TABS.map(each => ({ ...each, mark: marks[each.id] }));
  }, [open, waiting]);
  const showProperties = !inspected || tab === 'properties';
  const note = selection?.kind === 'note' ? sketch.notes.find(each => each.id === selection.noteId) : undefined;
  const reference =
    selection?.kind === 'reference' ? sketch.references.find(each => each.id === selection.referenceId) : undefined;
  const others = sketch.pageIds.flatMap(id =>
    Object.hasOwn(pages, id) && !isLoose(pages[id]) ? [{ id, title: pages[id].title }] : []
  );

  const [keeping, setKeeping] = useState(false);

  const handleKeeping = useCallback(() => setKeeping(previous => !previous), []);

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
      className="border-ui-line bg-ui-panel relative z-10 flex max-h-full min-h-0 w-80 flex-col gap-2.5 overflow-y-auto rounded-lg border p-2.5 shadow-md *:shrink-0"
    >
      {inspected && <ViewTabs tabs={tabs} selected={tab} onSelect={onTab} label="What to show" />}
      {inspected && tab === 'issues' && (
        <InspectorIssues
          page={inspected}
          sketch={sketch}
          pages={pages}
          nodeId={nodeId}
          problems={issues}
          change={change}
        />
      )}
      {inspected && tab === 'comments' && <InspectorComments page={inspected} nodeId={nodeId} composing={composing} />}
      {page && nodes.length === 0 && isLoose(page) && (
        <>
          <h3 className="text-ui-fg text-sm font-semibold">Outside the pages</h3>
          <p className="text-ui-fg-subtle text-xs">
            Things placed outside every page. Drag them onto a page or into one of its layers. They are never added to
            the space.
          </p>
        </>
      )}
      {showProperties && page && nodes.length === 0 && !isLoose(page) && (
        <PageInspector
          page={page}
          pages={pages}
          space={space}
          change={change}
          onDone={onDone}
          onDelete={onDelete}
          onConvert={onConvert}
          onVary={onVary}
        />
      )}
      {showProperties && page && nodes.length === 1 && (
        <NodeInspector
          key={nodes[0]}
          page={page}
          node={page.nodes[nodes[0]]}
          pages={others}
          space={space}
          change={change}
          onDone={onDone}
          onDelete={onDelete}
        />
      )}
      {page && nodes.length > 1 && (
        <>
          <div className="flex items-center gap-0.5">
            <h3 className="text-ui-fg grow text-sm font-semibold">{`${String(nodes.length)} selected`}</h3>
            <InspectorAction
              icon="fa-regular fa-object-group"
              label={`Turn them into a layer (${SKETCH_ACTION_SAID.group.keys})`}
              onAct={onGroup}
            />
            <InspectorAction
              icon="fa-regular fa-bookmark"
              label="Save them as a block, to use again from the library"
              pressed={keeping}
              onAct={handleKeeping}
            />
            <InspectorAction
              icon="fa-regular fa-trash-can"
              label={`Delete them. ${UNDO_KEYS} brings them back`}
              danger
              onAct={onDelete}
            />
          </div>
          {keeping && <KeepBlock page={page} ids={nodes} suggested="A block" change={change} />}
          <p className="text-ui-fg-subtle text-xs">
            Drag one to move them all. Use the arrow keys to move by 1, or with {shiftKey} by 10.
          </p>
          <div role="group" aria-label="Align" className="flex flex-wrap gap-1">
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

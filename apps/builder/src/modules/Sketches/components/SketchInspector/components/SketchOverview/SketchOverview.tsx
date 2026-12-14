import Button from '@plitzi/plitzi-ui/Button';
import { useCallback, useMemo } from 'react';

import { sketchTidy } from '@plitzi/sdk-authoring';

import FlowRow from '../FlowRow';
import InspectorField from '../InspectorField';
import NewSpaceForm from '../NewSpaceForm';
import UntouchedPages from '../UntouchedPages';

import type { Sketch, SketchOperation, SketchPage, SketchUsageRead } from '@plitzi/sdk-shared/sketch';

export type SketchOverviewProps = {
  sketch: Sketch;
  pages: Record<string, SketchPage>;
  usage?: SketchUsageRead;
  change: (operations: SketchOperation[], options?: { mergeKey?: string }) => void;
  onDone: () => void;
  onPlay: (pageId: string) => void;
};

const megabytes = (bytes: number): string => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/** The sketch itself, nothing selected: its title, its flows, and how much of the plan the space's sketches use. */
const SketchOverview = ({ sketch, pages, usage, change, onDone, onPlay }: SketchOverviewProps) => {
  const titles = useMemo(() => Object.fromEntries(Object.values(pages).map(page => [page.id, page.title])), [pages]);

  const handleTitle = useCallback(
    (_name: string, value: string) => {
      if (value.trim() !== '') {
        change([{ op: 'updateSketch', title: value }], { mergeKey: `${sketch.id}:title` });
      }
    },
    [change, sketch.id]
  );

  const handleTidy = useCallback(() => {
    const moves = sketchTidy({ sketch, pages });
    if (moves.length > 0) {
      change(moves);
    }
  }, [change, pages, sketch]);

  const handleDeleteFlow = useCallback((flowId: string) => change([{ op: 'deleteFlow', id: flowId }]), [change]);

  return (
    <>
      <h3 className="text-ui-fg text-sm font-semibold">Sketch</h3>
      <InspectorField name="title" label="Title" value={sketch.title} onChange={handleTitle} onDone={onDone} />
      <NewSpaceForm sketch={sketch} pages={pages} />
      <Button
        size="xs"
        intent="secondary"
        title="Lay the sketch out in rows, nothing on anything — ⌘Z undoes it"
        onClick={handleTidy}
      >
        Tidy up the sketch
      </Button>
      <UntouchedPages sketch={sketch} pages={pages} change={change} />
      <h4 className="text-ui-fg text-xs font-semibold">Flows</h4>
      {sketch.flows.length === 0 && (
        <p className="text-ui-fg-subtle text-xs">
          Pick a page and start a flow there; a button or a link goes to another page with “Goes to”.
        </p>
      )}
      {sketch.flows.length > 0 && (
        <ul className="flex flex-col gap-2">
          {sketch.flows.map(flow => (
            <FlowRow key={flow.id} flow={flow} titles={titles} onPlay={onPlay} onDelete={handleDeleteFlow} />
          ))}
        </ul>
      )}
      {usage && (
        <p className="text-ui-fg-subtle text-xs">
          {`${String(usage.sketches)} of ${usage.allowance.sketches === null ? 'any number of' : String(usage.allowance.sketches)} sketches · pictures ${megabytes(usage.pictureBytes)}${usage.allowance.pictureBytes === null ? '' : ` of ${megabytes(usage.allowance.pictureBytes)}`}`}
        </p>
      )}
      <p className="text-ui-fg-subtle text-xs">
        Nothing on a sketch changes the space. Paste or drop a picture to keep it here; it never reaches the space.
      </p>
    </>
  );
};

export default SketchOverview;

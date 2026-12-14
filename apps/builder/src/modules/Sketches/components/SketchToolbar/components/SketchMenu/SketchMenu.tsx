import Button from '@plitzi/plitzi-ui/Button';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import FlowRow from '../../../SketchInspector/components/FlowRow';
import NewSpaceForm from '../../../SketchInspector/components/NewSpaceForm';
import UntouchedPages from '../../../SketchInspector/components/UntouchedPages';

import type { Sketch, SketchOperation, SketchPage, SketchUsageRead } from '@plitzi/sdk-shared/sketch';

export type SketchMenuProps = {
  sketch: Sketch;
  pages: Record<string, SketchPage>;
  usage?: SketchUsageRead;
  change: (operations: SketchOperation[]) => void;
  onPlay: (pageId: string) => void;
};

const megabytes = (bytes: number): string => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/**
 * The rest of the sketch's own, behind "…" at the end of its toolbar — what neither the picker (its name) nor the rail
 * (tidying it) holds: a new space of its pages, its flows, the pages nobody touches, and what the plan allows. Nothing
 * stands open beside the sketch while nothing is selected.
 */
const SketchMenu = ({ sketch, pages, usage, change, onPlay }: SketchMenuProps) => {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const titles = useMemo(() => Object.fromEntries(Object.values(pages).map(page => [page.id, page.title])), [pages]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    // Closed by a press anywhere else — but not in a dialog it opened (clearing untouched pages asks first).
    const handleDown = (e: PointerEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      if (target && !root.current?.contains(target) && !target.closest('[role="dialog"]')) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleDown, true);
    window.addEventListener('keydown', handleKey);

    return () => {
      window.removeEventListener('pointerdown', handleDown, true);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const handleToggle = useCallback(() => setOpen(current => !current), []);

  const handlePlay = useCallback(
    (pageId: string) => {
      setOpen(false);
      onPlay(pageId);
    },
    [onPlay]
  );

  const handleDeleteFlow = useCallback((flowId: string) => change([{ op: 'deleteFlow', id: flowId }]), [change]);

  return (
    <div ref={root} className="relative">
      <Button
        size="xs"
        intent="secondary"
        title="More of this sketch: a new space of its pages, its flows"
        aria-label="More of this sketch"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={handleToggle}
      >
        <Button.Icon icon="fa-solid fa-ellipsis" />
      </Button>
      {open && (
        <div
          role="dialog"
          aria-label="More of this sketch"
          className="border-ui-line bg-ui-panel absolute top-full right-0 z-30 mt-2 flex max-h-[70vh] w-72 flex-col gap-3 overflow-y-auto rounded-lg border p-3 shadow-md"
        >
          <NewSpaceForm sketch={sketch} pages={pages} />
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
                <FlowRow key={flow.id} flow={flow} titles={titles} onPlay={handlePlay} onDelete={handleDeleteFlow} />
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
        </div>
      )}
    </div>
  );
};

export default SketchMenu;

import Button from '@plitzi/plitzi-ui/Button';
import { useCallback } from 'react';

import InspectorField from './components/InspectorField';
import { objectFieldAction, pageFieldAction } from '../../helpers/inspector';

import type { SketchAction } from '../../helpers/sketchState';
import type { SketchObject, SketchPage } from '../../model';

export type SketchInspectorProps = {
  page: SketchPage;
  /** The page's objects selected: one is edited here, several are said and removed together. */
  objects: SketchObject[];
  change: (action: SketchAction, mergeKey?: string) => void;
  onDone: () => void;
  onRemove: () => void;
  onRemovePage: () => void;
};

/**
 * What is selected, floating over the sketch to change by its values — an object's words, the space's classes, its
 * look and its box; a page's — beside the builder's own sidebars, which stay as they are on a page's canvas.
 */
const SketchInspector = ({ page, objects, change, onDone, onRemove, onRemovePage }: SketchInspectorProps) => {
  const [object] = objects;

  const handleObjectField = useCallback(
    (name: string, value: string) => {
      const action = objects.length === 1 ? objectFieldAction(page, objects[0], name, value) : undefined;
      if (action) {
        change(action, `${objects[0].id}:${name}`);
      }
    },
    [change, objects, page]
  );

  const handlePageField = useCallback(
    (name: string, value: string) => {
      const action = pageFieldAction(page, name, value);
      if (action) {
        change(action, `${page.id}:${name}`);
      }
    },
    [change, page]
  );

  return (
    <aside
      aria-label="Selected"
      className="border-ui-line bg-ui-panel absolute top-3 right-3 flex max-h-[calc(100%-24px)] w-64 flex-col gap-3 overflow-y-auto rounded-lg border p-3 shadow-md"
    >
      {objects.length === 0 && (
        <>
          <h3 className="text-ui-fg text-sm font-semibold">Page</h3>
          <InspectorField name="title" label="Title" value={page.title} onChange={handlePageField} onDone={onDone} />
          <div className="grid grid-cols-2 gap-2">
            <InspectorField
              name="width"
              label="Width"
              kind="number"
              value={page.width}
              onChange={handlePageField}
              onDone={onDone}
            />
            <InspectorField
              name="height"
              label="Height"
              kind="number"
              value={page.height}
              onChange={handlePageField}
              onDone={onDone}
            />
          </div>
          <p className="text-ui-fg-subtle text-xs">
            Drag the page by its title. Add objects from the toolbar: they land in the middle of what is in view.
          </p>
          <Button size="xs" intent="danger" onClick={onRemovePage}>
            Delete page
          </Button>
        </>
      )}
      {objects.length > 1 && (
        <>
          <h3 className="text-ui-fg text-sm font-semibold">{`${String(objects.length)} objects`}</h3>
          <p className="text-ui-fg-subtle text-xs">Drag one to move them together; arrows nudge them, ⇧ by 10.</p>
          <Button size="xs" intent="danger" onClick={onRemove}>
            Delete
          </Button>
        </>
      )}
      {objects.length === 1 && (
        <>
          <h3 className="text-ui-fg text-sm font-semibold first-letter:uppercase">{object.kind}</h3>
          {object.kind !== 'shape' && (
            <InspectorField
              name="text"
              label={object.kind === 'image' ? 'Picture address' : 'Words'}
              kind={object.kind === 'image' ? 'text' : 'textarea'}
              value={object.text}
              onChange={handleObjectField}
              onDone={onDone}
            />
          )}
          <InspectorField
            name="classes"
            label="Classes of the space"
            placeholder="hero-title primary"
            value={object.classes}
            onChange={handleObjectField}
            onDone={onDone}
          />
          <div className="grid grid-cols-2 gap-2">
            <InspectorField
              name="fill"
              label="Fill"
              placeholder="var(--primary)"
              value={object.look.fill ?? ''}
              onChange={handleObjectField}
              onDone={onDone}
            />
            <InspectorField
              name="color"
              label="Text colour"
              placeholder="#111"
              value={object.look.color ?? ''}
              onChange={handleObjectField}
              onDone={onDone}
            />
            <InspectorField
              name="fontSize"
              label="Text size"
              kind="number"
              value={object.look.fontSize ?? ''}
              onChange={handleObjectField}
              onDone={onDone}
            />
            <InspectorField
              name="radius"
              label="Corners"
              kind="number"
              value={object.look.radius ?? ''}
              onChange={handleObjectField}
              onDone={onDone}
            />
            <InspectorField
              name="x"
              label="X"
              kind="number"
              value={object.x}
              onChange={handleObjectField}
              onDone={onDone}
            />
            <InspectorField
              name="y"
              label="Y"
              kind="number"
              value={object.y}
              onChange={handleObjectField}
              onDone={onDone}
            />
            <InspectorField
              name="width"
              label="Width"
              kind="number"
              value={object.width}
              onChange={handleObjectField}
              onDone={onDone}
            />
            <InspectorField
              name="height"
              label="Height"
              kind="number"
              value={object.height}
              onChange={handleObjectField}
              onDone={onDone}
            />
            <InspectorField
              name="rotation"
              label="Turn (°)"
              kind="number"
              value={object.rotation}
              onChange={handleObjectField}
              onDone={onDone}
            />
          </div>
          <Button size="xs" intent="danger" onClick={onRemove}>
            Delete
          </Button>
        </>
      )}
    </aside>
  );
};

export default SketchInspector;

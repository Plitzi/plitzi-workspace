import Button from '@plitzi/plitzi-ui/Button';
import { useCallback, useMemo } from 'react';

import { SKETCH_PAGE_SIZES } from '@plitzi/sdk-authoring';
import { SKETCH_FIDELITIES, SKETCH_PAGE_WIDTHS } from '@plitzi/sdk-shared/sketch';

import { newSketchNodeId } from '../../../../helpers/ids';
import { pageFieldOperation } from '../../../../helpers/inspector';
import { UNDO_KEYS } from '../../../../helpers/keys';
import AnotherTake from '../AnotherTake';
import ChoiceField from '../ChoiceField';
import ComparePages from '../ComparePages';
import InspectorAction from '../InspectorAction';
import InspectorField from '../InspectorField';
import TryRow from '../TryRow';

import type { SketchVariation } from '../../../../helpers/variations';
import type { SketchSpace } from '@plitzi/sdk-authoring';
import type { SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

export type PageInspectorProps = {
  /** Another take on the page made beside it — or why it cannot be. */
  onVary: (variation: SketchVariation) => string | undefined;
  page: SketchPage;
  /** The sketch's pages, to compare this one with. */
  pages: Record<string, SketchPage>;
  space: SketchSpace;
  change: (operations: SketchOperation[], options?: { mergeKey?: string }) => void;
  onDone: () => void;
  onDelete: () => void;
  onConvert: (pageId: string) => void;
};

/** A page of the sketch: its title, size and note, the tokens it tries, a flow started from it, deleting it. */
const PageInspector = ({ page, pages, space, change, onDone, onDelete, onConvert, onVary }: PageInspectorProps) => {
  const untried = useMemo(
    () => Object.keys(space.colors).filter(name => !Object.hasOwn(page.tries, name)),
    [page.tries, space.colors]
  );

  const handleField = useCallback(
    (name: string, value: string) => {
      const operation = pageFieldOperation(page, name, value);
      if (operation) {
        change([operation], { mergeKey: `${page.id}:${name}` });
      }
    },
    [change, page]
  );

  const handleTry = useCallback(
    (token: string, value: string | null) =>
      change([{ op: 'updatePage', pageId: page.id, tries: { [token]: value } }], {
        mergeKey: `${page.id}:try:${token}`
      }),
    [change, page.id]
  );

  const handleAddTry = useCallback(
    (_name: string, token: string) => {
      if (token !== '') {
        change([{ op: 'updatePage', pageId: page.id, tries: { [token]: space.colors[token] ?? '' } }]);
      }
    },
    [change, page.id, space.colors]
  );

  const handleFlow = useCallback(
    () => change([{ op: 'addFlow', id: newSketchNodeId('flow'), name: page.title, startPageId: page.id }]),
    [change, page.id, page.title]
  );

  const handleConvert = useCallback(() => onConvert(page.id), [onConvert, page.id]);

  // Another width is another screen: the page takes that width, its height kept.
  const handleWidth = useCallback(
    (_name: string, value: string) => {
      const width = SKETCH_PAGE_WIDTHS.find(each => each === value);
      if (width && width !== page.breakpoint) {
        change([{ op: 'updatePage', pageId: page.id, breakpoint: width, width: SKETCH_PAGE_SIZES[width].width }]);
      }
    },
    [change, page.breakpoint, page.id]
  );

  const handleFidelity = useCallback(
    (_name: string, value: string) => {
      const fidelity = SKETCH_FIDELITIES.find(each => each === value);
      if (fidelity && fidelity !== (page.fidelity ?? 'design')) {
        change([{ op: 'updatePage', pageId: page.id, fidelity }]);
      }
    },
    [change, page.fidelity, page.id]
  );

  return (
    <>
      <div className="flex items-center gap-0.5">
        <h3 className="text-ui-fg grow text-sm font-semibold">Page</h3>
        <InspectorAction
          icon="fa-solid fa-route"
          label="Start a flow here: a prototype that plays from this page"
          onAct={handleFlow}
        />
        <InspectorAction
          icon="fa-regular fa-trash-can"
          label={`Delete the page. ${UNDO_KEYS} brings it back`}
          danger
          onAct={onDelete}
        />
      </div>
      {page.converted && (
        <p className="text-ui-fg-muted text-xs">
          {page.converted.componentId
            ? `Saved to the space’s component ${page.converted.componentId}.`
            : `Created the space’s page ${page.converted.spacePageId ?? ''}.`}
        </p>
      )}
      <Button size="xs" intent="primary" onClick={handleConvert}>
        {page.converted ? 'Add to the space again…' : 'Add to the space…'}
      </Button>
      <InspectorField name="title" label="Title" value={page.title} onChange={handleField} onDone={onDone} />
      <ChoiceField
        name="breakpoint"
        label="Width"
        value={page.breakpoint}
        options={[
          { value: 'desktop', label: 'Desktop' },
          { value: 'tablet', label: 'Tablet' },
          { value: 'phone', label: 'Phone' }
        ]}
        onChange={handleWidth}
      />
      <ChoiceField
        name="fidelity"
        label="Style"
        value={page.fidelity ?? 'design'}
        options={[
          { value: 'design', label: 'A design with the space’s tokens' },
          { value: 'wireframe', label: 'A wireframe: its structure in greys' },
          { value: 'hand-drawn', label: 'Hand-drawn: its structure in pencil' }
        ]}
        onChange={handleFidelity}
      />
      <div className="grid grid-cols-2 gap-2">
        <InspectorField
          name="width"
          label="Width"
          kind="number"
          value={page.width}
          onChange={handleField}
          onDone={onDone}
        />
        <InspectorField
          name="height"
          label="Height"
          kind="number"
          value={page.height}
          onChange={handleField}
          onDone={onDone}
        />
      </div>
      <InspectorField
        name="note"
        label="Note"
        kind="textarea"
        placeholder="What it is for or what it tries, e.g. the darker one with the table"
        value={page.note ?? ''}
        onChange={handleField}
        onDone={onDone}
      />
      <h4 className="text-ui-fg text-xs font-semibold">Tokens tried on this page</h4>
      {Object.keys(page.tries).length > 0 && (
        <ul className="flex flex-col gap-2">
          {Object.entries(page.tries).map(([token, value]) => (
            <TryRow key={token} token={token} value={value ?? ''} onChange={handleTry} onDone={onDone} />
          ))}
        </ul>
      )}
      {untried.length > 0 && (
        <ChoiceField
          name="try"
          label="Try another value of"
          value=""
          options={[
            { value: '', label: 'A colour of the space…' },
            ...untried.map(name => ({ value: name, label: name }))
          ]}
          onChange={handleAddTry}
        />
      )}
      <p className="text-ui-fg-subtle text-xs">
        This does not change the space. It only applies to this page of the sketch.
      </p>
      <ComparePages page={page} pages={pages} />
      <AnotherTake onVary={onVary} />
    </>
  );
};

export default PageInspector;

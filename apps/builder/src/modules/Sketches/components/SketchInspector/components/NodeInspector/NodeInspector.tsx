import { useCallback, useState } from 'react';

import { borderOperation, nodeFieldOperation } from '../../../../helpers/inspector';
import { UNDO_KEYS } from '../../../../helpers/keys';
import {
  borderFallbackOf,
  defaultLeadingOf,
  defaultSizeOf,
  lookFieldsOf,
  shadowChoicesOf,
  weightChoicesOf
} from '../../../../helpers/lookFields';
import { fontChoicesOf } from '../../../../helpers/quickStyle';
import AlignField from '../AlignField';
import AnchorFields from '../AnchorFields';
import AutoLayoutSection from '../AutoLayoutSection';
import ChoiceField from '../ChoiceField';
import ColorField from '../ColorField';
import InspectorAction from '../InspectorAction';
import InspectorField from '../InspectorField';
import KeepBlock from '../KeepBlock';
import OpacityField from '../OpacityField';

import type { SketchSpace } from '@plitzi/sdk-authoring';
import type { SketchIssue, SketchNode, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

export type NodeInspectorProps = {
  page: SketchPage;
  node: SketchNode;
  /** The sketch's other pages: where a link may go. */
  pages: readonly { id: string; title: string }[];
  space: SketchSpace;
  change: (operations: SketchOperation[], options?: { mergeKey?: string }) => readonly SketchIssue[];
  onDone: () => void;
  onDelete: () => void;
};

/** A layer or an object, to change by its values: what it says, the space's classes, its look, its box, its link. */
const NodeInspector = ({ page, node, pages, space, change, onDone, onDelete }: NodeInspectorProps) => {
  const [keeping, setKeeping] = useState(false);

  const handleField = useCallback(
    (name: string, value: string) => {
      const operation = nodeFieldOperation(page, node, name, value);
      if (operation) {
        change([operation], { mergeKey: `${node.id}:${name}` });
      }
    },
    [change, node, page]
  );

  // A value picked from a list is one step of undo, as a field left is.
  const handlePicked = useCallback(
    (name: string, value: string) => {
      handleField(name, value);
      onDone();
    },
    [handleField, onDone]
  );

  const handleChoice = useCallback(
    (name: string, value: string) => {
      if (name === 'linkTo' && node.type === 'object') {
        change([{ op: 'update', pageId: page.id, id: node.id, fields: { linkTo: value === '' ? null : value } }]);

        return;
      }

      if (name === 'component' && node.type === 'object') {
        change([{ op: 'update', pageId: page.id, id: node.id, fields: { component: { id: value, props: {} } } }]);
      }
    },
    [change, node, page.id]
  );

  const handleOpacity = useCallback(
    (percent: number) => handleField('opacity', percent >= 100 ? '' : String(percent / 100)),
    [handleField]
  );

  const handleAlign = useCallback(
    (align: string) => {
      handleField('textAlign', align);
      onDone();
    },
    [handleField, onDone]
  );

  // A border is its width and its colour together: either changed keeps the other.
  const handleBorder = useCallback(
    (name: string, value: string) => {
      const operation = borderOperation(
        page,
        node,
        name === 'borderWidth' ? { width: value } : { color: value },
        borderFallbackOf(space.colors)
      );
      if (operation) {
        change([operation], { mergeKey: `${node.id}:border` });
      }
    },
    [change, node, page, space.colors]
  );

  const handleKeeping = useCallback(() => setKeeping(previous => !previous), []);

  const what = node.type === 'layer' ? 'Layer' : node.kind;
  // Only what changes how it is drawn: a text has no fill, a layer no font.
  const fields = lookFieldsOf(node);
  const object = node.type === 'object' ? node : undefined;
  const layer = node.type === 'layer' ? node : undefined;

  return (
    <>
      <div className="flex items-center gap-0.5">
        <h3 className="text-ui-fg grow text-sm font-semibold first-letter:uppercase">{what}</h3>
        <InspectorAction
          icon="fa-regular fa-bookmark"
          label="Save it as a block, to use again from the library"
          pressed={keeping}
          onAct={handleKeeping}
        />
        <InspectorAction
          icon="fa-regular fa-trash-can"
          label={`Delete. ${UNDO_KEYS} brings it back`}
          danger
          onAct={onDelete}
        />
      </div>
      {keeping && (
        <KeepBlock
          page={page}
          ids={[node.id]}
          suggested={node.name ?? (node.type === 'layer' ? 'A block' : `A ${node.kind}`)}
          change={change}
        />
      )}
      <InspectorField
        name="name"
        label="Name"
        placeholder="No name"
        value={node.name ?? ''}
        onChange={handleField}
        onDone={onDone}
      />
      {object && object.kind !== 'shape' && object.kind !== 'component' && object.kind !== 'image' && (
        <InspectorField
          name="text"
          label={object.kind === 'icon' ? 'Icon' : object.kind === 'input' ? 'Label' : 'Words'}
          kind={object.kind === 'icon' ? 'text' : 'textarea'}
          value={object.text ?? ''}
          onChange={handleField}
          onDone={onDone}
        />
      )}
      {object?.kind === 'input' && (
        <InspectorField
          name="placeholder"
          label="Placeholder"
          value={object.placeholder ?? ''}
          onChange={handleField}
          onDone={onDone}
        />
      )}
      {object?.kind === 'image' && (
        <>
          <InspectorField
            name="alt"
            label="Description for people who cannot see it"
            value={object.alt ?? ''}
            onChange={handleField}
            onDone={onDone}
          />
          {!object.picture && (
            <InspectorField
              name="src"
              label="Picture from the space's media"
              value={object.src ?? ''}
              onChange={handleField}
              onDone={onDone}
            />
          )}
        </>
      )}
      {object?.kind === 'component' && (
        <ChoiceField
          name="component"
          label="Component"
          value={object.component?.id ?? ''}
          options={Object.entries(space.components).map(([id, component]) => ({ value: id, label: component.label }))}
          onChange={handleChoice}
        />
      )}
      {object && (
        <ChoiceField
          name="linkTo"
          label="Goes to"
          value={object.linkTo ?? ''}
          options={[
            { value: '', label: 'Nowhere' },
            ...pages.filter(each => each.id !== page.id).map(each => ({ value: each.id, label: each.title }))
          ]}
          onChange={handleChoice}
        />
      )}
      {object && (
        <InspectorField
          name="classes"
          label="Classes of the space"
          placeholder="None"
          value={(object.classes ?? []).join(' ')}
          onChange={handleField}
          onDone={onDone}
        />
      )}
      {layer && <AutoLayoutSection page={page} layer={layer} change={change} />}
      {/* The look by what it does — words, then the ground — then the place, each value with the control it takes. */}
      {(fields.has('font') || fields.has('color')) && (
        <section aria-label="Text" className="flex flex-col gap-1.5">
          <h4 className="text-ui-fg-subtle text-[11px] font-semibold tracking-wide uppercase">Text</h4>
          {fields.has('font') && (
            <ChoiceField
              name="font"
              label="Font"
              value={node.look.font ?? ''}
              options={fontChoicesOf(space.fonts, node.look.font)}
              onChange={handlePicked}
            />
          )}
          <div className="grid grid-cols-2 gap-1.5">
            {fields.has('fontSize') && (
              <InspectorField
                name="fontSize"
                label="Size · px"
                kind="number"
                placeholder={String(defaultSizeOf(node) ?? '')}
                value={node.look.fontSize ?? ''}
                onChange={handleField}
                onDone={onDone}
              />
            )}
            {fields.has('fontWeight') && (
              <ChoiceField
                name="fontWeight"
                label="Weight"
                value={node.look.fontWeight === undefined ? '' : String(node.look.fontWeight)}
                options={weightChoicesOf(node)}
                onChange={handlePicked}
              />
            )}
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_4.5rem] gap-1.5">
            {fields.has('textAlign') && <AlignField value={node.look.textAlign} onChange={handleAlign} />}
            {fields.has('lineHeight') && (
              <InspectorField
                name="lineHeight"
                label="Line height"
                kind="number"
                placeholder={String(defaultLeadingOf(node) ?? '')}
                value={node.look.lineHeight ?? ''}
                onChange={handleField}
                onDone={onDone}
              />
            )}
          </div>
          {fields.has('color') && (
            <ColorField
              name="color"
              label="Colour"
              value={node.look.color}
              colors={space.colors}
              onChange={handleField}
              onDone={onDone}
            />
          )}
        </section>
      )}
      {fields.has('fill') && (
        <section aria-label="Fill and shape" className="flex flex-col gap-1.5">
          <h4 className="text-ui-fg-subtle text-[11px] font-semibold tracking-wide uppercase">Fill and shape</h4>
          <ColorField
            name="fill"
            label="Fill"
            value={node.look.fill}
            colors={space.colors}
            onChange={handleField}
            onDone={onDone}
          />
          <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-1.5">
            <InspectorField
              name="radius"
              label="Corners · px"
              kind="number"
              placeholder="0"
              value={node.look.radius ?? ''}
              onChange={handleField}
              onDone={onDone}
            />
            <ChoiceField
              name="shadow"
              label="Shadow"
              value={node.look.shadow ?? ''}
              options={shadowChoicesOf(space.shadows, node.look.shadow)}
              onChange={handlePicked}
            />
            <InspectorField
              name="borderWidth"
              label="Border · px"
              kind="number"
              placeholder="0"
              value={node.look.border?.width ?? ''}
              onChange={handleBorder}
              onDone={onDone}
            />
            <ColorField
              name="borderColor"
              label="Border colour"
              value={node.look.border?.color}
              colors={space.colors}
              onChange={handleBorder}
              onDone={onDone}
            />
          </div>
        </section>
      )}
      <OpacityField value={node.look.opacity} onChange={handleOpacity} onDone={onDone} />
      <section aria-label="Position and size" className="flex flex-col gap-1.5">
        <h4 className="text-ui-fg-subtle text-[11px] font-semibold tracking-wide uppercase">Position and size</h4>
        <div className="grid grid-cols-[repeat(4,minmax(0,1fr))_2.75rem] gap-1">
          <InspectorField name="x" label="X" kind="number" value={node.box.x} onChange={handleField} onDone={onDone} />
          <InspectorField name="y" label="Y" kind="number" value={node.box.y} onChange={handleField} onDone={onDone} />
          <InspectorField
            name="width"
            label="W"
            kind="number"
            value={node.box.width}
            onChange={handleField}
            onDone={onDone}
          />
          <InspectorField
            name="height"
            label="H"
            kind="number"
            value={node.box.height}
            onChange={handleField}
            onDone={onDone}
          />
          <InspectorField
            name="rotation"
            label="Rotation °"
            kind="number"
            value={node.box.rotation}
            onChange={handleField}
            onDone={onDone}
          />
        </div>
        <AnchorFields page={page} node={node} change={change} onDone={onDone} />
      </section>
    </>
  );
};

export default NodeInspector;

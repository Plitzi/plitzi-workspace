import Button from '@plitzi/plitzi-ui/Button';
import { useCallback, useId, useMemo } from 'react';

import { isSketchMadeOfCode } from '@plitzi/sdk-authoring';

import { nodeFieldOperation } from '../../../../helpers/inspector';
import { fontChoicesOf } from '../../../../helpers/quickStyle';
import AutoLayoutSection from '../AutoLayoutSection';
import ChoiceField from '../ChoiceField';
import InspectorField from '../InspectorField';
import KeepBlock from '../KeepBlock';
import NodeComments from '../NodeComments';
import ProblemRow from '../ProblemRow';

import type { SketchSpace } from '@plitzi/sdk-authoring';
import type { SketchIssue, SketchNode, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

export type NodeInspectorProps = {
  page: SketchPage;
  node: SketchNode;
  /** The sketch's other pages: where a link may go. */
  pages: readonly { id: string; title: string }[];
  problems: readonly SketchIssue[];
  space: SketchSpace;
  change: (operations: SketchOperation[], options?: { mergeKey?: string }) => readonly SketchIssue[];
  onDone: () => void;
  onDelete: () => void;
};

const isCode = (code: string): code is Parameters<typeof isSketchMadeOfCode>[0] => code.startsWith('sketch-');

/** A layer or an object, to change by its values: what it says, the space's classes, its look, its box, its link. */
const NodeInspector = ({ page, node, pages, problems, space, change, onDone, onDelete }: NodeInspectorProps) => {
  const tokens = useId();
  const tokenNames = useMemo(() => Object.keys(space.colors), [space.colors]);

  const handleField = useCallback(
    (name: string, value: string) => {
      const operation = nodeFieldOperation(page, node, name, value);
      if (operation) {
        change([operation], { mergeKey: `${node.id}:${name}` });
      }
    },
    [change, node, page]
  );

  // A font picked is one step of undo, as a field left is.
  const handleFont = useCallback(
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

  const handleIntend = useCallback(
    (problem: SketchIssue) =>
      change([
        { op: 'update', pageId: page.id, id: node.id, intents: { [problem.code]: 'on purpose, said by a person' } }
      ]),
    [change, node.id, page.id]
  );

  const what = node.type === 'layer' ? 'Layer' : node.kind;
  const object = node.type === 'object' ? node : undefined;
  const layer = node.type === 'layer' ? node : undefined;

  return (
    <>
      <h3 className="text-ui-fg text-sm font-semibold first-letter:uppercase">{what}</h3>
      <datalist id={tokens}>
        {tokenNames.map(name => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <InspectorField
        name="name"
        label="Name"
        placeholder="hero"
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
            label="Words for who cannot see it"
            value={object.alt ?? ''}
            onChange={handleField}
            onDone={onDone}
          />
          {!object.picture && (
            <InspectorField
              name="src"
              label="A picture of the space's media"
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
          label="Goes to, when played"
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
          placeholder="hero-title"
          value={(object.classes ?? []).join(' ')}
          onChange={handleField}
          onDone={onDone}
        />
      )}
      {layer && <AutoLayoutSection page={page} layer={layer} change={change} />}
      {/* The look, then the place: several to a row, each named in a line over it. */}
      <div className="flex flex-col gap-1.5">
        <div className="grid grid-cols-2 gap-1.5">
          <InspectorField
            name="fill"
            label="Fill"
            placeholder="surface"
            list={tokens}
            value={node.look.fill ?? ''}
            onChange={handleField}
            onDone={onDone}
          />
          <InspectorField
            name="color"
            label="Text colour"
            placeholder="ink"
            list={tokens}
            value={node.look.color ?? ''}
            onChange={handleField}
            onDone={onDone}
          />
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_3.5rem_3.5rem] gap-1.5">
          <ChoiceField
            name="font"
            label="Font"
            value={node.look.font ?? ''}
            options={fontChoicesOf(space.fonts, node.look.font)}
            onChange={handleFont}
          />
          <InspectorField
            name="fontSize"
            label="Size"
            kind="number"
            value={node.look.fontSize ?? ''}
            onChange={handleField}
            onDone={onDone}
          />
          <InspectorField
            name="fontWeight"
            label="Weight"
            kind="number"
            value={node.look.fontWeight ?? ''}
            onChange={handleField}
            onDone={onDone}
          />
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_3.25rem_3.25rem_3.25rem] gap-1.5">
          <InspectorField
            name="shadow"
            label="Shadow"
            value={node.look.shadow ?? ''}
            onChange={handleField}
            onDone={onDone}
          />
          <InspectorField
            name="opacity"
            label="Opacity"
            kind="number"
            value={node.look.opacity ?? ''}
            onChange={handleField}
            onDone={onDone}
          />
          <InspectorField
            name="radius"
            label="Corners"
            kind="number"
            value={node.look.radius ?? ''}
            onChange={handleField}
            onDone={onDone}
          />
          <InspectorField
            name="rotation"
            label="Turn °"
            kind="number"
            value={node.box.rotation}
            onChange={handleField}
            onDone={onDone}
          />
        </div>
        <div className="grid grid-cols-4 gap-1.5">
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
        </div>
      </div>
      {problems.length > 0 && (
        <ul className="flex flex-col gap-2" aria-label="What reads wrong">
          {problems.map(problem => (
            <ProblemRow
              key={`${problem.code}:${problem.message}`}
              problem={problem}
              canIntend={isCode(problem.code) && !isSketchMadeOfCode(problem.code)}
              onIntend={handleIntend}
            />
          ))}
        </ul>
      )}
      <NodeComments sketchId={page.sketchId} pageId={page.id} nodeId={node.id} />
      <KeepBlock
        page={page}
        ids={[node.id]}
        suggested={node.name ?? (node.type === 'layer' ? 'A block' : `A ${node.kind}`)}
        change={change}
      />
      <Button size="xs" intent="danger" onClick={onDelete}>
        Delete
      </Button>
    </>
  );
};

export default NodeInspector;

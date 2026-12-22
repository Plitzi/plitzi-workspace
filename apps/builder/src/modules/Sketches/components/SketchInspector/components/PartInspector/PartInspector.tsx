import Button from '@plitzi/plitzi-ui/Button';
import { useCallback } from 'react';

import InspectorField from '../InspectorField';

import type { SketchNote, SketchOperation, SketchReference } from '@plitzi/sdk-shared/sketch';

export type PartInspectorProps = {
  part: { kind: 'note'; note: SketchNote } | { kind: 'reference'; reference: SketchReference };
  change: (operations: SketchOperation[], options?: { mergeKey?: string }) => void;
  onDone: () => void;
  onDelete: () => void;
};

/** A note or a reference laid loose on the sketch: its words or title, deleting it. */
const PartInspector = ({ part, change, onDone, onDelete }: PartInspectorProps) => {
  const handleField = useCallback(
    (_name: string, value: string) => {
      if (part.kind === 'note') {
        change([{ op: 'updateNote', id: part.note.id, text: value }], { mergeKey: `${part.note.id}:text` });
      } else if (value.trim() !== '') {
        change([{ op: 'updateReference', id: part.reference.id, title: value }], {
          mergeKey: `${part.reference.id}:title`
        });
      }
    },
    [change, part]
  );

  return (
    <>
      <h3 className="text-ui-fg text-sm font-semibold">{part.kind === 'note' ? 'Note' : 'Reference'}</h3>
      {part.kind === 'note' && (
        <InspectorField
          name="text"
          label="Words"
          kind="textarea"
          value={part.note.text}
          onChange={handleField}
          onDone={onDone}
        />
      )}
      {part.kind === 'reference' && (
        <>
          <InspectorField
            name="title"
            label="Title"
            value={part.reference.title}
            onChange={handleField}
            onDone={onDone}
          />
          <p className="text-ui-fg-subtle text-xs">
            A reference is only here to look at while you work. It is never converted.
          </p>
        </>
      )}
      <Button size="xs" intent="danger" onClick={onDelete}>
        Delete
      </Button>
    </>
  );
};

export default PartInspector;

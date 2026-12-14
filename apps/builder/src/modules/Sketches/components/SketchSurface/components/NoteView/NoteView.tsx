import clsx from 'clsx';
import { memo, useCallback, useState } from 'react';

import { followPointer } from '../../../../helpers/pointer';

import type { SketchNote } from '@plitzi/sdk-shared/sketch';
import type { ChangeEvent, PointerEvent as ReactPointerEvent } from 'react';

export type NoteViewProps = {
  note: SketchNote;
  selected: boolean;
  zoom: number;
  /** How far a drag of several selected has it, while it does. */
  shift?: { x: number; y: number };
  onSelect: (noteId: string) => void;
  onMove: (noteId: string, x: number, y: number) => void;
  onText: (noteId: string, text: string) => void;
  onDone: () => void;
};

/** Words laid on the sketch outside its pages, to group and explain them: moved by hand, written in place. */
const NoteView = ({ note, selected, zoom, shift, onSelect, onMove, onText, onDone }: NoteViewProps) => {
  const [at, setAt] = useState<{ x: number; y: number }>();
  const [editing, setEditing] = useState(false);

  const handlePointerDown = useCallback(
    (e: ReactPointerEvent) => {
      if (editing || e.button !== 0) {
        return;
      }

      e.stopPropagation();
      onSelect(note.id);
      const startX = e.clientX;
      const startY = e.clientY;
      let latest: { x: number; y: number } | undefined;
      const handleMove = (move: PointerEvent) => {
        latest = {
          x: Math.round(note.x + (move.clientX - startX) / zoom),
          y: Math.round(note.y + (move.clientY - startY) / zoom)
        };
        setAt(latest);
      };
      const handleUp = () => {
        setAt(undefined);
        if (latest) {
          onMove(note.id, latest.x, latest.y);
        }
      };
      followPointer(e, handleMove, handleUp);
    },
    [editing, note.id, note.x, note.y, onMove, onSelect, zoom]
  );

  const handleEdit = useCallback(() => setEditing(true), []);

  const handleChange = useCallback(
    (e: ChangeEvent<HTMLTextAreaElement>) => onText(note.id, e.target.value),
    [note.id, onText]
  );

  const handleBlur = useCallback(() => {
    setEditing(false);
    onDone();
  }, [onDone]);

  return (
    <div
      role="note"
      aria-label={`Note: ${note.text}`}
      className={clsx(
        'absolute rounded-md bg-amber-100 p-3 text-zinc-900 shadow-sm outline-sky-500 group-data-[hand=true]/sketch:pointer-events-none',
        selected && 'outline',
        !editing && 'cursor-move'
      )}
      style={{
        left: (at?.x ?? note.x) + (shift?.x ?? 0),
        top: (at?.y ?? note.y) + (shift?.y ?? 0),
        width: note.width,
        minHeight: note.height,
        zIndex: note.z,
        outlineWidth: 2 / zoom,
        fontSize: 16
      }}
      onPointerDown={handlePointerDown}
      onDoubleClick={handleEdit}
    >
      {editing && (
        <textarea
          // Written in place as it was asked: the person double-clicked here, the focus goes where the words are.
          autoFocus
          aria-label="Note"
          className="h-full min-h-20 w-full resize-none bg-transparent outline-none"
          value={note.text}
          onChange={handleChange}
          onBlur={handleBlur}
        />
      )}
      {!editing && <p className="whitespace-pre-wrap">{note.text || 'Double-click to write'}</p>}
    </div>
  );
};

export default memo(NoteView);

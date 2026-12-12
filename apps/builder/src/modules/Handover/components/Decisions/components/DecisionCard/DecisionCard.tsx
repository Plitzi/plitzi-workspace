import { useCallback } from 'react';

import { decisionByline } from '../../../../helpers';

import type { TSpaceDecision } from '@plitzi/sdk-shared/network';

export type DecisionCardProps = {
  note: TSpaceDecision;
  /** What it is about, named: "The page Home", "hero-title". */
  about?: string;
  editable: boolean;
  onEdit: (id: string) => void;
  onRemove: (id: string) => void;
};

/** One decision: what, why, who and when, what it is about — and, for who designs the space, changing or removing it. */
const DecisionCard = ({ note, about, editable, onEdit, onRemove }: DecisionCardProps) => {
  const handleEdit = useCallback(() => onEdit(note.id), [note.id, onEdit]);

  const handleRemove = useCallback(() => onRemove(note.id), [note.id, onRemove]);

  return (
    <li className="border-ui-line bg-ui-raised flex flex-col gap-1.5 rounded-lg border p-3 text-xs">
      <span className="flex items-start gap-2">
        <i className="fa-solid fa-scale-balanced text-ui-fg-subtle mt-0.5" aria-hidden />
        <span className="text-ui-fg min-w-0 grow text-sm font-medium">{note.title}</span>
        {editable && (
          <span className="flex shrink-0 gap-2">
            <button type="button" className="text-ui-fg-muted hover:text-ui-fg cursor-pointer" onClick={handleEdit}>
              Edit
            </button>
            <button
              type="button"
              className="cursor-pointer text-red-600 hover:underline dark:text-red-400"
              onClick={handleRemove}
            >
              Remove
            </button>
          </span>
        )}
      </span>
      <p className="text-ui-fg-muted whitespace-pre-wrap">{note.body}</p>
      <span className="text-ui-fg-subtle flex flex-wrap items-center gap-2 text-[11px]">
        {decisionByline(note)}
        {about && <span className="bg-ui-active text-ui-fg-muted rounded px-1.5 py-0.5">{about}</span>}
      </span>
    </li>
  );
};

export default DecisionCard;

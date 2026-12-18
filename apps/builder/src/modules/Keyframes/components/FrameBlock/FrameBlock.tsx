import Input from '@plitzi/plitzi-ui/Input';
import { useCallback, useState } from 'react';

import { FrameInspector } from '@plitzi/sdk-style/builder';

import { offsetProblem } from '../../helpers';

import type { KeyframeRules } from '@plitzi/sdk-shared/style';

export type FrameBlockProps = {
  offset: string;
  rules: KeyframeRules;
  /** The other frames' offsets: one this frame may not move to. */
  taken: readonly string[];
  /** Whether it may be taken out: a keyframes keeps one frame at least. */
  removable: boolean;
  onMove: (from: string, to: string) => void;
  onRules: (offset: string, rules: KeyframeRules) => void;
  onRemove: (offset: string) => void;
};

/** One frame: where it plays (`from`, `50%`, `to`), and what it is, with the style inspector's controls. */
const FrameBlock = ({ offset, rules, taken, removable, onMove, onRules, onRemove }: FrameBlockProps) => {
  const [draft, setDraft] = useState(offset);
  const problem = draft === offset ? undefined : offsetProblem(draft.trim(), taken);

  const handleCommit = useCallback(() => {
    const next = draft.trim();
    if (next !== offset && !offsetProblem(next, taken)) {
      onMove(offset, next);
    }
  }, [draft, offset, onMove, taken]);

  const handleRules = useCallback((next: KeyframeRules) => onRules(offset, next), [offset, onRules]);

  const handleRemove = useCallback(() => onRemove(offset), [offset, onRemove]);

  return (
    <section aria-label={`Frame at ${offset}`} className="border-ui-line flex flex-col gap-2 rounded-md border p-2">
      <div className="flex items-start gap-1">
        <div className="min-w-0 grow">
          <Input size="xs" label="Frame at" value={draft} error={problem} onChange={setDraft} onBlur={handleCommit} />
        </div>
        {removable && (
          <button
            type="button"
            className="text-ui-fg-subtle hover:bg-ui-hover hover:text-ui-fg mt-5 flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md"
            title={`Take out the frame at ${offset}`}
            aria-label={`Take out the frame at ${offset}`}
            onClick={handleRemove}
          >
            <i className="fa-solid fa-trash-can text-xs" aria-hidden />
          </button>
        )}
      </div>
      <FrameInspector rules={rules} onChange={handleRules} />
    </section>
  );
};

export default FrameBlock;

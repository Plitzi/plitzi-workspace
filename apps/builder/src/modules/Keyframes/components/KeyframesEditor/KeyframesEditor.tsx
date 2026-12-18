import Input from '@plitzi/plitzi-ui/Input';
import { useCallback, useState } from 'react';

import { framesInOrder, nameProblem } from '../../helpers';
import FrameBlock from '../FrameBlock';
import KeyframesStage from '../KeyframesStage';

import type { KeyframeRules, KeyframesFrames } from '@plitzi/sdk-shared/style';

export type KeyframesEditorProps = {
  name: string;
  frames: KeyframesFrames;
  /** What plays it: its classes (`.petal`) and the space's CSS (`Advanced style`). */
  playedBy: readonly string[];
  /** The space's other keyframes' names: one it may not be renamed to. */
  taken: readonly string[];
  onChange: (name: string, frames: KeyframesFrames) => void;
  onRename: (from: string, to: string) => void;
  onDelete: (name: string) => void;
};

/**
 * A keyframes opened: its name — renamed only while nothing plays it, which would stop playing it —, what does, the
 * stage that plays it and holds it at any moment, and the one frame picked on its timeline, edited with the style
 * inspector's controls. One at a time: each frame's whole inspector stacked under the last ran the panel off the screen.
 */
const KeyframesEditor = ({ name, frames, playedBy, taken, onChange, onRename, onDelete }: KeyframesEditorProps) => {
  const [draft, setDraft] = useState(name);
  const ordered = framesInOrder(frames);
  const [picked, setPicked] = useState<string | undefined>(ordered.at(0)?.[0]);
  // A frame taken out, or moved, leaves the first one picked rather than none.
  const selected = picked !== undefined && Object.hasOwn(frames, picked) ? picked : ordered.at(0)?.[0];
  const renaming = draft.trim() !== name;
  const problem = !renaming
    ? undefined
    : playedBy.length > 0
      ? `${playedBy.join(', ')} play${playedBy.length === 1 ? 's' : ''} it by this name: change their animation first.`
      : nameProblem(draft.trim(), taken);

  const handleCommit = useCallback(() => {
    if (renaming && !problem) {
      onRename(name, draft.trim());
    }
  }, [draft, name, onRename, problem, renaming]);

  const handleMove = useCallback(
    (from: string, to: string) => {
      onChange(
        name,
        Object.fromEntries(Object.entries(frames).map(([offset, rules]) => [offset === from ? to : offset, rules]))
      );
      setPicked(to);
    },
    [frames, name, onChange]
  );

  const handleRules = useCallback(
    (offset: string, rules: KeyframeRules) => onChange(name, { ...frames, [offset]: rules }),
    [frames, name, onChange]
  );

  const handleRemove = useCallback(
    (offset: string) => {
      const { [offset]: _removed, ...rest } = frames;
      onChange(name, rest);
    },
    [frames, name, onChange]
  );

  // Added where the playhead stands, and picked: what it should be there is what is edited next.
  const handleAdd = useCallback(
    (offset: string) => {
      onChange(name, { ...frames, [offset]: {} });
      setPicked(offset);
    },
    [frames, name, onChange]
  );

  const handleDelete = useCallback(() => onDelete(name), [name, onDelete]);

  return (
    <div className="flex flex-col gap-2 px-1 pb-2">
      <div className="flex items-start gap-1">
        <div className="min-w-0 grow">
          <Input size="xs" label="Name" value={draft} error={problem} onChange={setDraft} onBlur={handleCommit} />
        </div>
        <button
          type="button"
          aria-label={`Delete ${name}`}
          title={`Delete ${name}`}
          className="text-ui-fg-subtle hover:bg-ui-hover mt-5 flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md hover:text-red-600 dark:hover:text-red-400"
          onClick={handleDelete}
        >
          <i className="fa-solid fa-trash-can text-xs" aria-hidden />
        </button>
      </div>
      <p className="text-ui-fg-muted m-0 text-[11px]">
        {playedBy.length === 0
          ? 'Nothing plays it yet: pick it in a class’s Animations (Style → Effects).'
          : `Played by ${playedBy.join(', ')}.`}
      </p>
      <KeyframesStage name={name} frames={frames} selected={selected} onSelect={setPicked} onAdd={handleAdd} />
      {selected !== undefined && (
        <FrameBlock
          key={selected}
          offset={selected}
          rules={frames[selected]}
          taken={ordered.map(([other]) => other).filter(other => other !== selected)}
          removable={ordered.length > 1}
          onMove={handleMove}
          onRules={handleRules}
          onRemove={handleRemove}
        />
      )}
    </div>
  );
};

export default KeyframesEditor;

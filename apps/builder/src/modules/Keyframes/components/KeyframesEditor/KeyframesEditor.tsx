import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import { useCallback, useState } from 'react';

import { framesInOrder, nameProblem, nextOffset } from '../../helpers';
import FrameBlock from '../FrameBlock';
import KeyframesPreview from '../KeyframesPreview';

import type { KeyframeRules, KeyframesFrames } from '@plitzi/sdk-shared/style';

export type KeyframesEditorProps = {
  name: string;
  frames: KeyframesFrames;
  /** The classes that play it, by name. */
  playedBy: readonly string[];
  /** The space's other keyframes' names: one it may not be renamed to. */
  taken: readonly string[];
  onChange: (name: string, frames: KeyframesFrames) => void;
  onRename: (from: string, to: string) => void;
  onDelete: (name: string) => void;
};

/**
 * A keyframes opened: its name — renamed only while no class plays it, which would stop playing it —, the classes that
 * do, a preview, and its frames in the order they play.
 */
const KeyframesEditor = ({ name, frames, playedBy, taken, onChange, onRename, onDelete }: KeyframesEditorProps) => {
  const [draft, setDraft] = useState(name);
  const renaming = draft.trim() !== name;
  const problem = !renaming
    ? undefined
    : playedBy.length > 0
      ? `${playedBy.length === 1 ? '1 class plays' : `${String(playedBy.length)} classes play`} it by this name: change their animation first.`
      : nameProblem(draft.trim(), taken);

  const handleCommit = useCallback(() => {
    if (renaming && !problem) {
      onRename(name, draft.trim());
    }
  }, [draft, name, onRename, problem, renaming]);

  const handleMove = useCallback(
    (from: string, to: string) =>
      onChange(
        name,
        Object.fromEntries(Object.entries(frames).map(([offset, rules]) => [offset === from ? to : offset, rules]))
      ),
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

  const handleAddFrame = useCallback(
    () => onChange(name, { ...frames, [nextOffset(frames)]: {} }),
    [frames, name, onChange]
  );

  const handleDelete = useCallback(() => onDelete(name), [name, onDelete]);

  const ordered = framesInOrder(frames);

  return (
    <div className="flex flex-col gap-2 px-1 pb-2">
      <Input size="xs" label="Name" value={draft} error={problem} onChange={setDraft} onBlur={handleCommit} />
      <p className="text-ui-fg-muted m-0 text-[11px]">
        {playedBy.length === 0
          ? 'No class plays it yet: pick it in a class’s Animations (Style → Effects).'
          : `Played by ${playedBy.map(each => `.${each}`).join(', ')}.`}
      </p>
      <KeyframesPreview name={name} frames={frames} />
      {ordered.map(([offset, rules]) => (
        <FrameBlock
          key={offset}
          offset={offset}
          rules={rules}
          taken={ordered.map(([other]) => other).filter(other => other !== offset)}
          removable={ordered.length > 1}
          onMove={handleMove}
          onRules={handleRules}
          onRemove={handleRemove}
        />
      ))}
      <div className="flex items-center justify-between gap-2">
        <Button size="xs" intent="secondary" onClick={handleAddFrame}>
          Add a frame
        </Button>
        <Button size="xs" intent="danger" onClick={handleDelete}>
          Delete
        </Button>
      </div>
    </div>
  );
};

export default KeyframesEditor;

import Button from '@plitzi/plitzi-ui/Button';
import { useCallback } from 'react';

export type HandWrittenRowProps = {
  name: string;
  /** Whether its frames read as frames the editor keeps — one that does not is edited as CSS. */
  editable: boolean;
  playedBy: number;
  onTakeIn: (name: string) => void;
};

/** A keyframes written by hand in the space's CSS: played as the rest, moved into the editor to be edited here. */
const HandWrittenRow = ({ name, editable, playedBy, onTakeIn }: HandWrittenRowProps) => {
  const handleTakeIn = useCallback(() => onTakeIn(name), [name, onTakeIn]);

  return (
    <div className="flex items-center gap-2 px-2 py-1">
      <i className="fa-solid fa-code text-ui-fg-subtle text-xs" aria-hidden />
      <span className="text-ui-fg min-w-0 grow truncate text-xs">{name}</span>
      <span className="text-ui-fg-subtle shrink-0 text-[11px]">
        {playedBy === 0 ? 'unplayed' : `${String(playedBy)} class${playedBy === 1 ? '' : 'es'}`}
      </span>
      {editable && (
        <Button size="xs" intent="secondary" onClick={handleTakeIn}>
          {`Edit ${name} here`}
        </Button>
      )}
    </div>
  );
};

export default HandWrittenRow;

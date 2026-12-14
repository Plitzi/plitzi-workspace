import { useCallback } from 'react';

export type ReactionButtonProps = {
  emoji: string;
  onReact: (emoji: string) => void;
};

/** One reaction: shown to everyone on the sketch, where this person points. */
const ReactionButton = ({ emoji, onReact }: ReactionButtonProps) => {
  const handleClick = useCallback(() => onReact(emoji), [emoji, onReact]);

  return (
    <button
      type="button"
      aria-label={`React ${emoji}`}
      className="hover:bg-ui-hover flex size-8 cursor-pointer items-center justify-center rounded-lg text-lg transition-transform hover:scale-125"
      onClick={handleClick}
    >
      {emoji}
    </button>
  );
};

export default ReactionButton;

import { useCallback } from 'react';

export type BlockOptionProps = {
  id: string;
  title: string;
  what: string;
  onPick: (id: string) => void;
};

/** A block of the picker: its name, what it is for under it. */
const BlockOption = ({ id, title, what, onPick }: BlockOptionProps) => {
  const handleClick = useCallback(() => onPick(id), [id, onPick]);

  return (
    <button
      type="button"
      role="option"
      aria-selected={false}
      className="hover:bg-ui-hover flex w-full cursor-pointer flex-col items-start rounded-md px-2 py-1 text-left"
      onClick={handleClick}
    >
      <span className="text-ui-fg text-xs font-medium">{title}</span>
      <span className="text-ui-fg-subtle line-clamp-1 text-[11px] leading-4">{what}</span>
    </button>
  );
};

export default BlockOption;

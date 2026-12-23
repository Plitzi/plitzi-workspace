import clsx from 'clsx';
import { useCallback } from 'react';

export type FlagPreviewOptionValue = { label: string; value: boolean | undefined; title: string };

export type FlagPreviewOptionProps = {
  name: string;
  option: FlagPreviewOptionValue;
  active: boolean;
  onForce: (name: string, value: boolean | undefined) => void;
};

const FlagPreviewOption = ({ name, option, active, onForce }: FlagPreviewOptionProps) => {
  const handleClick = useCallback(() => onForce(name, option.value), [name, option.value, onForce]);

  return (
    <button
      type="button"
      title={option.title}
      aria-pressed={active}
      className={clsx('px-1.5 py-0.5 text-[11px] font-medium', {
        'bg-primary-500 text-white': active,
        'text-ui-fg-subtle hover:bg-ui-hover': !active
      })}
      onClick={handleClick}
    >
      {option.label}
    </button>
  );
};

export default FlagPreviewOption;

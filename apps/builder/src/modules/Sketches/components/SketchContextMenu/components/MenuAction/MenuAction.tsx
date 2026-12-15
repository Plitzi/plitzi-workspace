import { useCallback } from 'react';

import { SKETCH_ACTION_SAID } from '../../../../helpers/keys';

import type { SketchAction } from '../../../../helpers/keys';

export type MenuActionProps = {
  action: SketchAction;
  disabled: boolean;
  onRun: (action: SketchAction) => void;
};

/** One action of the menu: its name, its keys beside it. */
const MenuAction = ({ action, disabled, onRun }: MenuActionProps) => {
  const handleClick = useCallback(() => onRun(action), [action, onRun]);
  const { label, keys } = SKETCH_ACTION_SAID[action];

  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      className="text-ui-fg hover:bg-ui-hover disabled:text-ui-fg-subtle flex w-full cursor-pointer items-center justify-between gap-6 rounded-md px-2 py-1 text-left text-xs disabled:cursor-default disabled:hover:bg-transparent"
      onClick={handleClick}
    >
      <span>{label}</span>
      <span className="text-ui-fg-subtle tabular-nums">{keys}</span>
    </button>
  );
};

export default MenuAction;

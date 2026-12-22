import { useCallback } from 'react';

import useAddElement from '@pmodules/Builder/hooks/useAddElement';

import type { ComponentDefinition } from '@plitzi/sdk-shared';

export type StartButtonProps = { definition: ComponentDefinition };

/** One element an empty page may start with, named and drawn as the catalogue does. */
const StartButton = ({ definition: { definition, market } }: StartButtonProps) => {
  const addElement = useAddElement();
  const { type, label } = definition;
  const handleClick = useCallback(() => void addElement({ type }), [addElement, type]);

  return (
    <button
      type="button"
      className="border-ui-line bg-ui-raised text-ui-fg hover:bg-ui-hover focus-visible:outline-primary-500 flex h-8 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium focus-visible:outline-2"
      onClick={handleClick}
    >
      {typeof market.icon === 'string' && <i className={market.icon} aria-hidden />}
      {label}
    </button>
  );
};

export default StartButton;

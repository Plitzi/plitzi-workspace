import { useCallback } from 'react';

export type ActionLinkProps = {
  identifier: string;
  name: string;
  onOpen: (identifier: string) => void;
};

/** An action that runs the task, opened in Actions with a click — where what starts it and its other steps are. */
const ActionLink = ({ identifier, name, onOpen }: ActionLinkProps) => {
  const handleOpen = useCallback(() => onOpen(identifier), [identifier, onOpen]);

  return (
    <button
      type="button"
      className="border-ui-line bg-ui-panel text-ui-fg hover:bg-ui-hover hover:border-ui-line-strong group flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs transition-colors"
      title="Open it in Actions"
      onClick={handleOpen}
    >
      <i className="fa-solid fa-bolt text-ui-fg-subtle text-[11px]" />
      <span className="min-w-0 grow truncate font-medium">{name}</span>
      <i className="fa-solid fa-arrow-right text-ui-fg-subtle text-[11px] opacity-0 transition-opacity group-hover:opacity-100" />
    </button>
  );
};

export default ActionLink;

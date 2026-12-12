import { useCallback } from 'react';

export type ChangedElementsProps = {
  /** The elements the branch changes, by their names. */
  elements: readonly string[];
  /** Which of them are on the page shown: the rest are elsewhere. */
  here: readonly string[];
  onReveal: (id: string) => void;
};

type ChipProps = { id: string; onReveal: (id: string) => void };

const Chip = ({ id, onReveal }: ChipProps) => {
  const handleClick = useCallback(() => onReveal(id), [id, onReveal]);

  return (
    <button
      type="button"
      title={`Bring “${id}” into view`}
      className="border-primary-400/50 text-primary-700 hover:bg-primary-50 dark:text-primary-200 dark:hover:bg-primary-400/15 cursor-pointer rounded-full border px-2 font-mono text-[10px]"
      onClick={handleClick}
    >
      {id}
    </button>
  );
};

/**
 * What the branch changes, named — the elements outlined on the pages — those on the page shown to be brought into
 * view, and how many are elsewhere: what makes sense of the difference, where moving parts light up too.
 */
const ChangedElements = ({ elements, here, onReveal }: ChangedElementsProps) => {
  const shown = elements.filter(id => here.includes(id));
  const elsewhere = elements.length - shown.length;

  return (
    <div className="text-ui-fg-muted flex min-w-0 flex-wrap items-center gap-1.5 text-[11px]">
      <span className="flex items-center gap-1.5">
        <span className="border-primary-500 inline-block h-2.5 w-2.5 rounded-sm border-2" aria-hidden />
        {shown.length > 0 ? 'The branch changes here:' : 'The branch changes nothing on this page.'}
      </span>
      {shown.map(id => (
        <Chip key={id} id={id} onReveal={onReveal} />
      ))}
      {elsewhere > 0 && (
        <span className="text-ui-fg-subtle">
          {shown.length > 0 ? '· ' : ''}
          {elsewhere === 1 ? '1 more on other pages' : `${String(elsewhere)} more on other pages`}
        </span>
      )}
    </div>
  );
};

export default ChangedElements;

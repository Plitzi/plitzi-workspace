import { useCallback, useState } from 'react';

import type { MouseEvent } from 'react';

export type SwatchesProps = {
  /** What it paints, said in its title: "Fill", "Words". */
  label: string;
  icon: string;
  /** The space's colours by token: each a swatch. */
  colors: Record<string, string>;
  /** The paint on what is selected now: a token's name or a value. */
  value?: string;
  /** A token chosen, or `null` to take the paint away. */
  onPick: (token: string | null) => void;
};

type SwatchProps = { name: string; color: string; picked: boolean; onPick: (name: string) => void };

const Swatch = ({ name, color, picked, onPick }: SwatchProps) => {
  const handleClick = useCallback(() => onPick(name), [name, onPick]);

  return (
    <button
      type="button"
      title={name}
      aria-label={name}
      aria-pressed={picked}
      className="border-ui-line-strong aria-pressed:ring-primary-500 size-5 cursor-pointer rounded-full border aria-pressed:ring-2"
      style={{ background: color }}
      onClick={handleClick}
    />
  );
};

/** A paint picked from the space's own colours in a click: its tokens as swatches, and "none". */
const Swatches = ({ label, icon, colors, value, onPick }: SwatchesProps) => {
  const [open, setOpen] = useState(false);
  const shown = value === undefined ? undefined : (colors[value] ?? value);

  const handleToggle = useCallback((e: MouseEvent) => {
    e.stopPropagation();
    setOpen(current => !current);
  }, []);

  const handlePick = useCallback(
    (name: string) => {
      onPick(name);
      setOpen(false);
    },
    [onPick]
  );

  const handleNone = useCallback(() => {
    onPick(null);
    setOpen(false);
  }, [onPick]);

  return (
    <div className="relative">
      <button
        type="button"
        title={`${label}: one of the space's colours`}
        aria-label={label}
        aria-expanded={open}
        className="text-ui-fg-muted hover:bg-ui-hover hover:text-ui-fg flex h-7 min-w-7 cursor-pointer flex-col items-center justify-center rounded-md px-1 text-xs"
        onClick={handleToggle}
      >
        <i className={icon} aria-hidden />
        <span
          className="border-ui-line-strong mt-0.5 h-1 w-4 rounded-full border"
          style={{ background: shown ?? 'transparent' }}
        />
      </button>
      {open && (
        <div
          role="group"
          aria-label={`${label}: the space's colours`}
          className="border-ui-line bg-ui-panel absolute top-full left-1/2 z-10 mt-1.5 grid w-max -translate-x-1/2 grid-cols-6 gap-1.5 rounded-lg border p-2 shadow-md"
        >
          {Object.entries(colors).map(([name, color]) => (
            <Swatch key={name} name={name} color={color} picked={value === name} onPick={handlePick} />
          ))}
          <button
            type="button"
            title="None"
            aria-label="None"
            className="border-ui-line-strong text-ui-fg-subtle flex size-5 cursor-pointer items-center justify-center rounded-full border text-[10px]"
            onClick={handleNone}
          >
            <i className="fa-solid fa-slash" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
};

export default Swatches;

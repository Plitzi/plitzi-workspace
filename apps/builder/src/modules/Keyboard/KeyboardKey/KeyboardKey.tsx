import clsx from 'clsx';

import { isMac, modifierKey } from '../platform';

export type KeyboardKeyProps = { className?: string; commandChar?: boolean; char: string };

/**
 * The command key's ⌘, drawn rather than written: the mono font has no ⌘, and the one the system lends it sat higher
 * and smaller than the letter beside it. Drawn as tall as a capital of the keycap's text, it is centred with it.
 */
const CommandGlyph = () => (
  <svg
    viewBox="0 0 24 24"
    className="h-[0.86em] w-[0.86em] shrink-0"
    fill="none"
    stroke="currentColor"
    strokeWidth={2.5}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-label="Command"
    role="img"
  >
    <path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3" />
  </svg>
);

const KeyboardKey = ({ className, commandChar = true, char }: KeyboardKeyProps) => {
  return (
    <kbd
      className={clsx(
        'text-ui-fg-subtle dark:border-ui-line-strong dark:bg-ui-raised flex h-5.5 min-w-5.5 shrink-0 items-center justify-center gap-1 rounded border border-neutral-300 bg-neutral-100 px-1 py-0 font-mono text-[11px]',
        className
      )}
    >
      {commandChar && (isMac ? <CommandGlyph /> : <span>{modifierKey}</span>)}
      {char}
    </kbd>
  );
};

export default KeyboardKey;

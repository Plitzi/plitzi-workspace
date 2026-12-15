import Input from '@plitzi/plitzi-ui/Input';
import clsx from 'clsx';
import { useCallback, useState } from 'react';

import FollowingBar from '@pmodules/Collaboration/components/FollowingBar';

import ReactionButton from './components/ReactionButton';
import TrayChip from './components/TrayChip';
import { REACTIONS, SAY_CHARS } from '../../helpers/moments';

import type { TrayChipProps } from './components/TrayChip';
import type { FormEvent, KeyboardEvent } from 'react';

export type SketchTrayProps = {
  /** Something of the tray taken in hand by a click, to put down with the next click. */
  onPick: (what: TrayChipProps['what']) => void;
  laser: boolean;
  onLaser: () => void;
  /** The box to say something in is open. */
  saying: boolean;
  onSaying: (open: boolean) => void;
  onSay: (text: string) => void;
  onReact: (emoji: string) => void;
};

const CHIPS: readonly Omit<TrayChipProps, 'onPick'>[] = [
  { what: 'note', icon: 'fa-regular fa-note-sticky', label: 'A note' },
  { what: 'heading', icon: 'fa-solid fa-heading', label: 'A heading' },
  { what: 'text', icon: 'fa-solid fa-paragraph', label: 'A text' },
  { what: 'button', icon: 'fa-solid fa-hand-pointer', label: 'A button' },
  { what: 'image', icon: 'fa-regular fa-image', label: 'An image' },
  { what: 'input', icon: 'fa-solid fa-i-cursor', label: 'A field' }
];

const Divider = () => <span aria-hidden className="bg-ui-line-strong mx-1 h-6 w-px" />;

/**
 * Along the sketch's foot, as Pizarra's tray: what is put down by dragging it onto a page — a note, a heading, a
 * button… — and what is shown to everyone in the moment: the laser (K), words said at the cursor (/) and reactions.
 */
const SketchTray = ({ onPick, laser, onLaser, saying, onSaying, onSay, onReact }: SketchTrayProps) => {
  const [text, setText] = useState('');
  const [reacting, setReacting] = useState(false);

  const handleSay = useCallback(
    (e: FormEvent) => {
      e.preventDefault();
      if (text.trim() !== '') {
        onSay(text.trim());
      }

      setText('');
      onSaying(false);
    },
    [onSay, onSaying, text]
  );

  const handleSayKey = useCallback(
    (e: KeyboardEvent) => {
      // What is typed here is words, never the sketch's keys.
      e.stopPropagation();
      if (e.key === 'Escape') {
        setText('');
        onSaying(false);
      }
    },
    [onSaying]
  );

  const handleOpenSay = useCallback(() => onSaying(!saying), [onSaying, saying]);

  const handleReacting = useCallback(() => setReacting(open => !open), []);

  const handleReact = useCallback(
    (emoji: string) => {
      onReact(emoji);
      setReacting(false);
    },
    [onReact]
  );

  return (
    <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-2">
      <FollowingBar inline />
      {saying && (
        <form className="bg-ui-panel border-ui-line flex w-80 rounded-xl border p-1.5 shadow-md" onSubmit={handleSay}>
          <Input
            size="xs"
            className="grow"
            aria-label="Say something at your cursor"
            placeholder="Say something at your cursor — Enter"
            value={text}
            maxLength={SAY_CHARS}
            autoFocus
            onChange={setText}
            onKeyDown={handleSayKey}
          />
        </form>
      )}
      {reacting && (
        <div
          role="group"
          aria-label="Reactions"
          className="bg-ui-panel border-ui-line flex rounded-xl border p-1 shadow-md"
        >
          {REACTIONS.map(emoji => (
            <ReactionButton key={emoji} emoji={emoji} onReact={handleReact} />
          ))}
        </div>
      )}
      <div
        role="toolbar"
        aria-label="Tray"
        className="border-ui-line bg-ui-panel flex items-center gap-0.5 rounded-xl border p-1 shadow-md"
      >
        {CHIPS.map(chip => (
          <TrayChip key={chip.what} {...chip} onPick={onPick} />
        ))}
        <Divider />
        <button
          type="button"
          aria-label="Laser pointer"
          aria-pressed={laser}
          title="Laser pointer — show everyone where you point (K)"
          className={clsx('flex size-9 cursor-pointer items-center justify-center rounded-lg text-sm', {
            'bg-red-500 text-white': laser,
            'text-ui-fg-muted hover:bg-ui-hover hover:text-ui-fg': !laser
          })}
          onClick={onLaser}
        >
          <i className="fa-solid fa-wand-magic-sparkles" aria-hidden />
        </button>
        <button
          type="button"
          aria-label="Say something at your cursor"
          aria-pressed={saying}
          title="Say something at your cursor — everyone sees it for a moment (/)"
          className="text-ui-fg-muted hover:bg-ui-hover hover:text-ui-fg flex size-9 cursor-pointer items-center justify-center rounded-lg text-sm"
          onClick={handleOpenSay}
        >
          {/* Not a comment — kept, answered — but a word everyone on the sketch sees for a moment: its own icon. */}
          <i className="fa-solid fa-bullhorn" aria-hidden />
        </button>
        <button
          type="button"
          aria-label="React"
          aria-expanded={reacting}
          title="React — everyone on the sketch sees it"
          className="text-ui-fg-muted hover:bg-ui-hover hover:text-ui-fg flex size-9 cursor-pointer items-center justify-center rounded-lg text-sm"
          onClick={handleReacting}
        >
          <i className="fa-regular fa-face-smile" aria-hidden />
        </button>
      </div>
    </div>
  );
};

export default SketchTray;

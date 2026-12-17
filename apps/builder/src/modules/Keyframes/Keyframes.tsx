import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useCallback, useMemo, useState } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { useSpaceKeyframes } from '@plitzi/sdk-style/builder';
import EmptyState from '@pmodules/App/components/EmptyState';
import PanelToolbar from '@pmodules/App/components/PanelToolbar';

import HandWrittenRow from './components/HandWrittenRow';
import KeyframesEditor from './components/KeyframesEditor';
import KeyframesRow from './components/KeyframesRow';
import { classesPlaying, freshName, NEW_FRAMES } from './helpers';

import type { KeyframesFrames } from '@plitzi/sdk-shared/style';

/**
 * The space's keyframes: global, so any class plays one by name — kept where every surface reads them, the block at the
 * top of its custom CSS. Each says which classes play it, is seen played, and is edited frame by frame with the style
 * inspector's controls. The draft's, as the settings are.
 */
const Keyframes = () => {
  const { showDialog } = useModal();
  const { keyframes, setKeyframes, handWritten, names: playable, takeIn } = useSpaceKeyframes();
  const [[platform]] = useBuilderStore(['style.platform']);
  const [open, setOpen] = useState<string>();
  const names = useMemo(() => Object.keys(keyframes), [keyframes]);
  // Every keyframes a class may play — the editor's and those written by hand — with the classes that play it.
  const playedBy = useMemo(
    () => new Map(playable.map(name => [name, classesPlaying(platform, name)])),
    [playable, platform]
  );

  const handleAdd = useCallback(() => {
    const name = freshName(playable);
    setKeyframes({ ...keyframes, [name]: NEW_FRAMES });
    setOpen(name);
  }, [keyframes, playable, setKeyframes]);

  const handleTakeIn = useCallback(
    (name: string) => {
      takeIn(name);
      setOpen(name);
    },
    [takeIn]
  );

  const handleOpen = useCallback((name: string) => setOpen(current => (current === name ? undefined : name)), []);

  const handleChange = useCallback(
    (name: string, frames: KeyframesFrames) => setKeyframes({ ...keyframes, [name]: frames }),
    [keyframes, setKeyframes]
  );

  // In place: a keyframes keeps where it is in the list, under its new name.
  const handleRename = useCallback(
    (from: string, to: string) => {
      setKeyframes(
        Object.fromEntries(Object.entries(keyframes).map(([name, frames]) => [name === from ? to : name, frames]))
      );
      setOpen(to);
    },
    [keyframes, setKeyframes]
  );

  const handleDelete = useCallback(
    async (name: string) => {
      const playing = playedBy.get(name) ?? [];
      const confirmed = await showDialog(
        <Modal.Header>
          <h4>Delete {name}?</h4>
        </Modal.Header>,
        <Modal.Body>
          {playing.length > 0 && (
            <p>
              {playing.map(each => `.${each}`).join(', ')} still play it by name, and will play nothing once it is gone:
              change their animation in Style → Effects → Animations.
            </p>
          )}
          {playing.length === 0 && <p>No class plays it.</p>}
        </Modal.Body>,
        undefined,
        { size: 'sm' },
        name
      );
      if (confirmed) {
        const { [name]: _removed, ...rest } = keyframes;
        setKeyframes(rest);
        setOpen(undefined);
      }
    },
    [keyframes, playedBy, setKeyframes, showDialog]
  );

  return (
    <div className="flex h-full w-full flex-col gap-2 overflow-y-auto p-2">
      <PanelToolbar action={{ label: 'New keyframes', onClick: handleAdd }} />
      {playable.length === 0 && (
        <EmptyState
          size="panel"
          icon="fa-solid fa-wave-square"
          title="No keyframes yet"
          description="Keyframes are an animation's steps — a fade, a spin, a slide — played by any class by name in its Animations."
        />
      )}
      {names.map(name => (
        <div key={name} className="flex flex-col gap-1">
          <KeyframesRow
            name={name}
            frames={Object.keys(keyframes[name]).length}
            playedBy={playedBy.get(name)?.length ?? 0}
            open={open === name}
            onOpen={handleOpen}
          />
          {open === name && (
            <KeyframesEditor
              key={name}
              name={name}
              frames={keyframes[name]}
              playedBy={playedBy.get(name) ?? []}
              taken={playable.filter(other => other !== name)}
              onChange={handleChange}
              onRename={handleRename}
              onDelete={handleDelete}
            />
          )}
        </div>
      ))}
      {handWritten.length > 0 && (
        <section aria-label="Written in the space's CSS" className="border-ui-line flex flex-col gap-1 border-t pt-2">
          <h4 className="text-ui-fg-subtle m-0 px-2 text-[11px] font-semibold tracking-wide uppercase">
            Written in the space&apos;s CSS
          </h4>
          <p className="text-ui-fg-muted m-0 px-2 text-[11px]">
            Played as the rest. Moved here, they are edited frame by frame; the ones it cannot read stay in Advanced
            style.
          </p>
          {handWritten.map(rule => (
            <HandWrittenRow
              key={`${rule.name}-${String(rule.start)}`}
              name={rule.name}
              editable={rule.frames !== undefined && !Object.hasOwn(keyframes, rule.name)}
              playedBy={playedBy.get(rule.name)?.length ?? 0}
              onTakeIn={handleTakeIn}
            />
          ))}
        </section>
      )}
    </div>
  );
};

export default Keyframes;

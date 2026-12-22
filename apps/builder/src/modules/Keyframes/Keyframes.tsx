import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useCallback, useMemo, useState } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { confirmFooter, useSpaceKeyframes } from '@plitzi/sdk-style/builder';
import EmptyState from '@pmodules/App/components/EmptyState';
import PanelToolbar from '@pmodules/App/components/PanelToolbar';
import useWorkingBranch from '@pmodules/Branches/useWorkingBranch';

import HandWrittenRow from './components/HandWrittenRow';
import KeyframesEditor from './components/KeyframesEditor';
import KeyframesRow from './components/KeyframesRow';
import { freshName, NEW_FRAMES, playersOf } from './helpers';

import type { KeyframesFrames } from '@plitzi/sdk-shared/style';

/**
 * The space's keyframes: global, so any class plays one by name — kept in its style beside its fonts, so a branch
 * carries them with the rest of the design. Each says which classes play it, is seen played, and is edited frame by
 * frame with the style inspector's controls. Those written by hand in the space's CSS are listed apart and moved in on
 * the draft, whose CSS it is.
 */
const Keyframes = () => {
  const { showDialog } = useModal();
  const {
    keyframes,
    setKeyframes,
    removeKeyframes,
    renameKeyframes,
    handWritten,
    names: playable,
    takeIn
  } = useSpaceKeyframes();
  const branch = useWorkingBranch();
  const [[platform, customCss]] = useBuilderStore(['style.platform', 'schema.settings.customCss']);
  const css = typeof customCss === 'string' ? customCss : '';
  const [open, setOpen] = useState<string>();
  const names = useMemo(() => Object.keys(keyframes), [keyframes]);
  // Every keyframes a class may play — the style's and those written by hand — with what plays it: its classes, and
  // the space's CSS, which plays most of a space written as code.
  const playedBy = useMemo(
    () => new Map(playable.map(name => [name, playersOf(platform, css, name)])),
    [css, playable, platform]
  );

  const handleAdd = useCallback(() => {
    const name = freshName(playable);
    setKeyframes(name, NEW_FRAMES);
    setOpen(name);
  }, [playable, setKeyframes]);

  const handleTakeIn = useCallback(
    (name: string) => {
      takeIn(name);
      setOpen(name);
    },
    [takeIn]
  );

  const handleOpen = useCallback((name: string) => setOpen(current => (current === name ? undefined : name)), []);

  const handleChange = useCallback(
    (name: string, frames: KeyframesFrames) => setKeyframes(name, frames),
    [setKeyframes]
  );

  const handleRename = useCallback(
    (from: string, to: string) => {
      renameKeyframes(from, to);
      setOpen(to);
    },
    [renameKeyframes]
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
              {playing.join(', ')} {playing.length === 1 ? 'still uses' : 'still use'} it, and will not animate once it
              is deleted. Change their animation first: for a class, in Style → Effects → Animations; for the
              space&apos;s CSS, in Advanced style.
            </p>
          )}
          {playing.length === 0 && <p>Nothing uses it: no class, and not the space&apos;s CSS.</p>}
        </Modal.Body>,
        confirmFooter('Delete', name),
        { size: 'sm' }
      );
      if (confirmed) {
        removeKeyframes(name);
        setOpen(undefined);
      }
    },
    [playedBy, removeKeyframes, showDialog]
  );

  return (
    <div className="flex h-full w-full flex-col gap-2 overflow-y-auto px-3 pt-2 pb-3">
      <PanelToolbar action={{ label: 'New keyframes', onClick: handleAdd }} />
      {playable.length === 0 && (
        <EmptyState
          size="panel"
          icon="fa-solid fa-wave-square"
          title="No keyframes yet"
          description="Keyframes are the steps of an animation, such as a fade, a spin or a slide. Any class can use them in its Animations."
        />
      )}
      {names.map(name => (
        <div key={name} className="flex flex-col gap-1">
          <KeyframesRow
            name={name}
            frames={Object.keys(keyframes[name]).length}
            playedBy={playedBy.get(name) ?? []}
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
          <h4 className="text-ui-fg-subtle m-0 text-[11px] font-semibold tracking-wide uppercase">
            Written in the space&apos;s CSS
          </h4>
          <p className="text-ui-fg-muted m-0 text-[11px]">
            They work like the others. Move them here to edit them frame by frame. Any that cannot be read stay in
            Advanced style.{branch && ' That CSS belongs to the draft, so move them from the draft.'}
          </p>
          {handWritten.map(rule => (
            <HandWrittenRow
              key={`${rule.name}-${String(rule.start)}`}
              name={rule.name}
              editable={!branch && rule.frames !== undefined && !Object.hasOwn(keyframes, rule.name)}
              playedBy={playedBy.get(rule.name) ?? []}
              onTakeIn={handleTakeIn}
            />
          ))}
        </section>
      )}
    </div>
  );
};

export default Keyframes;

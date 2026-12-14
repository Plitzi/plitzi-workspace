import Button from '@plitzi/plitzi-ui/Button';
import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import Input from '@plitzi/plitzi-ui/Input';
import { useCallback, useMemo, useState } from 'react';

import { sketchRepeatedBlocks } from '@plitzi/sdk-authoring';
import Notice from '@pmodules/App/components/Notice';

import { newSpaceAnswer } from '../../../../helpers/api';
import useSketchFetch from '../../../../hooks/useSketchFetch';

import type { SketchNewSpace } from '../../../../helpers/api';
import type { Sketch, SketchPage } from '@plitzi/sdk-shared/sketch';
import type { ChangeEvent } from 'react';

export type NewSpaceFormProps = {
  sketch: Sketch;
  pages: Record<string, SketchPage>;
};

type TickProps = { id: string; label: string; checked: boolean; onToggle: (id: string, on: boolean) => void };

/** One thing ticked into the new space or not: a page of the sketch, a repeated block made a component. */
const Tick = ({ id, label, checked, onToggle }: TickProps) => {
  const handleChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onToggle(id, e.target.checked),
    [id, onToggle]
  );

  return (
    <li>
      <Checkbox size="xs" id={`new-space-${id}`} label={label} checked={checked} onChange={handleChange} />
    </li>
  );
};

/**
 * A new space made of pages of the sketch: on this space's design system,
 * its pages converted and linked, its images to set — then published, and offered as a template from its own panel.
 * Each block drawn more than once is said, and made a component only when the person ticks it.
 */
const NewSpaceForm = ({ sketch, pages }: NewSpaceFormProps) => {
  const fetcher = useSketchFetch();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(sketch.title);
  // Its pages proper: what is loose on the sketch is never a page of a space.
  const [chosen, setChosen] = useState<string[]>(() =>
    sketch.pageIds.filter(id => Object.hasOwn(pages, id) && pages[id].source.kind !== 'loose')
  );
  const [takeTries, setTakeTries] = useState(false);
  const [components, setComponents] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<SketchNewSpace>();
  const [refused, setRefused] = useState<string>();
  const blocks = useMemo(
    () =>
      sketchRepeatedBlocks(
        sketch.pageIds.filter(id => chosen.includes(id) && Object.hasOwn(pages, id)).map(id => pages[id])
      ),
    [chosen, pages, sketch.pageIds]
  );

  const handleOpen = useCallback(() => setOpen(true), []);

  const handleToggle = useCallback(
    (pageId: string, on: boolean) =>
      setChosen(current => (on ? [...new Set([...current, pageId])] : current.filter(each => each !== pageId))),
    []
  );

  const handleBlock = useCallback(
    (key: string, on: boolean) =>
      setComponents(current => (on ? [...new Set([...current, key])] : current.filter(each => each !== key))),
    []
  );

  const handleTries = useCallback((e: ChangeEvent<HTMLInputElement>) => setTakeTries(e.target.checked), []);

  const handleMake = useCallback(async () => {
    setBusy(true);
    // Only the blocks still repeated across the pages chosen: a tick on one that no longer is says nothing.
    const keys = components.filter(key => blocks.some(block => block.key === key));
    const answer = await newSpaceAnswer(fetcher, sketch.id, { name, pageIds: chosen, takeTries, components: keys });
    setBusy(false);
    setMade(answer.ok ? answer.value : undefined);
    setRefused(answer.ok ? undefined : answer.reason);
  }, [blocks, chosen, components, fetcher, name, sketch.id, takeTries]);

  if (!open) {
    return (
      <Button size="xs" intent="secondary" onClick={handleOpen}>
        A new space of its pages…
      </Button>
    );
  }

  return (
    <div className="border-ui-line flex flex-col gap-2 rounded border p-2">
      <h4 className="text-ui-fg text-xs font-semibold">A new space of its pages</h4>
      <Input size="xs" label="Name" value={name} onChange={setName} />
      <ul className="flex flex-col gap-1">
        {sketch.pageIds.flatMap(id =>
          Object.hasOwn(pages, id) && pages[id].source.kind !== 'loose'
            ? [<Tick key={id} id={id} label={pages[id].title} checked={chosen.includes(id)} onToggle={handleToggle} />]
            : []
        )}
      </ul>
      {blocks.length > 0 && (
        <>
          <p className="text-ui-fg-muted text-xs">
            Drawn more than once: make each one a component of the new space, its other places instances of it?
          </p>
          <ul className="flex flex-col gap-1" aria-label="Repeated blocks">
            {blocks.map(block => (
              <Tick
                key={block.key}
                id={block.key}
                label={`${block.label} (${String(block.occurrences.length)} times)`}
                checked={components.includes(block.key)}
                onToggle={handleBlock}
              />
            ))}
          </ul>
        </>
      )}
      <Checkbox
        size="xs"
        id="new-space-tries"
        label="Take the tokens the pages try"
        checked={takeTries}
        onChange={handleTries}
      />
      {refused && <Notice tone="danger">{refused}</Notice>}
      {made && (
        <Notice tone="success">
          <span>
            {`“${made.name}” is made. ${made.imagesToSet > 0 ? `Set its ${String(made.imagesToSet)} image(s), publish it,` : 'Publish it,'} and offer it as a template from its Template panel. `}
            <a className="underline" href={`/spaces/${String(made.id)}/update`} target="_blank" rel="noreferrer">
              Open it
            </a>
          </span>
        </Notice>
      )}
      <Button
        size="xs"
        intent="primary"
        disabled={busy || made !== undefined || chosen.length === 0 || name.trim() === ''}
        onClick={handleMake}
      >
        {busy ? 'Making the space…' : 'Make the space'}
      </Button>
    </div>
  );
};

export default NewSpaceForm;

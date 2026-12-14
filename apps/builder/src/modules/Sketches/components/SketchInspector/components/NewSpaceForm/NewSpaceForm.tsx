import Button from '@plitzi/plitzi-ui/Button';
import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import Input from '@plitzi/plitzi-ui/Input';
import { useCallback, useState } from 'react';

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

type PageTickProps = { page: SketchPage; checked: boolean; onToggle: (pageId: string, on: boolean) => void };

/** One page of the sketch, ticked into the new space or not. */
const PageTick = ({ page, checked, onToggle }: PageTickProps) => {
  const handleChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onToggle(page.id, e.target.checked),
    [onToggle, page.id]
  );

  return (
    <li>
      <Checkbox size="xs" id={`new-space-${page.id}`} label={page.title} checked={checked} onChange={handleChange} />
    </li>
  );
};

/**
 * A new space made of pages of the sketch (RFC 0022 § From a sketch to a template): on this space's design system,
 * its pages converted and linked, its images to set — then published, and offered as a template from its own panel.
 */
const NewSpaceForm = ({ sketch, pages }: NewSpaceFormProps) => {
  const fetcher = useSketchFetch();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(sketch.title);
  const [chosen, setChosen] = useState<string[]>(sketch.pageIds);
  const [takeTries, setTakeTries] = useState(false);
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<SketchNewSpace>();
  const [refused, setRefused] = useState<string>();

  const handleOpen = useCallback(() => setOpen(true), []);

  const handleToggle = useCallback(
    (pageId: string, on: boolean) =>
      setChosen(current => (on ? [...new Set([...current, pageId])] : current.filter(each => each !== pageId))),
    []
  );

  const handleTries = useCallback((e: ChangeEvent<HTMLInputElement>) => setTakeTries(e.target.checked), []);

  const handleMake = useCallback(async () => {
    setBusy(true);
    const answer = await newSpaceAnswer(fetcher, sketch.id, { name, pageIds: chosen, takeTries });
    setBusy(false);
    setMade(answer.ok ? answer.value : undefined);
    setRefused(answer.ok ? undefined : answer.reason);
  }, [chosen, fetcher, name, sketch.id, takeTries]);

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
          Object.hasOwn(pages, id)
            ? [<PageTick key={id} page={pages[id]} checked={chosen.includes(id)} onToggle={handleToggle} />]
            : []
        )}
      </ul>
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

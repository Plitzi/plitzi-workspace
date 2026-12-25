import Button from '@plitzi/plitzi-ui/Button';
import { use, useCallback, useLayoutEffect, useRef, useState } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import ToolGroup, { ToolButton } from '@pmodules/App/components/ToolGroup';

import { elementNameOf } from '../../helpers';
import { fitted } from '../../studio/pagePicture';
import { checkTitleOf, sentenceText } from '../../studio/sentences';
import TestStudioContext from '../../studio/TestStudioContext';
import PictureOfPage from '../PictureOfPage';

/** The page as it was at the step chosen, over the page as it is: gone through one step at a time, and put away. */
const PageAtStep = () => {
  const { flow, tests, pictures, looking = -1, look } = use(TestStudioContext);
  const [flat] = useBuilderStore('schema.flat');
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const picture = pictures[looking];
  const step = flow?.steps.at(looking);
  const seen = pictures.flatMap((each, at) => (each ? [at] : []));
  const before = seen.findLast(at => at < looking);
  const after = seen.find(at => at > looking);

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) {
      return undefined;
    }

    const measure = () => setRoom({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(element);

    return () => sizes.disconnect();
  }, []);

  const handleBefore = useCallback(() => look(before), [before, look]);

  const handleAfter = useCallback(() => look(after), [after, look]);

  const handleClose = useCallback(() => look(undefined), [look]);

  if (!picture || !step) {
    return null;
  }

  return (
    <section aria-label="The page at a step" className="bg-ui-backdrop absolute inset-0 flex flex-col">
      <header className="border-ui-line bg-ui-panel flex min-h-12 shrink-0 items-center gap-3 border-b px-3">
        <ToolGroup label="Steps">
          <ToolButton
            icon="fa-solid fa-chevron-left"
            title="The step before"
            disabled={before === undefined}
            onClick={handleBefore}
          />
          <ToolButton
            icon="fa-solid fa-chevron-right"
            title="The step after"
            disabled={after === undefined}
            onClick={handleAfter}
          />
        </ToolGroup>
        <p role="status" className="text-ui-fg min-w-0 grow truncate text-sm">
          <span className="text-ui-fg-subtle mr-2">{`${String(looking + 1)} of ${String(flow?.steps.length ?? 0)}`}</span>
          {sentenceText(step, target => elementNameOf(flat, target), checkTitleOf(tests.unit ?? []))}
        </p>
        <Button size="sm" intent="secondary" onClick={handleClose}>
          Close
        </Button>
      </header>
      <div ref={box} className="flex min-h-0 grow justify-center overflow-hidden">
        {room.width > 0 && (
          <PictureOfPage
            key={looking}
            whole
            picture={picture}
            {...(picture.kind === 'page' ? fitted(picture, room) : room)}
          />
        )}
      </div>
    </section>
  );
};

export default PageAtStep;

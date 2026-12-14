import Button from '@plitzi/plitzi-ui/Button';
import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import { useCallback, useMemo, useState } from 'react';

import { sketchSpaceChangedSince, sketchWriteBack } from '@plitzi/sdk-authoring';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import Notice from '@pmodules/App/components/Notice';

import { counted } from '../../../../helpers/convert';
import { takenFromWords, takenTreeOf } from '../../../../helpers/trees';
import useWriteBack from '../../../../hooks/useWriteBack';

import type { TakenSource } from '../../../../helpers/trees';
import type { SketchDocument } from '../../../../hooks/useSketchDocument';
import type { SketchConvertOptions } from '@plitzi/sdk-authoring';
import type { SketchPage } from '@plitzi/sdk-shared/sketch';
import type { ChangeEvent } from 'react';

export type WriteBackSectionProps = {
  page: SketchPage;
  source: TakenSource;
  against: Pick<SketchConvertOptions, 'spaceClasses' | 'spaceVariables' | 'linkTargets'>;
  document: Pick<SketchDocument, 'change'>;
  allowed: boolean;
};

/**
 * A page taken from the space written back to it where it changed — what would be written said first, and what changed
 * in the space meanwhile shown, for the person to write over it or not: never a silent overwrite.
 */
const WriteBackSection = ({ page, source, against, document, allowed }: WriteBackSectionProps) => {
  const [[pagesFlat = {}, components = {}]] = useBuilderStore(['schema.flat', 'schema.components']);
  const writeBack = useWriteBack(document);
  const [overwrite, setOverwrite] = useState(false);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ tone: 'success' | 'danger'; text: string }>();
  const tree = useMemo(() => takenTreeOf({ flat: pagesFlat, components }, source), [components, pagesFlat, source]);
  const there = tree !== undefined;
  const flat = useMemo(() => tree?.flat ?? {}, [tree]);
  const rootId = tree?.rootId ?? '';
  const changedThere = useMemo(
    () => (there ? sketchSpaceChangedSince(flat, source.taken) : []),
    [flat, source.taken, there]
  );
  const plan = useMemo(
    () => (there ? sketchWriteBack({ page, flat, rootId, taken: source.taken, convert: against }) : undefined),
    [against, flat, page, rootId, source.taken, there]
  );
  const changes = plan
    ? plan.attributes.length + plan.looks.length + plan.orders.length + plan.added.length + plan.removed.length
    : 0;

  const handleOverwrite = useCallback((e: ChangeEvent<HTMLInputElement>) => setOverwrite(e.target.checked), []);

  const handleWrite = useCallback(async () => {
    setBusy(true);
    const refused = await writeBack(page, source, against);
    setBusy(false);
    setOverwrite(false);
    setSaid(refused ? { tone: 'danger', text: refused } : { tone: 'success', text: 'Written back to the space.' });
  }, [against, page, source, writeBack]);

  const where = takenFromWords(source, rootId);

  return (
    <div className="border-ui-line flex flex-col gap-2 rounded border p-2">
      <h3 className="text-ui-fg text-xs font-semibold">Write it back to {where}</h3>
      {!there && <Notice tone="caution">It is no longer in the space: make it a page instead.</Notice>}
      {plan && (
        <p className="text-ui-fg-muted text-xs">
          {changes === 0
            ? 'Nothing changed on the sketch since it was taken'
            : [
                counted(plan.attributes.length, 'element’s words', 'elements’ words'),
                counted(plan.looks.length, 'look', 'looks'),
                counted(plan.orders.length, 'container reordered', 'containers reordered'),
                counted(plan.added.length, 'new part', 'new parts'),
                counted(plan.removed.length, 'removed', 'removed')
              ].join(' · ')}
          . Where things sit in a free layer is the space’s to lay out: positions are not written back.
        </p>
      )}
      {plan && plan.bound.length > 0 && (
        <p className="text-ui-fg-muted text-xs">
          {`Words bound to data (${plan.bound.join(', ')}) are drawn as one place showed them and never written back: ${source.kind === 'space-component' ? 'each instance gives its own' : 'they come from where they are bound'}.`}
        </p>
      )}
      {page.breakpoint !== 'desktop' && (
        <p className="text-ui-fg-muted text-xs">
          {`Drawn at a ${page.breakpoint}’s width: its looks go to the page’s ${page.breakpoint === 'phone' ? 'mobile' : 'tablet'} breakpoint; words and structure are one for every width.`}
        </p>
      )}
      {changedThere.length > 0 && (
        <>
          <Notice tone="caution">
            {`Changed in the space since it was taken: ${changedThere.join(', ')}. Writing back puts the sketch’s over those.`}
          </Notice>
          <Checkbox
            size="xs"
            id="sketch-write-over"
            label="Write over what changed there"
            checked={overwrite}
            onChange={handleOverwrite}
          />
        </>
      )}
      {said && <Notice tone={said.tone}>{said.text}</Notice>}
      <Button
        size="xs"
        intent="primary"
        disabled={!allowed || busy || !plan || changes === 0 || (changedThere.length > 0 && !overwrite)}
        onClick={handleWrite}
      >
        {busy ? 'Writing…' : 'Write the changes back'}
      </Button>
    </div>
  );
};

export default WriteBackSection;

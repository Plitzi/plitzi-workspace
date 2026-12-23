import Button from '@plitzi/plitzi-ui/Button';
import { useCallback, useMemo, useState } from 'react';

import { useConfirm } from '@plitzi/sdk-style/builder';

import { untouchedPagesOf } from '../../../../helpers/untouched';

import type { Sketch, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

export type UntouchedPagesProps = {
  sketch: Sketch;
  pages: Record<string, SketchPage>;
  change: (operations: SketchOperation[]) => void;
};

/**
 * The pages nobody has changed in three months, offered for clearing as a list the person reads and confirms — never
 * cleared on their own.
 */
const UntouchedPages = ({ sketch, pages, change }: UntouchedPagesProps) => {
  const confirm = useConfirm();
  const [now] = useState(() => Date.now());
  const untouched = useMemo(
    () =>
      untouchedPagesOf(
        sketch.pageIds.flatMap(id => (Object.hasOwn(pages, id) ? [pages[id]] : [])),
        now
      ),
    [now, pages, sketch.pageIds]
  );

  const handleClear = useCallback(async () => {
    const answer: unknown = await confirm({
      title: `Delete ${String(untouched.length)} untouched page${untouched.length === 1 ? '' : 's'}?`,
      body: (
        <>
          <span>
            Nobody has changed these pages in three months. They will be deleted for ever, with their comments:
          </span>
          <ul className="list-disc pl-5">
            {untouched.map(page => (
              <li key={page.id}>{`${page.title}, last changed by ${page.updatedBy.name || 'someone'}`}</li>
            ))}
          </ul>
          <span>This cannot be undone.</span>
        </>
      ),
      action: 'Delete'
    });
    if (answer === true) {
      change(untouched.map(page => ({ op: 'deletePage', pageId: page.id })));
    }
  }, [change, confirm, untouched]);

  const handleClick = useCallback(() => void handleClear(), [handleClear]);

  if (untouched.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-1">
      <p className="text-ui-fg-muted text-xs">
        {`${String(untouched.length)} page${untouched.length === 1 ? '' : 's'} nobody has changed in three months.`}
      </p>
      <Button size="xs" intent="secondary" onClick={handleClick}>
        Review and delete…
      </Button>
    </div>
  );
};

export default UntouchedPages;

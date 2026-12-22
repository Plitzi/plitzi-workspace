import Button from '@plitzi/plitzi-ui/Button';
import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useCallback, useMemo, useState } from 'react';

import { confirmFooter } from '@plitzi/sdk-style/builder';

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
  const { showDialog } = useModal();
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
    const answer: unknown = await showDialog(
      <Modal.Header>
        <h4 className="text-sm font-semibold">{`Delete ${String(untouched.length)} untouched page${untouched.length === 1 ? '' : 's'}?`}</h4>
      </Modal.Header>,
      <Modal.Body>
        <div className="flex flex-col gap-2 text-sm">
          <span>
            Nobody has changed these pages in three months. They will be deleted for ever, with their comments:
          </span>
          <ul className="list-disc pl-5">
            {untouched.map(page => (
              <li key={page.id}>{`${page.title}, last changed by ${page.updatedBy.name || 'someone'}`}</li>
            ))}
          </ul>
          <span>This cannot be undone.</span>
        </div>
      </Modal.Body>,
      confirmFooter('Delete', true),
      { size: 'sm' }
    );
    if (answer === true) {
      change(untouched.map(page => ({ op: 'deletePage', pageId: page.id })));
    }
  }, [change, showDialog, untouched]);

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

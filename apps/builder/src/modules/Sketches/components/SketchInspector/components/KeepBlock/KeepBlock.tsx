import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import { useCallback, useState } from 'react';

import { newSketchNodeId } from '../../../../helpers/ids';

import type { SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';
import type { FormEvent, KeyboardEvent } from 'react';

export type KeepBlockProps = {
  page: SketchPage;
  ids: readonly string[];
  /** What it is called unless named: the layer's own name, say. */
  suggested: string;
  change: (operations: SketchOperation[]) => readonly unknown[];
};

/** Keeps what is selected as a block of the sketch's library, named, to put down again from it — as Pizarra keeps one. */
const KeepBlock = ({ page, ids, suggested, change }: KeepBlockProps) => {
  const [name, setName] = useState('');
  const [kept, setKept] = useState<string>();

  const handleKeep = useCallback(
    (e: FormEvent) => {
      e.preventDefault();
      const named = name.trim() || suggested;
      if (
        change([{ op: 'keepBlock', id: newSketchNodeId('block'), name: named, pageId: page.id, ids: [...ids] }])
          .length === 0
      ) {
        setKept(`“${named}” is in the library (+), under “Saved in this sketch”.`);
        setName('');
      }
    },
    [change, ids, name, page.id, suggested]
  );

  // Typing its name is not the sketch's keys.
  const handleKeyDown = useCallback((e: KeyboardEvent) => e.stopPropagation(), []);

  return (
    <form className="flex flex-col gap-1.5" onSubmit={handleKeep}>
      <div className="flex items-center gap-1">
        <div className="min-w-0 grow">
          <Input
            size="xs"
            aria-label="The block's name"
            placeholder={`Name it, e.g. ${suggested}`}
            value={name}
            maxLength={120}
            onChange={setName}
            onKeyDown={handleKeyDown}
          />
        </div>
        <Button
          size="xs"
          intent="primary"
          type="submit"
          iconPlacement="before"
          aria-label="Save as a block"
          title="Save it in this sketch's library, to use it again"
        >
          <Button.Icon icon="fa-solid fa-check" />
        </Button>
      </div>
      {kept && (
        <p className="text-ui-fg-subtle text-xs" aria-live="polite">
          {kept}
        </p>
      )}
    </form>
  );
};

export default KeepBlock;

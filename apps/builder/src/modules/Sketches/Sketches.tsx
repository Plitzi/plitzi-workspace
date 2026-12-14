import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { useCallback, useMemo, useRef, useState } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';

import SketchEditor from './components/SketchEditor';
import SketchesStart from './components/SketchesStart';
import useSketchList from './hooks/useSketchList';

import type { SketchClipboard } from './hooks/useSketchKeys';

/**
 * Sketches (RFC 0022): a space's open surfaces where ideas are tried apart from it, drawn where the page's canvas is
 * with the space's own elements and design. The one open is the one left open, or the latest changed.
 */
const Sketches = () => {
  const [[storedCss]] = useBuilderStore(['schema.settings.customCss']);
  const customCss = typeof storedCss === 'string' ? storedCss : '';
  const { list, failed, create, remove } = useSketchList();
  const [opened, setOpened] = useStorage<string>('builder-state.sketches.open', '');
  const [refusal, setRefusal] = useState<string>();
  const clipboard: SketchClipboard = useRef(undefined);
  const sketches = useMemo(() => list?.sketches ?? [], [list]);
  const openId = sketches.some(sketch => sketch.id === opened) ? opened : sketches.at(0)?.id;
  const allowance = list?.usage.allowance.sketches;
  const full =
    list && allowance !== null && allowance !== undefined && list.usage.sketches >= allowance
      ? `The space holds ${String(list.usage.sketches)} of ${String(allowance)} sketches its plan includes`
      : undefined;

  const handleCreate = useCallback(async () => {
    const made = await create(`Sketch ${String(sketches.length + 1)}`);
    if ('refused' in made) {
      setRefusal(made.refused);

      return;
    }

    setRefusal(undefined);
    setOpened(made.id);
  }, [create, setOpened, sketches.length]);

  const handleCreateClick = useCallback(() => void handleCreate(), [handleCreate]);

  const handleDelete = useCallback(async () => {
    if (!openId) {
      return;
    }

    const refused = await remove(openId);
    setRefusal(refused);
  }, [openId, remove]);

  const handleDeleteClick = useCallback(() => void handleDelete(), [handleDelete]);

  const picker = useMemo(
    () => ({ sketches, full, onOpen: setOpened, onCreate: handleCreateClick, onDelete: handleDeleteClick }),
    [full, handleCreateClick, handleDeleteClick, setOpened, sketches]
  );

  if (!openId) {
    return (
      <SketchesStart
        loading={!list && !failed}
        failed={failed}
        refusal={refusal ?? full}
        onCreate={handleCreateClick}
      />
    );
  }

  return (
    <SketchEditor
      key={openId}
      sketchId={openId}
      customCss={customCss}
      usage={list?.usage}
      picker={picker}
      clipboard={clipboard}
    />
  );
};

export default Sketches;

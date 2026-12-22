import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { use, useCallback, useMemo, useRef, useState } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { SKETCH_OPEN_KEY } from '@pmodules/App/helpers/activeView';
import CommentsContext from '@pmodules/Comments/CommentsContext';

import SketchEditor from './components/SketchEditor';
import SketchesStart from './components/SketchesStart';
import useConfirmDeletion from './hooks/useConfirmDeletion';
import useSketchList from './hooks/useSketchList';

import type { SketchClipboard } from './hooks/useSketchCommands';

/**
 * Sketches: a space's open surfaces where ideas are tried apart from it, drawn where the page's canvas is
 * with the space's own elements and design. The one open is the one left open, or the latest changed.
 */
const Sketches = () => {
  const [[storedCss]] = useBuilderStore(['schema.settings.customCss']);
  const customCss = typeof storedCss === 'string' ? storedCss : '';
  const { list, failed, create, remove } = useSketchList();
  const confirmDeletion = useConfirmDeletion();
  const { viewerId } = use(CommentsContext);
  const [opened, setOpened] = useStorage<string>(SKETCH_OPEN_KEY, '');
  const [refusal, setRefusal] = useState<string>();
  const clipboard: SketchClipboard = useRef(undefined);
  const sketches = useMemo(() => list?.sketches ?? [], [list]);
  const openId = sketches.some(sketch => sketch.id === opened) ? opened : sketches.at(0)?.id;
  const allowance = list?.usage.allowance.sketches;
  const full =
    list && allowance !== null && allowance !== undefined && list.usage.sketches >= allowance
      ? `This space has ${String(list.usage.sketches)} of ${String(allowance)} sketches included in its plan`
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
    const summary = sketches.find(each => each.id === openId);
    if (!openId || !summary) {
      return;
    }

    const confirmed = await confirmDeletion({
      kind: 'sketch',
      title: summary.title,
      by: summary.createdBy,
      viewerId,
      pages: summary.pages
    });
    if (!confirmed) {
      return;
    }

    const refused = await remove(openId);
    setRefusal(refused);
  }, [confirmDeletion, openId, remove, sketches, viewerId]);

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

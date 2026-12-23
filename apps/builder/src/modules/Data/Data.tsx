import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { useTheme } from '@plitzi/sdk-shared/theme/react';
import { confirmFooter } from '@plitzi/sdk-style/builder';
import Notice from '@pmodules/App/components/Notice';
import ReadFailed from '@pmodules/App/components/ReadFailed';
import { isSaveKey, SAVED_MEANWHILE, SavedElsewhere, saveState, useWorkingFiles } from '@pmodules/FileTree';

import DataEditor from './components/DataEditor';
import DataHeader from './components/DataHeader';
import DataProblems from './components/DataProblems';
import DataSidebar from './components/DataSidebar';
import DataWelcome from './components/DataWelcome';
import { jsonProblemOf, STARTER_FILES } from './helpers';
import useData from './useData';

import type { DataProblem, DataRefusal, DataSaveResult } from '@plitzi/sdk-shared';

const EMPTY_FILES: Record<string, string> = {};

/**
 * The space's own data: JSON files its pages read on the server, edited here and saved as the draft — whole, against
 * the copy this panel read, so one saved since from elsewhere (an agent, a project's `plitzi space push`) is never
 * overwritten unseen. The live site reads what the space was last published with.
 */
const Data = () => {
  const { draft, failed, isLoading, refresh, save } = useData();
  const { showDialog } = useModal();
  const { resolvedTheme } = useTheme();
  const saved = draft?.files ?? EMPTY_FILES;
  const { files, modified, clashes, setFiles, takeSaved, discard } = useWorkingFiles('data', draft?.files);
  const [selectedFile, setSelectedFile] = useState('');
  const [problems, setProblems] = useState<DataProblem[]>([]);
  const [refusal, setRefusal] = useState<DataRefusal | undefined>(undefined);
  const [isSaving, setIsSaving] = useState(false);

  const names = useMemo(() => Object.keys(files).sort(), [files]);
  const broken = useMemo(() => names.filter(file => jsonProblemOf(files[file]) !== undefined), [files, names]);
  const current = Object.hasOwn(files, selectedFile) ? selectedFile : (names.at(0) ?? '');
  const hasFiles = names.length > 0;
  const hasSaved = Object.keys(saved).length > 0;
  const canSave = !isSaving && modified.length > 0;

  const showResult = useCallback((result: DataSaveResult | undefined) => {
    setProblems(result && !result.ok && 'problems' in result ? result.problems : []);
    setRefusal(result && !result.ok && 'refusal' in result ? result.refusal : undefined);
  }, []);

  const saveChanges = useCallback(async () => {
    if (isSaving || modified.length === 0) {
      return;
    }

    setIsSaving(true);
    try {
      showResult(await save(files));
    } finally {
      setIsSaving(false);
    }
  }, [files, isSaving, modified.length, save, showResult]);

  const handleSave = useCallback(() => {
    void saveChanges();
  }, [saveChanges]);

  // ⌘S / Ctrl+S saves, as in every editor — and never asks the browser to save the page.
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (isSaveKey(event)) {
        event.preventDefault();
        void saveChanges();
      }
    };
    window.addEventListener('keydown', handleKey);

    return () => window.removeEventListener('keydown', handleKey);
  }, [saveChanges]);

  const handleChange = useCallback(
    (text: string) => setFiles(previous => ({ ...previous, [current]: text })),
    [current, setFiles]
  );

  const handleAddFile = useCallback(
    (file: string) => {
      setFiles(previous => (Object.hasOwn(previous, file) ? previous : { ...previous, [file]: '{}\n' }));
      setSelectedFile(file);
    },
    [setFiles]
  );

  const handleRemoveFile = useCallback(
    (file: string) =>
      setFiles(previous => Object.fromEntries(Object.entries(previous).filter(([name]) => name !== file))),
    [setFiles]
  );

  const handleStart = useCallback(() => {
    setFiles(() => STARTER_FILES);
    setSelectedFile(Object.keys(STARTER_FILES)[0]);
  }, [setFiles]);

  // Back to what was last saved, every file — or to nothing, for data never saved.
  const handleDiscard = useCallback(async () => {
    const count = modified.length;
    const confirmed = await showDialog(
      <Modal.Header>
        <h4>Discard changes</h4>
      </Modal.Header>,
      <Modal.Body>
        <div className="px-3 py-2">
          <h4>
            {`The unsaved changes in ${String(count)} ${count === 1 ? 'file' : 'files'} will be lost, and the data will go back to the last save. Discard them?`}
          </h4>
        </div>
      </Modal.Body>,
      confirmFooter('Discard', true),
      { size: 'sm' }
    );
    if (confirmed) {
      discard();
      showResult(undefined);
    }
  }, [discard, modified.length, showDialog, showResult]);

  return (
    <div className="flex min-h-0 grow basis-0 flex-col">
      {/* Saving and discarding mean nothing before there is data, or a change to it: the welcome is the page. */}
      {(hasFiles || hasSaved) && (
        <DataHeader
          state={saveState(modified.length, problems.length, hasSaved)}
          files={names.length}
          canSave={canSave}
          isSaving={isSaving}
          canDiscard={!isSaving && modified.length > 0}
          onSave={handleSave}
          onDiscard={handleDiscard}
        />
      )}
      {failed && !draft && <ReadFailed className="px-6 pt-3" what="The data" onRetry={refresh} />}
      {clashes.length > 0 && (
        <div className="flex flex-col gap-2 px-6 pt-3">
          {clashes.map(file => (
            <SavedElsewhere key={file} file={file} onTake={takeSaved} />
          ))}
        </div>
      )}
      {refusal && (
        <div className="px-6 pt-3">
          <Notice tone="caution">{refusal.limit === 'version' ? SAVED_MEANWHILE : refusal.error}</Notice>
        </div>
      )}
      {!isLoading && draft && !hasFiles && !hasSaved && <DataWelcome onStart={handleStart} />}
      {(hasFiles || hasSaved) && (
        <div className="flex grow basis-0 overflow-hidden">
          <DataSidebar
            files={names}
            selectedFile={current}
            modified={modified}
            broken={broken}
            onSelectFile={setSelectedFile}
            onAddFile={handleAddFile}
            onRemoveFile={handleRemoveFile}
          />
          <div className="flex min-w-0 grow basis-0 flex-col overflow-hidden">
            {current && (
              <DataEditor
                file={current}
                value={files[current] ?? ''}
                modified={modified.includes(current)}
                problem={jsonProblemOf(files[current] ?? '')}
                theme={resolvedTheme}
                onChange={handleChange}
              />
            )}
            {!current && (
              <div className="text-ui-fg-subtle flex grow items-center justify-center p-6 text-sm">
                All files have been removed. Save to keep the data empty, or discard to bring them back.
              </div>
            )}
            {problems.length > 0 && <DataProblems problems={problems} onSelect={setSelectedFile} />}
          </div>
        </div>
      )}
    </div>
  );
};

export default Data;

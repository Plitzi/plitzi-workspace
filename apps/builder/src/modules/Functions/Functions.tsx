import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { FUNCTION_ROUTES_PREFIX } from '@plitzi/sdk-shared/actions';
import { useTheme } from '@plitzi/sdk-shared/theme/react';
import { confirmFooter } from '@plitzi/sdk-style/builder';
import ActionsContext from '@pmodules/Actions/ActionsContext';
import AppContext from '@pmodules/App/AppContext';
import Notice from '@pmodules/App/components/Notice';
import ReadFailed from '@pmodules/App/components/ReadFailed';
import { SERVER_SECTION_KEY } from '@pmodules/App/hooks/useOpenSettings';
import useData from '@pmodules/Data/useData';
import { isSaveKey, SAVED_MEANWHILE, SavedElsewhere, saveState, useWorkingFiles } from '@pmodules/FileTree';
import PlanNotice from '@pmodules/Space/components/PlanNotice';

import FunctionInspector from './components/FunctionInspector';
import FunctionsEditor from './components/FunctionsEditor';
import FunctionsGuide from './components/FunctionsGuide';
import FunctionsHeader from './components/FunctionsHeader';
import FunctionsOffer from './components/FunctionsOffer';
import FunctionsProblems from './components/FunctionsProblems';
import FunctionsSidebar from './components/FunctionsSidebar';
import FunctionsWelcome from './components/FunctionsWelcome';
import JobInspector from './components/JobInspector';
import { markKeyOf } from './editor/sourceMarks';
import useFunctionsTypeScript from './editor/useFunctionsTypeScript';
import {
  limitsBlockedBy,
  routeParts,
  sourceMarksOf,
  usersByTask,
  listedHosts,
  listedJobs,
  listedRoutes,
  listedTasks,
  STARTER_FILES,
  taskNameOf,
  unreadableIn,
  withCpu,
  withSize,
  writtenAt
} from './helpers';
import useFunctions from './useFunctions';

import type { NewTask, SourceEdit, SourcePlace } from './editor/source';
import type { LensPart, SourceMarkKind } from './editor/sourceMarks';
import type { EditorTarget, ListedTask, TaskUser } from './helpers';
import type {
  ActionRunReport,
  FunctionAskedLimits,
  FunctionSize,
  FunctionsProblem,
  FunctionsRefusal,
  FunctionsSaveResult
} from '@plitzi/sdk-shared';

const EMPTY_FILES: Record<string, string> = {};
const NO_USERS: readonly TaskUser[] = [];

/**
 * The space's own server code: its tasks, routes and jobs as the code declares them — listed as it is typed — its files,
 * edited with TypeScript that knows the contract, and the selected task's time limit and test run beside them. Saved as
 * the draft, built and checked on the platform; the live site runs what the space was last published with. A
 * project's `plitzi functions pull` edits the same files.
 */
const Functions = () => {
  const { functionsWorkerUrl } = use(AppContext);
  const { draft, failed, isLoading, refresh, save, install, remove, tryTask } = useFunctions();
  const { showDialog } = useModal();
  const { resolvedTheme } = useTheme();
  const saved = draft?.files ?? EMPTY_FILES;
  const manifest = draft?.manifest ?? null;
  const { files, modified, clashes, setFiles, takeSaved, discard } = useWorkingFiles('functions', draft?.files);
  const [selectedFile, setSelectedFile] = useState('index.ts');
  // The task the inspector shows — the first one declared until another is picked — or the job picked instead.
  const [picked, setPicked] = useState('');
  const [pickedJob, setPickedJob] = useState('');
  const [target, setTarget] = useState<EditorTarget | undefined>(undefined);
  // A task just written for us: brought into view once the code is read with it.
  const [awaited, setAwaited] = useState('');
  const [problems, setProblems] = useState<FunctionsProblem[]>([]);
  const [refusal, setRefusal] = useState<FunctionsRefusal | undefined>(undefined);
  const [isSaving, setIsSaving] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);
  const jumps = useRef(0);
  // A part of the inspector a task's lens opened: a new key each time, for the same part too.
  const [inspectorFocus, setInspectorFocus] = useState<{ part: LensPart; key: number } | undefined>(undefined);
  const { actions } = use(ActionsContext);
  const users = useMemo(() => usersByTask(actions), [actions]);
  // Opening an action is the Server view's to do: its section and the action it edits, kept where Actions reads them.
  const [, setServerSection] = useStorage<string>(SERVER_SECTION_KEY, '');
  const [, setEditingAction] = useStorage<string>('builder-state.actions.editing', '');
  // The space's data, for code that types what it reads: `typeof import('../data/posts.json')` resolves as in a project.
  const { draft: dataDraft } = useData();
  const typescript = useFunctionsTypeScript(functionsWorkerUrl, files, dataDraft?.files ?? EMPTY_FILES);
  const { source } = typescript;
  const tasks = useMemo(() => listedTasks(source, manifest), [source, manifest]);
  const routes = useMemo(() => listedRoutes(source, manifest), [source, manifest]);
  const jobs = useMemo(() => listedJobs(source, manifest), [source, manifest]);
  const hosts = useMemo(() => listedHosts(source, manifest), [source, manifest]);
  const declared = useMemo(
    () => ({ tasks: tasks.length, routes: routes.length, jobs: jobs.length }),
    [jobs.length, routes.length, tasks.length]
  );
  const sharedLimits = source?.defined ? source.limits : manifest?.limits;
  const selectedJob = pickedJob ? jobs.find(job => job.name === pickedJob) : undefined;
  const selectedTask = selectedJob ? undefined : (tasks.find(task => taskNameOf(task) === picked) ?? tasks.at(0));
  const selectedMark = useMemo(() => {
    if (selectedJob) {
      return markKeyOf({ kind: 'job', name: selectedJob.name });
    }

    return selectedTask ? markKeyOf({ kind: 'task', name: taskNameOf(selectedTask) }) : '';
  }, [selectedJob, selectedTask]);
  const marks = useMemo(
    () => sourceMarksOf({ file: selectedFile, tasks, routes, jobs, sharedLimits, users }),
    [jobs, routes, selectedFile, sharedLimits, tasks, users]
  );

  const names = useMemo(() => Object.keys(files).sort(), [files]);
  const extensions = useMemo(() => typescript.extensionsFor(selectedFile), [typescript, selectedFile]);
  const hasFiles = names.length > 0;
  const canSave = !isSaving && hasFiles && modified.length > 0;

  const jumpTo = useCallback((place: Pick<SourcePlace, 'file' | 'line'>, focus = true) => {
    jumps.current += 1;
    setSelectedFile(place.file);
    setTarget({ file: place.file, line: place.line, key: jumps.current, focus });
  }, []);

  const applyEdit = useCallback(
    (edit: SourceEdit | undefined) => {
      if (edit) {
        setFiles(current => ({ ...current, [edit.file]: edit.code }));
      }

      return Boolean(edit);
    },
    [setFiles]
  );

  useEffect(() => {
    const written = awaited ? tasks.find(task => taskNameOf(task) === awaited) : undefined;
    if (written?.at) {
      setAwaited('');
      jumpTo(written.at);
    }
  }, [awaited, jumpTo, tasks]);

  const handleChange = useCallback(
    (code: string) => setFiles(current => ({ ...current, [selectedFile]: code })),
    [selectedFile, setFiles]
  );

  const handleSelectTask = useCallback(
    (name: string) => {
      setPicked(name);
      setPickedJob('');
      const place = tasks.find(task => taskNameOf(task) === name)?.at;
      if (place) {
        jumpTo(place);
      }
    },
    [jumpTo, tasks]
  );

  // The code leads: a cursor put inside a task or a job shows it, without moving the code under it.
  const handleCursor = useCallback(
    (file: string, offset: number) => {
      const task = writtenAt(tasks, file, offset);
      if (task) {
        setPicked(taskNameOf(task));
        setPickedJob('');

        return;
      }

      const job = writtenAt(jobs, file, offset);
      if (job) {
        setPickedJob(job.name);
      }
    },
    [jobs, tasks]
  );

  const handleCreateTask = useCallback(
    async (task: NewTask) => {
      if (applyEdit(await typescript.addTask(task))) {
        setPicked(taskNameOf(task));
        setPickedJob('');
        setAwaited(taskNameOf(task));
      }
    },
    [applyEdit, typescript]
  );

  // A mark in the gutter is at its code already: it is shown in the panel, and the code stays where it is.
  const handlePick = useCallback((kind: SourceMarkKind, name: string) => {
    if (kind === 'task') {
      setPicked(name);
      setPickedJob('');
    }

    if (kind === 'job') {
      setPickedJob(name);
    }
  }, []);

  const handleLens = useCallback((kind: SourceMarkKind, name: string, part: LensPart) => {
    if (part === 'copy') {
      void navigator.clipboard.writeText(routeParts(name, FUNCTION_ROUTES_PREFIX).path);

      return;
    }

    if (kind === 'job') {
      setPickedJob(name);

      return;
    }

    jumps.current += 1;
    setPicked(name);
    setPickedJob('');
    setInspectorFocus({ part, key: jumps.current });
  }, []);

  const handleOpenAction = useCallback(
    (identifier: string) => {
      setEditingAction(identifier);
      setServerSection('actions');
    },
    [setEditingAction, setServerSection]
  );

  const handleSelectRoute = useCallback(
    (key: string) => {
      const place = routes.find(route => route.key === key)?.at;
      if (place) {
        jumpTo(place);
      }
    },
    [jumpTo, routes]
  );

  const handleSelectJob = useCallback(
    (name: string) => {
      setPickedJob(name);
      const place = jobs.find(job => job.name === name)?.at;
      if (place) {
        jumpTo(place);
      }
    },
    [jobs, jumpTo]
  );

  const handleSelectProblem = useCallback(
    (file: string, line?: number) => {
      if (line) {
        jumpTo({ file, line });
      } else {
        setSelectedFile(file);
      }
    },
    [jumpTo]
  );

  // Written into the task's code, and the code shown where it changed — without taking the keyboard off the control.
  const writeLimits = useCallback(
    async (task: ListedTask, limits: FunctionAskedLimits) => {
      if (task.at && applyEdit(await typescript.setTaskLimits(task.at, limits))) {
        jumpTo(task.at, false);
      }
    },
    [applyEdit, jumpTo, typescript]
  );

  const handleLimitsChange = useCallback(
    (task: ListedTask, cpuMs: number | undefined) => writeLimits(task, withCpu(task.limits, cpuMs)),
    [writeLimits]
  );

  const handleSizeChange = useCallback(
    (task: ListedTask, size: FunctionSize) => writeLimits(task, withSize(task.limits, size, sharedLimits)),
    [sharedLimits, writeLimits]
  );

  const handleAddFile = useCallback(
    (file: string) => {
      setFiles(current => (Object.hasOwn(current, file) ? current : { ...current, [file]: '' }));
      setSelectedFile(file);
    },
    [setFiles]
  );

  const handleRemoveFile = useCallback(
    (file: string) => {
      setFiles(current => Object.fromEntries(Object.entries(current).filter(([name]) => name !== file)));
      if (selectedFile === file) {
        setSelectedFile('index.ts');
      }
    },
    [selectedFile, setFiles]
  );

  const handleStart = useCallback(() => {
    setFiles(() => STARTER_FILES);
    setSelectedFile('index.ts');
  }, [setFiles]);

  const showResult = useCallback((result: FunctionsSaveResult | undefined) => {
    setProblems(result && !result.ok && 'problems' in result ? result.problems : []);
    setRefusal(result && !result.ok && 'refusal' in result ? result.refusal : undefined);
  }, []);

  /** Saves what changed, and answers whether the draft now holds it — `true` with nothing to save. */
  const saveChanges = useCallback(async (): Promise<boolean> => {
    if (!hasFiles || isSaving) {
      return false;
    }

    if (modified.length === 0) {
      return true;
    }

    setIsSaving(true);
    try {
      const result = await save(files);
      showResult(result);

      return result?.ok === true;
    } finally {
      setIsSaving(false);
    }
  }, [files, hasFiles, isSaving, modified.length, save, showResult]);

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

  // A run is of the saved draft: what changed is saved first, and a save that fails is why nothing ran.
  const handleRun = useCallback(
    async (task: string, params: Record<string, unknown>): Promise<ActionRunReport | undefined> => {
      if (!(await saveChanges())) {
        throw new Error('Not run, because the code could not be saved. The problems are shown below the code.');
      }

      return tryTask(task, params);
    },
    [saveChanges, tryTask]
  );

  const handleInstall = useCallback(async () => {
    setIsInstalling(true);
    try {
      showResult(await install());
    } finally {
      setIsInstalling(false);
    }
  }, [install, showResult]);

  // Back to what was last saved, every file — or to nothing, for functions never saved.
  const handleDiscard = useCallback(async () => {
    const count = modified.length;
    const confirmed = await showDialog(
      <Modal.Header>
        <h4>Discard changes</h4>
      </Modal.Header>,
      <Modal.Body>
        <div className="px-3 py-2">
          <h4>
            {`The unsaved changes in ${String(count)} ${count === 1 ? 'file' : 'files'} will be lost, and the code will go back to the last save. Discard them?`}
          </h4>
        </div>
      </Modal.Body>,
      confirmFooter('Discard', true),
      { size: 'sm' }
    );
    if (confirmed) {
      discard();
      setSelectedFile(current => (Object.hasOwn(saved, current) ? current : 'index.ts'));
      setTarget(undefined);
      setAwaited('');
      showResult(undefined);
    }
  }, [discard, modified.length, saved, showDialog, showResult]);

  const handleRemoveAll = useCallback(async () => {
    const confirmed = await showDialog(
      <Modal.Header>
        <h4>Remove the functions</h4>
      </Modal.Header>,
      <Modal.Body>
        <div className="px-3 py-2">
          <h4>
            Every step that runs one of these tasks will stop working in the builder. The live site keeps its own until
            you publish again. Remove them?
          </h4>
        </div>
      </Modal.Body>,
      confirmFooter('Remove', true),
      { size: 'sm' }
    );
    if (confirmed) {
      await remove();
      showResult(undefined);
    }
  }, [remove, showDialog, showResult]);

  return (
    <div className="flex min-h-0 grow basis-0 flex-col">
      <PlanNotice
        atPanelEdge
        capability="functions"
        meanwhile="You can write and save functions, but they will not run until then."
      />
      {/* Saving, discarding and the files' state mean nothing before there is code: the welcome is the page. */}
      {hasFiles && (
        <FunctionsHeader
          state={saveState(modified.length, problems.length, Boolean(manifest))}
          declared={declared}
          canSave={canSave}
          isSaving={isSaving}
          canDiscard={!isSaving && modified.length > 0}
          canRemove={Boolean(manifest)}
          onSave={handleSave}
          onDiscard={handleDiscard}
          onRemove={handleRemoveAll}
        />
      )}
      {failed && !draft && <ReadFailed className="px-6 pt-3" what="The functions" onRetry={refresh} />}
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
      {!hasFiles && draft?.offer && (
        <FunctionsOffer template={draft.offer.template} isInstalling={isInstalling} onInstall={handleInstall} />
      )}
      {!isLoading && !hasFiles && draft && !draft.offer && <FunctionsWelcome onStart={handleStart} />}
      {hasFiles && (
        <div className="flex grow basis-0 overflow-hidden">
          <FunctionsSidebar
            tasks={tasks}
            users={users}
            sharedLimits={sharedLimits}
            selectedTask={selectedTask ? taskNameOf(selectedTask) : ''}
            unreadableTasks={unreadableIn(source, 'tasks')}
            canCreateTask={typescript.ready && source?.defined === true}
            routes={routes}
            unreadableRoutes={unreadableIn(source, 'routes')}
            jobs={jobs}
            selectedJob={selectedJob?.name ?? ''}
            unreadableJobs={unreadableIn(source, 'jobs')}
            files={names}
            selectedFile={selectedFile}
            modified={modified}
            onSelectTask={handleSelectTask}
            onCreateTask={handleCreateTask}
            onSelectRoute={handleSelectRoute}
            onSelectJob={handleSelectJob}
            onSelectFile={setSelectedFile}
            onAddFile={handleAddFile}
            onRemoveFile={handleRemoveFile}
          />
          <div className="flex min-w-0 grow basis-0 flex-col overflow-hidden">
            <FunctionsEditor
              file={selectedFile}
              value={files[selectedFile] ?? ''}
              modified={modified.includes(selectedFile)}
              theme={resolvedTheme}
              extensions={extensions}
              checking={typescript.ready}
              target={target}
              onChange={handleChange}
              onCursor={handleCursor}
              marks={marks}
              selected={selectedMark}
              onPick={handlePick}
              onLens={handleLens}
            />
            {problems.length > 0 && <FunctionsProblems problems={problems} onSelect={handleSelectProblem} />}
          </div>
          {selectedTask && (
            <FunctionInspector
              task={selectedTask}
              sharedLimits={sharedLimits}
              hosts={hosts}
              limitsDisabledReason={limitsBlockedBy(typescript.ready, selectedTask)}
              modified={modified.length > 0}
              sizes={draft?.sizes ?? []}
              onLimitsChange={handleLimitsChange}
              onSizeChange={handleSizeChange}
              onRun={handleRun}
              usedBy={users.get(taskNameOf(selectedTask)) ?? NO_USERS}
              onOpenAction={handleOpenAction}
              focus={inspectorFocus}
            />
          )}
          {selectedJob && <JobInspector job={selectedJob} />}
          {!selectedTask && !selectedJob && <FunctionsGuide hasTasks={tasks.length > 0} />}
        </div>
      )}
    </div>
  );
};

export default Functions;

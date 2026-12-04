import { useCallback, useMemo, useState } from 'react';

import { FUNCTION_ROUTES_PREFIX } from '@plitzi/sdk-shared/actions';
import { FileItem, FolderItem, NewFile, SidebarSection, fileRows } from '@pmodules/FileTree';

import JobItem from './components/JobItem';
import NewTask from './components/NewTask';
import RouteItem from './components/RouteItem';
import TaskItem from './components/TaskItem';
import UnreadableNote from './components/UnreadableNote';
import { cpuOf, newFileName, routeParts, taskNameOf, usualNamespace } from '../../helpers';

import type { NewTask as NewTaskSpec } from '../../editor/source';
import type { ListedJob, ListedRoute, ListedTask } from '../../helpers';
import type { FunctionAskedLimits } from '@plitzi/sdk-shared';

export type FunctionsSidebarProps = {
  tasks: ListedTask[];
  /** What every task gets unless it asks for its own, from `defineFunctions`. */
  sharedLimits?: FunctionAskedLimits;
  selectedTask: string;
  /** Tasks the code builds in a way only running it can tell — a call, a spread of one: listed as last saved. */
  unreadableTasks: number;
  /** Whether a new task can be written for you: the code has been read, and it calls `defineFunctions`. */
  canCreateTask: boolean;
  routes: ListedRoute[];
  /** Routes the code builds in a way only running it can tell: listed as last saved. */
  unreadableRoutes: number;
  jobs: ListedJob[];
  selectedJob: string;
  /** Jobs the code builds in a way only running it can tell — a call, a spread of one: listed as last saved. */
  unreadableJobs: number;
  files: string[];
  selectedFile: string;
  /** The files whose text differs from what was last saved. */
  modified: string[];
  onSelectTask: (task: string) => void;
  onCreateTask: (task: NewTaskSpec) => void;
  onSelectRoute: (route: string) => void;
  onSelectJob: (job: string) => void;
  onSelectFile: (file: string) => void;
  onAddFile: (file: string) => void;
  onRemoveFile: (file: string) => void;
};

/**
 * What the functions are, as the code declares them right now: the tasks a step can run — a click from the code and
 * the inspector — the routes they answer at, the jobs they start, and the files they are written in.
 */
const FunctionsSidebar = ({
  tasks,
  sharedLimits,
  selectedTask,
  unreadableTasks,
  canCreateTask,
  routes,
  unreadableRoutes,
  jobs,
  selectedJob,
  unreadableJobs,
  files,
  selectedFile,
  modified,
  onSelectTask,
  onCreateTask,
  onSelectRoute,
  onSelectJob,
  onSelectFile,
  onAddFile,
  onRemoveFile
}: FunctionsSidebarProps) => {
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [isAddingFile, setIsAddingFile] = useState(false);
  const rows = useMemo(() => fileRows(files, 'index.ts'), [files]);

  const handleStartTask = useCallback(() => setIsAddingTask(true), []);

  const handleStopTask = useCallback(() => setIsAddingTask(false), []);

  const handleCreateTask = useCallback(
    (task: NewTaskSpec) => {
      onCreateTask(task);
      setIsAddingTask(false);
    },
    [onCreateTask]
  );

  const handleStartFile = useCallback(() => setIsAddingFile(true), []);

  const handleStopFile = useCallback(() => setIsAddingFile(false), []);

  const handleAddFile = useCallback(
    (file: string) => {
      onAddFile(file);
      setIsAddingFile(false);
    },
    [onAddFile]
  );

  return (
    <aside className="border-ui-line bg-ui-panel/60 flex w-64 shrink-0 flex-col gap-5 overflow-auto border-r p-2.5">
      <SidebarSection
        title="Tasks"
        count={tasks.length}
        actionTitle="New task"
        onAction={canCreateTask ? handleStartTask : undefined}
      >
        {isAddingTask && (
          <NewTask namespace={usualNamespace(tasks)} onCreate={handleCreateTask} onCancel={handleStopTask} />
        )}
        {tasks.length === 0 && unreadableTasks === 0 && !isAddingTask && (
          <span className="text-ui-fg-subtle px-1 text-xs">None yet. Each task is a step any action can run.</span>
        )}
        <div className="flex flex-col gap-0.5">
          {tasks.map(task => (
            <TaskItem
              key={taskNameOf(task)}
              name={taskNameOf(task)}
              title={task.title}
              cpu={cpuOf(task, sharedLimits)}
              selected={taskNameOf(task) === selectedTask}
              unsaved={!task.saved}
              onSelect={onSelectTask}
            />
          ))}
        </div>
        <UnreadableNote count={unreadableTasks} />
      </SidebarSection>
      <SidebarSection title="Routes" count={routes.length}>
        {routes.length === 0 && unreadableRoutes === 0 && (
          <span className="text-ui-fg-subtle px-1 text-xs">
            {`None. Routes answer HTTP under ${FUNCTION_ROUTES_PREFIX}.`}
          </span>
        )}
        <div className="flex flex-col gap-0.5">
          {routes.map(route => (
            <RouteItem
              key={route.key}
              routeKey={route.key}
              {...routeParts(route.key, FUNCTION_ROUTES_PREFIX)}
              onSelect={onSelectRoute}
            />
          ))}
        </div>
        <UnreadableNote count={unreadableRoutes} />
      </SidebarSection>
      <SidebarSection title="Jobs" count={jobs.length}>
        {jobs.length === 0 && unreadableJobs === 0 && (
          <span className="text-ui-fg-subtle px-1 text-xs">
            None. A job is long work the code starts, with progress a page can show.
          </span>
        )}
        <div className="flex flex-col gap-0.5">
          {jobs.map(job => (
            <JobItem
              key={job.name}
              name={job.name}
              maxSeconds={job.maxSeconds}
              selected={job.name === selectedJob}
              unsaved={!job.saved}
              onSelect={onSelectJob}
            />
          ))}
        </div>
        <UnreadableNote count={unreadableJobs} />
      </SidebarSection>
      <SidebarSection title="Files" count={files.length} actionTitle="New file" onAction={handleStartFile}>
        {isAddingFile && (
          <NewFile placeholder="lib/feed.ts" nameOf={newFileName} onAdd={handleAddFile} onCancel={handleStopFile} />
        )}
        <div className="flex flex-col gap-0.5">
          {rows.map(row => (
            <div key={`${row.kind}:${row.path}`}>
              {row.kind === 'folder' && <FolderItem name={row.path.split('/').pop() ?? row.path} depth={row.depth} />}
              {row.kind === 'file' && (
                <FileItem
                  path={row.path}
                  name={row.name}
                  depth={row.depth}
                  selected={row.path === selectedFile}
                  modified={modified.includes(row.path)}
                  removable={row.path !== 'index.ts'}
                  onSelect={onSelectFile}
                  onRemove={onRemoveFile}
                />
              )}
            </div>
          ))}
        </div>
      </SidebarSection>
    </aside>
  );
};

export default FunctionsSidebar;

import clsx from 'clsx';
import { useCallback, useState } from 'react';

import InspectorSection from '../InspectorSection';
import TaskSize from './components/TaskSize';
import TaskTest from './components/TaskTest';
import TimeLimit from './components/TimeLimit';
import { cpuOf, sizeOf, taskNameOf } from '../../helpers';

import type { ListedTask } from '../../helpers';
import type { ActionRunReport, FunctionAskedLimits, FunctionSize } from '@plitzi/sdk-shared';

export type FunctionInspectorProps = {
  task: ListedTask;
  /** What every task gets unless it asks for its own, from `defineFunctions`. */
  sharedLimits?: FunctionAskedLimits;
  hosts: string[];
  /** Why its limits cannot be written for you right now — the code is still being read, say — or nothing. */
  limitsDisabledReason: string;
  /** The code differs from the saved draft. */
  modified: boolean;
  /** The sizes the space's plan includes, smallest first. */
  sizes: readonly FunctionSize[];
  onLimitsChange: (task: ListedTask, cpuMs: number | undefined) => void;
  onSizeChange: (task: ListedTask, size: FunctionSize) => void;
  onRun: (task: string, params: Record<string, unknown>) => Promise<ActionRunReport | undefined>;
};

/**
 * The selected task: what it is as a step, how much CPU and memory a run of it may use — written into its code — and a
 * run of it in the sandbox, saving first when the code changed.
 */
const FunctionInspector = ({
  task,
  sharedLimits,
  hosts,
  limitsDisabledReason,
  modified,
  sizes,
  onLimitsChange,
  onSizeChange,
  onRun
}: FunctionInspectorProps) => {
  const name = taskNameOf(task);
  const cpu = cpuOf(task, sharedLimits);
  const size = sizeOf(task, sharedLimits);

  // The name a step runs it by, copied: what an action's step is given. Said copied for that name only.
  const [copied, setCopied] = useState('');

  const handleCopy = useCallback(() => {
    void navigator.clipboard.writeText(name);
    setCopied(name);
  }, [name]);

  const handleLimit = useCallback((cpuMs: number | undefined) => onLimitsChange(task, cpuMs), [onLimitsChange, task]);

  const handleSize = useCallback((picked: FunctionSize) => onSizeChange(task, picked), [onSizeChange, task]);

  return (
    <aside className="border-ui-line bg-ui-backdrop flex w-88 shrink-0 flex-col overflow-auto border-l">
      <header className="border-ui-line flex flex-col gap-1.5 border-b px-5 py-5">
        <div className="flex items-center gap-2">
          <span className="bg-primary-100 text-primary-700 dark:bg-primary-500/20 dark:text-primary-200 flex size-6 shrink-0 items-center justify-center rounded-md">
            <i className="fa-solid fa-bolt text-[11px]" />
          </span>
          <span className="text-ui-fg truncate text-sm font-semibold">{task.title || name}</span>
          {!task.saved && (
            <span className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
              Not saved
            </span>
          )}
        </div>
        <button
          type="button"
          className="text-ui-fg-subtle hover:text-ui-fg group flex w-fit items-center gap-1.5 text-xs"
          title="Copy the name a step runs it by"
          onClick={handleCopy}
        >
          <code>{name}</code>
          <i
            className={clsx('text-[11px]', {
              'fa-solid fa-check text-green-600 dark:text-green-400': copied === name,
              'fa-regular fa-copy opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100':
                copied !== name
            })}
          />
        </button>
        {task.description && <p className="text-ui-fg-muted mt-1 text-xs leading-relaxed">{task.description}</p>}
      </header>
      <InspectorSection title="Time limit">
        <TimeLimit ms={cpu.ms} asked={cpu.asked} disabledReason={limitsDisabledReason} onChange={handleLimit} />
      </InspectorSection>
      <InspectorSection title="Size">
        <TaskSize
          size={size.size}
          asked={size.asked}
          allowed={sizes}
          disabledReason={limitsDisabledReason}
          onChange={handleSize}
        />
      </InspectorSection>
      <InspectorSection title="Test" hint="Runs in the sandbox as you: its fetches and writes are real.">
        <TaskTest key={name} task={task} needsSave={modified || !task.saved} onRun={onRun} />
      </InspectorSection>
      <InspectorSection title="Hosts it may reach" hint="Every task’s ctx.fetch: anything else is refused.">
        {hosts.length === 0 && <span className="text-ui-fg-subtle text-xs">None — no fetch leaves.</span>}
        <div className="flex flex-wrap gap-1.5">
          {hosts.map(host => (
            <code key={host} className="bg-ui-raised text-ui-fg rounded-md px-2 py-0.5 text-xs">
              {host}
            </code>
          ))}
        </div>
      </InspectorSection>
    </aside>
  );
};

export default FunctionInspector;

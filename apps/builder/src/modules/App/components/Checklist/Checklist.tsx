import Button from '@plitzi/plitzi-ui/Button';
import clsx from 'clsx';

import ViewSection from '@pmodules/App/components/ViewSection';

import type { ReactNode } from 'react';

export type ChecklistStep = {
  id: string;
  label: string;
  /** How, in a sentence — said under the next step only. */
  how: string;
  done: boolean;
  /** Said beside a step done: what did it. */
  doneWith?: string;
  action?: ReactNode;
};

export type ChecklistProps = {
  id: string;
  title: string;
  description: string;
  steps: readonly ChecklistStep[];
  onHide: () => void;
};

/**
 * A few steps to a goal, each ticked by what the space holds — never by a click — and the next one open with its way
 * in. Hidden by its owner; its view hides it once every step is done.
 */
const Checklist = ({ id, title, description, steps, onHide }: ChecklistProps) => {
  const next = steps.find(step => !step.done);
  const done = steps.filter(step => step.done).length;

  return (
    <ViewSection
      id={id}
      title={title}
      description={description}
      rows
      actions={
        <>
          <span className="text-ui-fg-subtle text-xs">
            {done} of {steps.length}
          </span>
          <Button size="xs" intent="secondary" border="none" onClick={onHide}>
            Hide
          </Button>
        </>
      }
    >
      <ol className="divide-ui-line flex flex-col divide-y">
        {steps.map(step => (
          <li
            key={step.id}
            className={clsx(
              'flex items-center gap-3.5 px-5 py-3',
              step === next && 'bg-primary-50/70 dark:bg-primary-400/8'
            )}
          >
            <span
              aria-hidden="true"
              className={clsx(
                'flex size-5 shrink-0 items-center justify-center rounded-full text-[10px]',
                step.done && 'bg-emerald-500 text-white dark:bg-emerald-400 dark:text-emerald-950',
                !step.done && step === next && 'border-primary-500 border-2',
                !step.done && step !== next && 'border-ui-line-strong border-2'
              )}
            >
              {step.done && <i className="fa-solid fa-check" />}
            </span>
            <span className="flex min-w-0 grow flex-col gap-0.5">
              <span
                className={clsx('text-sm', step.done ? 'text-ui-fg-subtle line-through' : 'text-ui-fg font-medium')}
              >
                {step.label}
                <span className="sr-only">{step.done ? ' — done' : ''}</span>
              </span>
              {step === next && <span className="text-ui-fg-muted text-xs">{step.how}</span>}
            </span>
            {step.done && step.doneWith && <span className="text-ui-fg-subtle truncate text-xs">{step.doneWith}</span>}
            {step === next && step.action}
          </li>
        ))}
      </ol>
    </ViewSection>
  );
};

export default Checklist;

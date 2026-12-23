import Button from '@plitzi/plitzi-ui/Button';
import clsx from 'clsx';
import { useCallback, useState } from 'react';

import { useConfirm } from '@plitzi/sdk-style/builder';

import { maintenanceWords } from './helpers';
import { ENVIRONMENT_META } from '../../helpers/environments';

import type { Environment } from '@plitzi/sdk-shared';
import type { TSpaceMaintenanceEntry } from '@plitzi/sdk-shared/network';
import type { ChangeEvent } from 'react';

export type MaintenanceRowProps = {
  entry: TSpaceMaintenanceEntry & { environment: Environment };
  /** This environment is being changed right now. */
  working: boolean;
  onBegin: (environment: Environment, message: string, until: string | undefined) => void;
  onEnd: (environment: Environment) => void;
};

/**
 * One environment's maintenance: under one — since when, until when, what it says — and the way to open it again; or
 * open, with what visitors will be told and when it is expected to end, and the way to begin one.
 */
const MaintenanceRow = ({ entry, working, onBegin, onEnd }: MaintenanceRowProps) => {
  const { environment, since, until, message, by } = entry;
  const meta = ENVIRONMENT_META[environment];
  const confirm = useConfirm();
  const [said, setSaid] = useState('');
  /** The expected end, as the person's own clock reads it (`datetime-local`). */
  const [ends, setEnds] = useState('');

  const handleSaid = useCallback((event: ChangeEvent<HTMLInputElement>) => setSaid(event.target.value), []);

  const handleEnds = useCallback((event: ChangeEvent<HTMLInputElement>) => setEnds(event.target.value), []);

  const handleBegin = useCallback(async () => {
    const confirmed = await confirm({
      title: `Put ${meta.label} under maintenance?`,
      body: 'Its visitors will see the maintenance page at every address from now on, and nothing in the space will run there until you open it again.',
      action: 'Put under maintenance'
    });
    if (confirmed) {
      onBegin(environment, said.trim(), ends ? new Date(ends).toISOString() : undefined);
    }
  }, [confirm, meta.label, onBegin, environment, said, ends]);

  const handleClickBegin = useCallback(() => void handleBegin(), [handleBegin]);

  const handleEnd = useCallback(() => onEnd(environment), [onEnd, environment]);

  return (
    <section
      aria-label={`${meta.label} maintenance`}
      className="border-ui-line flex flex-col gap-2 rounded-lg border px-3 py-2"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className={clsx('size-2 shrink-0 rounded-full', meta.dot)} aria-hidden />
        <span className="text-ui-fg text-sm font-medium">{meta.label}</span>
        {since && (
          <span className="text-xs text-amber-700 dark:text-amber-400">{maintenanceWords({ since, until, by })}</span>
        )}
        {!since && <span className="text-ui-fg-subtle text-xs">Open</span>}
      </div>
      {since && message && <p className="text-ui-fg-muted text-xs">&ldquo;{message}&rdquo;</p>}
      {since && (
        <Button size="sm" intent="secondary" className="self-end" disabled={working} onClick={handleEnd}>
          {working ? 'Opening…' : 'Open again'}
        </Button>
      )}
      {!since && (
        <div className="flex flex-col gap-2">
          <label className="text-ui-fg-muted flex flex-col gap-1 text-xs">
            Message to visitors
            <input
              type="text"
              value={said}
              placeholder="We are making some improvements and will be back shortly."
              className="border-ui-line bg-ui-panel text-ui-fg rounded-md border px-2 py-1 text-xs"
              onChange={handleSaid}
            />
          </label>
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-ui-fg-muted flex flex-col gap-1 text-xs">
              Expected back (your time)
              <input
                type="datetime-local"
                value={ends}
                className="border-ui-line bg-ui-panel text-ui-fg rounded-md border px-1.5 py-1 text-xs"
                onChange={handleEnds}
              />
            </label>
            <Button size="sm" intent="secondary" className="ml-auto" disabled={working} onClick={handleClickBegin}>
              {working ? 'Putting under maintenance…' : 'Put under maintenance'}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
};

export default MaintenanceRow;

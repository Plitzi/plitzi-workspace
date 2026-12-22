import Button from '@plitzi/plitzi-ui/Button';
import clsx from 'clsx';

import { runFailed } from '@pmodules/Actions/helpers';
import ViewSection from '@pmodules/App/components/ViewSection';
import { ageAgo } from '@pmodules/App/helpers/age';

import type { ActionEvent } from '@plitzi/sdk-shared';

export type RecentRunsProps = {
  events: readonly ActionEvent[];
  /** Each action's name, by its identifier. */
  names: ReadonlyMap<string, string>;
  onOpenActions: () => void;
};

/** The newest runs of every action: which, whether it went through — and where it stopped when it did not — and when. */
const RecentRuns = ({ events, names, onOpenActions }: RecentRunsProps) => (
  <ViewSection
    id="recent-runs"
    title="Lately"
    description="The latest runs of your actions, from a page, a webhook or a schedule."
    rows
    actions={
      <Button size="xs" intent="secondary" border="none" onClick={onOpenActions}>
        Actions
      </Button>
    }
  >
    {events.length === 0 && (
      <span className="text-ui-fg-subtle px-5 py-4 text-sm">Nothing has run yet. Runs appear here as they happen.</span>
    )}
    {events.map(event => {
      const failed = runFailed(event);

      return (
        <div key={event.id} className="grid grid-cols-[1rem_minmax(0,1fr)_auto] items-center gap-3 px-5 py-2.5 text-xs">
          <i
            className={clsx(
              'text-center',
              failed
                ? 'fa-solid fa-circle-xmark text-red-600 dark:text-red-400'
                : 'fa-solid fa-circle-check text-emerald-600 dark:text-emerald-400'
            )}
          />
          <span className="min-w-0 truncate">
            <span className="text-ui-fg font-medium">{names.get(event.actionId) ?? 'A removed action'}</span>{' '}
            <span className={failed ? 'text-red-700 dark:text-red-300' : 'text-ui-fg-subtle'}>
              {failed
                ? `— ${event.refused ? `refused: ${event.reason ?? 'access denied'}` : (event.detail ?? event.status)}`
                : `· ${event.trigger}${event.durationMs ? ` · ${String(event.durationMs)} ms` : ''}`}
            </span>
          </span>
          <span className="text-ui-fg-subtle" title={new Date(event.createdAt * 1000).toLocaleString()}>
            {ageAgo(event.createdAt * 1000)}
          </span>
        </div>
      );
    })}
  </ViewSection>
);

export default RecentRuns;

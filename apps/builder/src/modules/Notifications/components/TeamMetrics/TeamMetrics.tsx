import { useEffect, useState } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import { pageNameOf } from '@pmodules/Reviews/helpers';

import MetricTile from './components/MetricTile';
import { countOf, durationWords } from '../../helpers';

import type { TeamMetrics as Metrics } from '@plitzi/sdk-shared/notifications';

/** The pages listed with their open threads: the busiest few, the rest counted in the total. */
const PAGES_SHOWN = 5;

/**
 * How the team works on the space over the last 30 days: how long a thread takes to be resolved and a version to be
 * approved — in minutes, hours or days, as long as they took — what is still open and where, and what agents took on.
 */
const TeamMetrics = () => {
  const { query } = useBuilderNetwork();
  const [flat] = useBuilderStore('schema.flat');
  const [metrics, setMetrics] = useState<Metrics | undefined>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    void query('SpaceTeamMetrics', {}, 'network-only', true).then(answer => {
      if (live) {
        setMetrics(answer.result?.SpaceTeamMetrics);
        setFailed(!answer.result);
      }
    });

    return () => {
      live = false;
    };
  }, [query]);

  if (failed) {
    return (
      <p className="text-ui-fg-subtle p-3 text-xs">
        The team’s numbers could not be loaded. Close this and open it again.
      </p>
    );
  }

  if (!metrics) {
    return <p className="text-ui-fg-subtle p-3 text-xs">Loading the team’s numbers…</p>;
  }

  const open = metrics.openByPage.reduce((sum, page) => sum + page.open, 0);
  const busiest = metrics.openByPage.slice(0, PAGES_SHOWN);
  const most = busiest[0]?.open ?? 0;

  return (
    <section className="flex flex-col gap-3 p-3 text-xs" aria-label="How the team works">
      <p className="text-ui-fg-muted">The last 30 days in this space.</p>
      <dl className="grid grid-cols-2 gap-2">
        <MetricTile
          icon="fa-solid fa-comment-dots"
          label="Resolving a thread"
          {...(metrics.resolveHours === null ? {} : { value: durationWords(metrics.resolveHours) })}
          hint={
            metrics.resolveHours === null
              ? 'No threads resolved yet'
              : `From opened to resolved, average of ${countOf(metrics.resolvedThreads, 'thread')}`
          }
        />
        <MetricTile
          icon="fa-solid fa-clipboard-check"
          label="Approving a version"
          {...(metrics.reviewHours === null ? {} : { value: durationWords(metrics.reviewHours) })}
          hint={
            metrics.reviewHours === null
              ? 'No versions approved yet'
              : `From requested to approved, average of ${countOf(metrics.approvedReviews, 'version')}`
          }
        />
        <MetricTile
          icon="fa-regular fa-comments"
          label="Open threads"
          value={String(open)}
          hint={
            open === 0
              ? 'Nothing open'
              : `On ${String(metrics.openByPage.length)} ${metrics.openByPage.length === 1 ? 'page' : 'pages'}`
          }
        />
        <MetricTile
          icon="fa-solid fa-robot"
          label="Agents worked on"
          value={String(metrics.agentThreads)}
          hint={metrics.agentThreads === 1 ? 'Thread: written in or changed' : 'Threads: written in or changed'}
        />
      </dl>
      {busiest.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-ui-fg-muted text-[11px] font-medium">Where threads are open</span>
          <ul className="flex flex-col gap-1.5">
            {busiest.map(page => (
              <li key={page.pageId} className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)_auto] items-center gap-2">
                <span className="text-ui-fg truncate">{pageNameOf(flat, page.pageId)}</span>
                <span className="bg-ui-raised h-1.5 overflow-hidden rounded-full" aria-hidden>
                  <span
                    className="bg-primary-500 block h-full rounded-full"
                    style={{ width: `${String((page.open / most) * 100)}%` }}
                  />
                </span>
                <span className="text-ui-fg-muted tabular-nums">{page.open}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};

export default TeamMetrics;

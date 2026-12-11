import { useEffect, useState } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import { pageNameOf } from '@pmodules/Reviews/helpers';

import type { TeamMetrics as Metrics } from '@plitzi/sdk-shared/notifications';

const hours = (value: number | null): string =>
  value === null ? '—' : value < 24 ? `${String(value)} h` : `${String(Math.round((value / 24) * 10) / 10)} d`;

/** How the team works on the space over the last 30 days: the digest's numbers, on the space. */
const TeamMetrics = () => {
  const { query } = useBuilderNetwork();
  const [flat] = useBuilderStore('schema.flat');
  const [metrics, setMetrics] = useState<Metrics | undefined>();

  useEffect(() => {
    let live = true;
    void query('SpaceTeamMetrics', {}, 'network-only', true).then(answer => {
      if (live && answer.result) {
        setMetrics(answer.result.SpaceTeamMetrics);
      }
    });

    return () => {
      live = false;
    };
  }, [query]);

  if (!metrics) {
    return null;
  }

  const busiest = metrics.openByPage.slice(0, 3);

  return (
    <section className="border-ui-line flex flex-col gap-2 border-t p-3 text-xs" aria-label="How the team works">
      <h4 className="font-semibold">How the team works · 30 days</h4>
      <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1">
        <dt className="text-ui-fg-muted">A thread resolved in</dt>
        <dd>{hours(metrics.resolveHours)}</dd>
        <dt className="text-ui-fg-muted">A version approved in</dt>
        <dd>{hours(metrics.reviewHours)}</dd>
        <dt className="text-ui-fg-muted">Threads agents worked on</dt>
        <dd>{metrics.agentThreads}</dd>
      </dl>
      {busiest.length > 0 && (
        <p className="text-ui-fg-muted">
          Open threads: {busiest.map(page => `${pageNameOf(flat, page.pageId)} (${String(page.open)})`).join(', ')}
        </p>
      )}
    </section>
  );
};

export default TeamMetrics;

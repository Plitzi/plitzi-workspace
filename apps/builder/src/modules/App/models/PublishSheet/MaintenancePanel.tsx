import { useCallback, useState } from 'react';

import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import { errorOf } from './helpers';
import MaintenanceRow from './MaintenanceRow';
import Notice from '../../components/Notice';

import type { Environment } from '@plitzi/sdk-shared';
import type { TSpaceMaintenanceEntry } from '@plitzi/sdk-shared/network';

/** The link a maintenance just begun answered: said this once, for whoever should see the space meanwhile. */
type Opened = { environment: string; link: string | undefined; token: string | undefined };

const isEnvironment = (value: string): value is Environment =>
  value === 'main' || value === 'development' || value === 'staging' || value === 'production';

/**
 * The space's maintenance, one environment at a time: its visitors see its maintenance page with a 503 and nothing of
 * it runs — no action, function, job or schedule — while its own people see it as it is. Begun only where every version
 * the environment serves has its maintenance page; the platform says which do not, and the link is said once.
 */
const MaintenancePanel = () => {
  const { mutate } = useBuilderNetwork();
  const {
    data: entries = [],
    isLoading,
    mutate: refresh
  } = useGraphQL('SpaceMaintenance', data => data?.SpaceMaintenance, undefined, { revalidateOnMount: true });
  const [working, setWorking] = useState<Environment>();
  const [failure, setFailure] = useState<string>();
  const [opened, setOpened] = useState<Opened>();

  const handleBegin = useCallback(
    async (environment: Environment, message: string, until: string | undefined) => {
      setWorking(environment);
      setFailure(undefined);
      setOpened(undefined);
      const { result, error } = await mutate(
        'SpaceMaintenanceBegin',
        { environment, ...(message ? { message } : {}), ...(until ? { until } : {}) },
        true
      );
      setWorking(undefined);
      if (!result) {
        setFailure(errorOf(error, `${environment} was not put under maintenance.`));

        return;
      }

      setOpened({ environment, link: result.link ?? undefined, token: result.token ?? undefined });
      await refresh();
    },
    [mutate, refresh]
  );

  const handleEnd = useCallback(
    async (environment: Environment) => {
      setWorking(environment);
      setFailure(undefined);
      const { result, error } = await mutate('SpaceMaintenanceEnd', { environment }, true);
      setWorking(undefined);
      if (!result) {
        setFailure(errorOf(error, `${environment} was not opened again.`));

        return;
      }

      setOpened(undefined);
      await refresh();
    },
    [mutate, refresh]
  );

  const handleCloseOpened = useCallback(() => setOpened(undefined), []);

  const shown = entries.filter((entry): entry is TSpaceMaintenanceEntry & { environment: Environment } =>
    isEnvironment(entry.environment)
  );

  return (
    <div className="flex flex-col gap-3">
      <p className="text-ui-fg-subtle text-xs">
        Under maintenance, an environment&rsquo;s visitors see its maintenance page at every address, sent with 503 and
        never indexed, and nothing of the space runs there — no action, function, job or schedule. You and its other
        people see it as it is. It needs a page whose type is &ldquo;The maintenance page&rdquo;, published there.
      </p>
      {opened && (
        <Notice tone="success" onClose={handleCloseOpened}>
          <span className="flex flex-col gap-1">
            <span>{opened.environment} is under maintenance. Whoever should see it as it is meanwhile opens:</span>
            {opened.link && <code className="break-all select-all">{opened.link}</code>}
            {!opened.link && opened.token && (
              <code className="break-all select-all">?plitzi-maintenance={opened.token}</code>
            )}
            <span>It is shown this once.</span>
          </span>
        </Notice>
      )}
      {failure && <Notice tone="danger">{failure}</Notice>}
      {isLoading && entries.length === 0 && <p className="text-ui-fg-subtle text-xs">Reading…</p>}
      {shown.map(entry => (
        <MaintenanceRow
          key={entry.environment}
          entry={entry}
          working={working === entry.environment}
          onBegin={handleBegin}
          onEnd={handleEnd}
        />
      ))}
    </div>
  );
};

export default MaintenancePanel;

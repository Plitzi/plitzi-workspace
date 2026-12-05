import { useCallback, useState } from 'react';

import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import { errorOf } from './helpers';
import MaintenanceRow from './MaintenanceRow';
import Notice from '../../components/Notice';

import type { Environment } from '@plitzi/sdk-shared';
import type { TSpaceMaintenanceEntry } from '@plitzi/sdk-shared/network';

const isEnvironment = (value: string): value is Environment =>
  value === 'main' || value === 'development' || value === 'staging' || value === 'production';

/**
 * The space's maintenance, one environment at a time: its visitors see its maintenance page with a 503 and nothing of
 * it runs — no action, function, job or schedule; its own people see that page too. Begun only where the version the
 * environment shows has its maintenance page; the platform says which does not.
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
  const [begun, setBegun] = useState<Environment>();

  const handleBegin = useCallback(
    async (environment: Environment, message: string, until: string | undefined) => {
      setWorking(environment);
      setFailure(undefined);
      setBegun(undefined);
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

      setBegun(environment);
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

      setBegun(undefined);
      await refresh();
    },
    [mutate, refresh]
  );

  const handleCloseBegun = useCallback(() => setBegun(undefined), []);

  const shown = entries.filter((entry): entry is TSpaceMaintenanceEntry & { environment: Environment } =>
    isEnvironment(entry.environment)
  );

  return (
    <div className="flex flex-col gap-3">
      <p className="text-ui-fg-subtle text-xs">
        Under maintenance, an environment&rsquo;s visitors see its maintenance page at every address, sent with 503 and
        never indexed, and nothing of the space runs there — no action, function, job or schedule. Its own people see
        that page too; the builder still draws every page, to work on. It needs a page whose type is &ldquo;The
        maintenance page&rdquo;, published there.
      </p>
      {begun && (
        <Notice tone="success" onClose={handleCloseBegun}>
          {begun} is under maintenance: every visitor sees its maintenance page — you too, outside the builder.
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

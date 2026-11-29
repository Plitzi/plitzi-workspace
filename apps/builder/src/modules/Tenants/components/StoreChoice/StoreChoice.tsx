import Select from '@plitzi/plitzi-ui/Select';
import { useCallback } from 'react';

import Notice from '@pmodules/App/components/Notice';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';
import useSpaceEntitlements from '@pmodules/Space/hooks/useSpaceEntitlements';

export type StoreValue = { store: 'platform' | 'database'; credential: string | null };

export type StoreChoiceProps = {
  /** What is kept, as the labels say it: `tenants`, `accounts`. */
  what: string;
  /** Where they are kept now, as the server said. */
  kept: StoreValue;
  value: StoreValue;
  onChange: (value: StoreValue) => void;
};

/** The space's own database is a capability of its plan (`tenantsDatabase`), as the server's entitlements name it. */
const CAPABILITY = 'tenantsDatabase';

/**
 * Where a space keeps its tenants, or its accounts: the platform's tables, or a MySQL or MariaDB database of its own,
 * named by one of its credentials — the ones that name a database are offered. Leaving the store they are in now moves
 * them, which the panel says before anybody saves.
 */
const StoreChoice = ({ what, kept, value, onChange }: StoreChoiceProps) => {
  const { locked } = useSpaceEntitlements();
  const { data: databases = [] } = useGraphQL('SpaceCredentials', result =>
    result?.SpaceCredentials.edges.filter(credential => credential.database)
  );
  const missing = locked(CAPABILITY);
  const moves = value.store !== kept.store || (value.store === 'database' && value.credential !== kept.credential);

  const handleStore = useCallback(
    (store: string) =>
      onChange(
        store === 'database'
          ? { store: 'database', credential: value.credential ?? databases.at(0)?.identifier ?? null }
          : { store: 'platform', credential: null }
      ),
    [databases, onChange, value.credential]
  );

  const handleCredential = useCallback(
    (credential: string) => onChange({ store: 'database', credential: credential || null }),
    [onChange]
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Select
          size="sm"
          name={`${what}-store`}
          value={value.store}
          onChange={handleStore}
          aria-label={`Where its ${what} are kept`}
        >
          <option value="platform">Plitzi — managed for you</option>
          <option value="database" disabled={missing !== undefined && kept.store !== 'database'}>
            A database of your own — MySQL or MariaDB
          </option>
        </Select>
        {value.store === 'database' && (
          <Select
            size="sm"
            name={`${what}-credential`}
            value={value.credential ?? ''}
            onChange={handleCredential}
            aria-label="The database"
          >
            <option value="">Pick one of the space's database credentials</option>
            {databases.map(credential => (
              <option key={credential.identifier} value={credential.identifier}>
                {credential.name} ({credential.database})
              </option>
            ))}
          </Select>
        )}
      </div>
      {missing && kept.store !== 'database' && (
        <Notice tone="info">
          {missing.label}{' '}
          {missing.requires ? `is included in the ${missing.requires} plan and above.` : 'is not included.'}
        </Notice>
      )}
      {value.store === 'database' && databases.length === 0 && (
        <Notice tone="caution">
          The space has no database credential yet: add one in Credentials — a custom one with an engine (mysql or
          mariadb) and a dsn, as a db.query step reads.
        </Notice>
      )}
      {moves && (
        <Notice tone="info">
          Saving moves every one of its {what} there, as it is — nothing about them changes, and nobody signs in again.
          Writes to them wait while it does; the place they leave is emptied after.
        </Notice>
      )}
    </div>
  );
};

export default StoreChoice;

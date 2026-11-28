import Badge from '@plitzi/plitzi-ui/Badge';
import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import { useCallback, useState } from 'react';

import Notice from '@pmodules/App/components/Notice';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import type { Environment, SpaceTenant } from '@plitzi/sdk-shared';

export type TenantDomainsProps = {
  tenant: SpaceTenant;
  /** The environment it is a business of. */
  environment: Environment;
  /** Called after any change, to read the tenant again. */
  onChanged: () => Promise<unknown>;
};

const messageOf = (error: string | Error | undefined, fallback: string): string =>
  (error instanceof Error ? error.message : error) || fallback;

/**
 * A business's own domains: added with the records to publish on its zone, checked when they are published, and served
 * from the next request once proven.
 */
const TenantDomains = ({ tenant, environment, onChanged }: TenantDomainsProps) => {
  const { mutate } = useBuilderNetwork();
  const [domain, setDomain] = useState('');
  const [said, setSaid] = useState<{ tone: 'success' | 'danger' | 'caution'; text: string } | undefined>();

  const handleAdd = useCallback(async () => {
    const response = await mutate('SpaceAddTenantDomain', { environment, id: tenant.id, domain: domain.trim() });
    if (!response.success) {
      setSaid({ tone: 'danger', text: messageOf(response.error, 'The domain was not added.') });

      return;
    }

    setDomain('');
    setSaid({ tone: 'success', text: 'Added. Publish its records, then check it.' });
    await onChanged();
  }, [domain, environment, mutate, onChanged, tenant.id]);

  const handleCheck = useCallback(
    (name: string) => async () => {
      const response = await mutate('SpaceVerifyTenantDomain', { environment, id: tenant.id, domain: name });
      if (!response.success || !response.result) {
        setSaid({ tone: 'danger', text: messageOf(response.error, 'The domain could not be checked.') });

        return;
      }

      const { verified, ownership, routing } = response.result;
      setSaid(
        verified
          ? { tone: 'success', text: `${name} is proven: it serves ${tenant.name} from the next request.` }
          : {
              tone: 'caution',
              text: `${name} is not proven yet: ${ownership.ok ? '' : `its TXT record (${ownership.expected}) was not found. `}${routing.ok ? '' : `It does not point at ${routing.expected} yet. `}DNS can take a while to answer the change.`
            }
      );
      await onChanged();
    },
    [environment, mutate, onChanged, tenant.id, tenant.name]
  );

  const handleRemove = useCallback(
    (name: string) => async () => {
      const response = await mutate('SpaceRemoveTenantDomain', { environment, id: tenant.id, domain: name });
      setSaid(
        response.success
          ? { tone: 'success', text: `${name} is removed: it serves nothing from the next request.` }
          : { tone: 'danger', text: messageOf(response.error, 'The domain was not removed.') }
      );
      await onChanged();
    },
    [environment, mutate, onChanged, tenant.id]
  );

  return (
    <div className="flex flex-col gap-2">
      {tenant.domains.map(entry => (
        <div key={entry.domain} className="border-ui-line flex flex-col gap-1 rounded-sm border px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-sm">{entry.domain}</span>
            <div className="flex items-center gap-2">
              <Badge intent={entry.verified ? 'success' : 'warning'} size="xs" solid={false}>
                {entry.verified ? 'Proven' : 'Waiting for its records'}
              </Badge>
              {!entry.verified && (
                <Button size="xs" intent="secondary" onClick={handleCheck(entry.domain)}>
                  Check
                </Button>
              )}
              <Button size="xs" intent="danger" onClick={handleRemove(entry.domain)}>
                Remove
              </Button>
            </div>
          </div>
          {entry.records.map(record => (
            <code key={`${record.type}-${record.name}`} className="text-ui-fg-subtle text-xs break-all">
              {record.type} {record.name} → {record.value}
            </code>
          ))}
        </div>
      ))}
      <div className="flex items-end gap-2">
        <Input
          size="sm"
          className="grow"
          name={`domain-${tenant.id}`}
          value={domain}
          onChange={setDomain}
          label="A domain of its own"
          placeholder="shop.example.com"
        />
        <Button size="sm" onClick={handleAdd} disabled={domain.trim() === ''}>
          Add domain
        </Button>
      </div>
      {said && <Notice tone={said.tone}>{said.text}</Notice>}
    </div>
  );
};

export default TenantDomains;

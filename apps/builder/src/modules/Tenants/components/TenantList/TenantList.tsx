import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import { useCallback, useState } from 'react';

import Notice from '@pmodules/App/components/Notice';
import ViewSection from '@pmodules/App/components/ViewSection';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import TenantRow from '../TenantRow';

import type { TenantsContract } from '@plitzi/sdk-shared/tenants';

export type TenantListProps = {
  contract: TenantsContract;
};

const PAGE = 50;

const messageOf = (error: string | Error | undefined, fallback: string): string =>
  (error instanceof Error ? error.message : error) || fallback;

/**
 * The businesses the space serves, by address, a page at a time — and a new one, with its first owner invited by
 * address. A business may also sign itself up from the space's own pages, where the contract lets it.
 */
const TenantList = ({ contract }: TenantListProps) => {
  const { mutate: mutateNetwork } = useBuilderNetwork();
  const [after, setAfter] = useState<string | undefined>();
  const { data, isLoading, mutate } = useGraphQL('SpaceTenants', result => result?.SpaceTenants, {
    limit: PAGE,
    ...(after ? { after } : {})
  });
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [problem, setProblem] = useState('');

  const handleCreate = useCallback(async () => {
    const response = await mutateNetwork('SpaceCreateTenant', {
      slug: slug.trim(),
      name: name.trim(),
      ownerEmail: ownerEmail.trim() || null
    });
    if (!response.success) {
      setProblem(messageOf(response.error, 'The business was not created.'));

      return;
    }

    setProblem('');
    setSlug('');
    setName('');
    setOwnerEmail('');
    await mutate();
  }, [mutate, mutateNetwork, name, ownerEmail, slug]);

  const handleNext = useCallback(() => setAfter(data?.next ?? undefined), [data?.next]);
  const handleFirst = useCallback(() => setAfter(undefined), []);

  return (
    <ViewSection title="Businesses">
      <div className="flex flex-wrap items-end gap-2">
        <Input size="sm" name="tenantName" value={name} onChange={setName} label="Name" placeholder="Acme" />
        <Input size="sm" name="tenantSlug" value={slug} onChange={setSlug} label="Address" placeholder="acme" />
        <Input
          size="sm"
          className="grow"
          name="tenantOwner"
          type="email"
          value={ownerEmail}
          onChange={setOwnerEmail}
          label="Its owner (optional, invited)"
          placeholder="owner@acme.com"
        />
        <Button size="sm" onClick={handleCreate} disabled={slug.trim() === '' || name.trim() === ''}>
          Add business
        </Button>
      </div>
      {problem && <Notice tone="danger">{problem}</Notice>}
      {isLoading && <div className="text-ui-fg-subtle text-sm">Loading…</div>}
      {!isLoading && data?.tenants.length === 0 && !after && (
        <span className="text-ui-fg-subtle text-xs">No business yet: add the first one above.</span>
      )}
      {data?.tenants.map(tenant => (
        <TenantRow key={tenant.id} tenant={tenant} contract={contract} onChanged={mutate} />
      ))}
      {(after || data?.next) && (
        <div className="flex gap-2">
          {after && (
            <Button size="xs" intent="secondary" onClick={handleFirst}>
              First page
            </Button>
          )}
          {data?.next && (
            <Button size="xs" intent="secondary" onClick={handleNext}>
              Next page
            </Button>
          )}
        </div>
      )}
    </ViewSection>
  );
};

export default TenantList;

import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, useState } from 'react';

import { slugOf } from '@plitzi/sdk-shared/helpers';
import Notice from '@pmodules/App/components/Notice';
import { messageOf } from '@pmodules/Network/helpers/messageOf';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import { firstRoleOf } from './helpers';

import type { Environment } from '@plitzi/sdk-shared';
import type { TenantsContract } from '@plitzi/sdk-shared/tenants';

export type NewTenantProps = {
  contract: TenantsContract;
  /** Where it is added: each environment keeps its own. */
  environment: Environment;
  onAdded: () => void;
};

/**
 * A tenant added by hand: its name, the address the name makes until another is written, and — where the space declares
 * roles for its tenants' people — who is invited as its first owner, and as which of them.
 */
const NewTenant = ({ contract, environment, onAdded }: NewTenantProps) => {
  const { mutate } = useBuilderNetwork();
  const roles = Object.keys(contract.roles ?? {});
  const [name, setName] = useState('');
  const [written, setWritten] = useState<string | undefined>();
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerRole, setOwnerRole] = useState(() => firstRoleOf(contract.roles));
  const [problem, setProblem] = useState('');
  const slug = written ?? slugOf(name);
  const email = ownerEmail.trim();

  const handleCreate = useCallback(async () => {
    const response = await mutate('SpaceCreateTenant', {
      environment,
      slug: slug.trim(),
      name: name.trim(),
      ownerEmail: email || null,
      ownerRole: email ? ownerRole : null
    });
    if (!response.success) {
      setProblem(messageOf(response.error, 'The tenant could not be created.'));

      return;
    }

    onAdded();
  }, [email, environment, mutate, name, onAdded, ownerRole, slug]);

  return (
    <div className="bg-ui-raised flex flex-col gap-3 px-5 py-4">
      <div className="flex flex-wrap items-end gap-2">
        <Input size="sm" name="tenantName" value={name} onChange={setName} label="Name" placeholder="Acme" />
        <Input size="sm" name="tenantSlug" value={slug} onChange={setWritten} label="Address" placeholder="acme" />
        {roles.length > 0 && (
          <Input
            size="sm"
            className="grow"
            name="tenantOwner"
            type="email"
            value={ownerEmail}
            onChange={setOwnerEmail}
            label="Its owner’s email (optional)"
            placeholder="owner@acme.com"
          />
        )}
        {roles.length > 1 && (
          <Select size="sm" name="tenantOwnerRole" value={ownerRole} onChange={setOwnerRole} label="Their role">
            {roles.map(role => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </Select>
        )}
        <Button size="sm" onClick={handleCreate} disabled={slug.trim() === '' || name.trim() === ''}>
          Add tenant
        </Button>
      </div>
      {problem && <Notice tone="danger">{problem}</Notice>}
    </div>
  );
};

export default NewTenant;

import Badge from '@plitzi/plitzi-ui/Badge';
import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, useState } from 'react';

import Notice from '@pmodules/App/components/Notice';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import BrandForm from '../BrandForm';
import TenantDomains from '../TenantDomains';

import type { SpaceTenant } from '@plitzi/sdk-shared';
import type { TenantsContract } from '@plitzi/sdk-shared/tenants';

export type TenantRowProps = {
  tenant: SpaceTenant;
  contract: TenantsContract;
  /** Called after any change, to read the tenants again. */
  onChanged: () => Promise<unknown>;
};

type Panel = 'brand' | 'domains' | 'people';

const messageOf = (error: string | Error | undefined, fallback: string): string =>
  (error instanceof Error ? error.message : error) || fallback;

/**
 * One business the space serves: where it is reached — each address opens its pages, as its visitors see them — and
 * what its managers change here: its brand, its domains, its people, whether it is served at all.
 */
const TenantRow = ({ tenant, contract, onChanged }: TenantRowProps) => {
  const { mutate } = useBuilderNetwork();
  const { showDialog } = useModal();
  const [open, setOpen] = useState<Panel | undefined>();
  const [email, setEmail] = useState('');
  const roles = Object.keys(contract.roles ?? {});
  const [role, setRole] = useState(roles[0] ?? '');
  const [said, setSaid] = useState<{ tone: 'success' | 'danger'; text: string } | undefined>();
  const suspended = tenant.status === 'suspended';

  const toggle = useCallback((panel: Panel) => () => setOpen(current => (current === panel ? undefined : panel)), []);

  const handleBrand = useCallback(
    async (change: Record<string, string | null>) => {
      const response = await mutate('SpaceUpdateTenant', { id: tenant.id, brand: change });
      if (!response.success) {
        return messageOf(response.error, 'The brand was not saved.');
      }

      await onChanged();

      return undefined;
    },
    [mutate, onChanged, tenant.id]
  );

  const handleStatus = useCallback(async () => {
    const response = await mutate('SpaceUpdateTenant', { id: tenant.id, status: suspended ? 'active' : 'suspended' });
    setSaid(
      response.success
        ? {
            tone: 'success',
            text: suspended
              ? `${tenant.name} is served again.`
              : `${tenant.name} is suspended: its addresses answer the 404 until you activate it. Nothing of it is lost.`
          }
        : { tone: 'danger', text: messageOf(response.error, 'Its status was not changed.') }
    );
    await onChanged();
  }, [mutate, onChanged, suspended, tenant.id, tenant.name]);

  const handleInvite = useCallback(async () => {
    const response = await mutate('SpaceInviteTenantMember', { id: tenant.id, email: email.trim(), role });
    setSaid(
      response.success
        ? {
            tone: 'success',
            text: `Invited as ${role}: it is theirs once they sign in on ${tenant.name}'s pages with that address, proven.`
          }
        : { tone: 'danger', text: messageOf(response.error, 'Nobody was invited.') }
    );
    if (response.success) {
      setEmail('');
    }
  }, [email, mutate, role, tenant.id, tenant.name]);

  const handleRemove = useCallback(async () => {
    const confirmed = await showDialog(
      <Modal.Header>
        <h4>Remove {tenant.name}</h4>
      </Modal.Header>,
      <Modal.Body>
        <div className="flex flex-col gap-2 px-3 py-2">
          <span>
            Its addresses answer the 404 from the next request, and its people&apos;s roles, its invitations and its
            domains are deleted. This cannot be undone.
          </span>
          <span className="text-ui-fg-subtle text-sm">
            What your actions kept for it — its storage and its lists — is not deleted. To stop serving it for now,
            suspend it instead.
          </span>
        </div>
      </Modal.Body>
    );
    if (!confirmed) {
      return;
    }

    const response = await mutate('SpaceDeleteTenant', { id: tenant.id });
    if (!response.success) {
      setSaid({ tone: 'danger', text: messageOf(response.error, 'It was not removed.') });

      return;
    }

    await onChanged();
  }, [mutate, onChanged, showDialog, tenant.id, tenant.name]);

  return (
    <div className="border-ui-line flex flex-col gap-2 rounded-sm border px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-medium">
            {tenant.name} <span className="text-ui-fg-subtle text-xs">· {tenant.slug}</span>
          </span>
          {tenant.addresses.map(address => (
            <a
              key={address}
              href={address}
              target="_blank"
              rel="noreferrer"
              className="text-ui-fg-subtle truncate text-xs hover:underline"
            >
              {address}
            </a>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {suspended && (
            <Badge intent="warning" size="xs" solid={false}>
              Suspended
            </Badge>
          )}
          <Button size="xs" intent="secondary" onClick={toggle('brand')}>
            Brand
          </Button>
          <Button size="xs" intent="secondary" onClick={toggle('domains')}>
            {/* One string: the button draws a single text child. */}
            {tenant.domains.length > 0 ? `Domains (${String(tenant.domains.length)})` : 'Domains'}
          </Button>
          <Button size="xs" intent="secondary" onClick={toggle('people')}>
            Invite
          </Button>
          <Button size="xs" intent="secondary" onClick={handleStatus}>
            {suspended ? 'Activate' : 'Suspend'}
          </Button>
          <Button size="xs" intent="danger" onClick={handleRemove}>
            Remove
          </Button>
        </div>
      </div>
      {open === 'brand' && <BrandForm contract={contract} values={tenant.brand} onSave={handleBrand} />}
      {open === 'domains' && <TenantDomains tenant={tenant} onChanged={onChanged} />}
      {open === 'people' && (
        <div className="flex flex-wrap items-end gap-2">
          <Input
            size="sm"
            className="grow"
            name={`invite-${tenant.id}`}
            type="email"
            value={email}
            onChange={setEmail}
            label="Email"
            placeholder="ada@example.com"
          />
          <Select size="sm" name={`invite-role-${tenant.id}`} value={role} onChange={setRole} label="Role">
            {roles.map(name => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </Select>
          <Button size="sm" onClick={handleInvite} disabled={roles.length === 0 || email.trim() === ''}>
            Invite
          </Button>
        </div>
      )}
      {said && <Notice tone={said.tone}>{said.text}</Notice>}
    </div>
  );
};

export default TenantRow;

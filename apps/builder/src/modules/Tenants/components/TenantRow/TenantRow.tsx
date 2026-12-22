import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import Select from '@plitzi/plitzi-ui/Select';
import clsx from 'clsx';
import { useCallback, useMemo, useState } from 'react';

import { confirmFooter } from '@plitzi/sdk-style/builder';
import HeaderMenu from '@pmodules/App/components/AppHeader/HeaderMenu';
import Notice from '@pmodules/App/components/Notice';
import StatusBadge, { TONE_TEXT_CLASS_NAME } from '@pmodules/App/components/StatusBadge';
import { messageOf } from '@pmodules/Network/helpers/messageOf';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import { billingOf, saidOf, standingOf } from './helpers';
import BrandForm from '../BrandForm';
import TenantDomains from '../TenantDomains';

import type { Environment, SpaceTenant } from '@plitzi/sdk-shared';
import type { TenantsContract, TenantStatus } from '@plitzi/sdk-shared/tenants';
import type { HeaderMenuItem } from '@pmodules/App/components/AppHeader/HeaderMenu';

export type TenantRowProps = {
  tenant: SpaceTenant;
  contract: TenantsContract;
  /** The environment it is a tenant of: every change is made there. */
  environment: Environment;
  /** Called after any change, to read the tenants again. */
  onChanged: () => Promise<unknown>;
};

type Panel = 'brand' | 'domains' | 'people';

const PANEL_TITLE: Record<Panel, string> = { brand: 'Its brand', domains: 'Its domains', people: 'Invite someone' };

/**
 * One tenant the space serves, as a row of the list: who it is and where it is reached, its plan, where it stands —
 * and, for one waiting, the two answers it waits for. The rest of what may be done with it is in its menu: its brand,
 * its domains, its people, whether it is served at all; what is opened from there unfolds under the row.
 */
const TenantRow = ({ tenant, contract, environment, onChanged }: TenantRowProps) => {
  const { mutate } = useBuilderNetwork();
  const { showDialog } = useModal();
  const [open, setOpen] = useState<Panel | undefined>();
  const [email, setEmail] = useState('');
  const roles = Object.keys(contract.roles ?? {});
  const [role, setRole] = useState(roles[0] ?? '');
  const [said, setSaid] = useState<{ tone: 'success' | 'danger'; text: string } | undefined>();
  const plans = Object.entries(contract.plans ?? {});
  const standing = standingOf(tenant);
  const billing = tenant.billing ? billingOf(tenant.billing) : undefined;
  const address = tenant.addresses.at(0);

  const toggle = useCallback((panel: Panel) => () => setOpen(current => (current === panel ? undefined : panel)), []);
  const handleClose = useCallback(() => setOpen(undefined), []);

  const handleBrand = useCallback(
    async (change: Record<string, string | null>) => {
      const response = await mutate('SpaceUpdateTenant', { environment, id: tenant.id, brand: change });
      if (!response.success) {
        return messageOf(response.error, 'The brand could not be saved.');
      }

      await onChanged();

      return undefined;
    },
    [environment, mutate, onChanged, tenant.id]
  );

  const handleStatus = useCallback(
    (status: TenantStatus) => async () => {
      const response = await mutate('SpaceUpdateTenant', { environment, id: tenant.id, status });
      setSaid(
        response.success
          ? { tone: 'success', text: saidOf(tenant.name, status) }
          : { tone: 'danger', text: messageOf(response.error, 'Its status could not be changed.') }
      );
      await onChanged();
    },
    [environment, mutate, onChanged, tenant.id, tenant.name]
  );

  const handlePlan = useCallback(
    async (plan: string) => {
      const response = await mutate('SpaceUpdateTenant', { environment, id: tenant.id, plan });
      const label = contract.plans?.[plan]?.label ?? plan;
      setSaid(
        response.success
          ? {
              tone: 'success',
              text: `${tenant.name} is on the ${label} plan, and has everything it includes.`
            }
          : { tone: 'danger', text: messageOf(response.error, 'Its plan could not be changed.') }
      );
      await onChanged();
    },
    [contract.plans, environment, mutate, onChanged, tenant.id, tenant.name]
  );

  const handleInvite = useCallback(async () => {
    const response = await mutate('SpaceInviteTenantMember', { environment, id: tenant.id, email: email.trim(), role });
    setSaid(
      response.success
        ? {
            tone: 'success',
            text: `Invited as ${role}. They get the role when they sign in to ${tenant.name}'s pages with that address.`
          }
        : { tone: 'danger', text: messageOf(response.error, 'The invitation could not be sent.') }
    );
    if (response.success) {
      setEmail('');
    }
  }, [email, environment, mutate, role, tenant.id, tenant.name]);

  const handleRemove = useCallback(async () => {
    const confirmed = await showDialog(
      <Modal.Header>
        <h4>Remove {tenant.name}</h4>
      </Modal.Header>,
      <Modal.Body>
        <div className="flex flex-col gap-2 px-3 py-2">
          <span>
            Its addresses will show the 404 page, and its people&apos;s roles, invitations and domains will be deleted.
            This cannot be undone.
          </span>
          <span className="text-ui-fg-subtle text-sm">
            The data your actions stored for it is not deleted. To stop it only for now, suspend it instead.
          </span>
        </div>
      </Modal.Body>,
      confirmFooter('Remove', true),
      { size: 'sm' }
    );
    if (!confirmed) {
      return;
    }

    const response = await mutate('SpaceDeleteTenant', { environment, id: tenant.id });
    if (!response.success) {
      setSaid({ tone: 'danger', text: messageOf(response.error, 'It could not be removed.') });

      return;
    }

    await onChanged();
  }, [environment, mutate, onChanged, showDialog, tenant.id, tenant.name]);

  const menu = useMemo(() => {
    const items: HeaderMenuItem[] = [];
    if (address) {
      items.push({
        id: 'open',
        label: 'Open its site',
        detail: address,
        icon: 'fa-solid fa-arrow-up-right-from-square',
        onSelect: () => void window.open(address, '_blank', 'noopener,noreferrer')
      });
    }

    items.push(
      { id: 'brand', label: 'Its brand', icon: 'fa-solid fa-palette', onSelect: toggle('brand') },
      {
        id: 'domains',
        label: tenant.domains.length > 0 ? `Its domains (${String(tenant.domains.length)})` : 'Its domains',
        icon: 'fa-solid fa-globe',
        onSelect: toggle('domains')
      },
      { id: 'people', label: 'Invite someone', icon: 'fa-solid fa-user-plus', onSelect: toggle('people') }
    );
    const standingItems: HeaderMenuItem[] = [];
    if (tenant.status === 'active') {
      standingItems.push({
        id: 'suspend',
        label: 'Suspend',
        icon: 'fa-solid fa-pause',
        onSelect: () => void handleStatus('suspended')()
      });
    }

    if (tenant.status === 'suspended' || tenant.status === 'rejected') {
      standingItems.push({
        id: 'serve',
        label: 'Serve again',
        icon: 'fa-solid fa-play',
        onSelect: () => void handleStatus('active')()
      });
    }

    standingItems.push({
      id: 'remove',
      label: 'Remove…',
      icon: 'fa-regular fa-trash-can',
      onSelect: () => void handleRemove()
    });

    return [{ items }, { items: standingItems }];
  }, [address, tenant.domains.length, tenant.status, toggle, handleStatus, handleRemove]);

  return (
    <div className="@container flex flex-col">
      <div
        className={clsx(
          'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-3',
          '@2xl:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_minmax(0,1fr)_11rem]',
          tenant.status === 'pending' && 'bg-amber-50/60 dark:bg-amber-400/5'
        )}
      >
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="bg-primary-100 text-primary-700 dark:bg-primary-400/20 dark:text-primary-200 flex size-8 shrink-0 items-center justify-center rounded-lg text-sm font-semibold"
          >
            {tenant.name.slice(0, 1).toUpperCase()}
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-ui-fg truncate text-sm font-medium">{tenant.name}</span>
            <span className="text-ui-fg-subtle truncate text-xs">{address ?? tenant.slug}</span>
          </span>
        </div>
        <div className="order-last col-span-2 flex min-w-0 flex-wrap items-center gap-2 @2xl:order-none @2xl:col-span-1">
          {plans.length > 0 && (
            <Select
              size="xs"
              name={`plan-${tenant.id}`}
              value={tenant.plan ?? plans.find(([, plan]) => plan.default)?.[0] ?? ''}
              onChange={handlePlan}
              aria-label={`${tenant.name}'s plan`}
            >
              {plans.map(([key, plan]) => (
                <option key={key} value={key}>
                  {plan.label}
                </option>
              ))}
            </Select>
          )}
          {billing && (
            // A plan set by hand on a tenant that pays lasts until its provider next says where it stands.
            <span
              className={clsx('truncate text-xs', TONE_TEXT_CLASS_NAME[billing.tone])}
              title="It pays through the provider. A plan you set here lasts until the provider’s next update."
            >
              {billing.label}
            </span>
          )}
          {plans.length === 0 && !billing && <span className="text-ui-fg-subtle text-xs">No plans offered</span>}
        </div>
        <div className="hidden @2xl:block">
          <StatusBadge tone={standing.tone}>{standing.label}</StatusBadge>
        </div>
        <div className="flex items-center justify-end gap-2">
          <span className="@2xl:hidden">
            <StatusBadge tone={standing.tone}>{standing.label}</StatusBadge>
          </span>
          {tenant.status === 'pending' && (
            <>
              <Button size="xs" intent="secondary" onClick={handleStatus('rejected')}>
                Decline
              </Button>
              <Button size="xs" onClick={handleStatus('active')}>
                Accept
              </Button>
            </>
          )}
          <HeaderMenu
            id={`tenant-menu-${tenant.id}`}
            label={`More for ${tenant.name}`}
            align="end"
            trigger={<i className="fa-solid fa-ellipsis text-xs" />}
            triggerClassName="text-ui-fg-muted hover:bg-ui-hover hover:text-ui-fg flex size-7 items-center justify-center rounded-md"
            sections={menu}
          />
        </div>
      </div>
      {open && (
        <div className="border-ui-line bg-ui-raised flex flex-col gap-3 border-t px-5 py-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-ui-fg text-xs font-semibold">
              {PANEL_TITLE[open]} · {tenant.name}
            </span>
            <Button size="xs" intent="secondary" border="none" onClick={handleClose}>
              Close
            </Button>
          </div>
          {open === 'brand' && (
            <BrandForm contract={contract} values={tenant.brand} features={tenant.features} onSave={handleBrand} />
          )}
          {open === 'domains' && <TenantDomains tenant={tenant} environment={environment} onChanged={onChanged} />}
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
        </div>
      )}
      {said && (
        <div className="px-5 pb-3">
          <Notice tone={said.tone}>{said.text}</Notice>
        </div>
      )}
    </div>
  );
};

export default TenantRow;

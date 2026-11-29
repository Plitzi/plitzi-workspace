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

import type { Environment, SpaceTenant } from '@plitzi/sdk-shared';
import type { TenantBillingView, TenantsContract, TenantStatus } from '@plitzi/sdk-shared/tenants';

export type TenantRowProps = {
  tenant: SpaceTenant;
  contract: TenantsContract;
  /** The environment it is a business of: every change is made there. */
  environment: Environment;
  /** Called after any change, to read the tenants again. */
  onChanged: () => Promise<unknown>;
};

type Panel = 'brand' | 'domains' | 'people';

const messageOf = (error: string | Error | undefined, fallback: string): string =>
  (error instanceof Error ? error.message : error) || fallback;

/** Where a business stands, as its badge says it; an active one has none. */
const STANDING: Partial<Record<TenantStatus, { label: string; intent: 'info' | 'warning' | 'error' }>> = {
  pending: { label: 'Waiting for you', intent: 'info' },
  suspended: { label: 'Suspended', intent: 'warning' },
  rejected: { label: 'Turned down', intent: 'error' }
};

const PROVIDER_LABEL = { stripe: 'Stripe', paypal: 'PayPal', paddle: 'Paddle' } as const;

const dayOf = (seconds: number): string =>
  new Date(seconds * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/** Where its subscription stands, in a few words: what it pays through, and until or from when. */
const billingOf = (billing: TenantBillingView): { label: string; intent: 'success' | 'warning' | 'info' } => {
  const through = PROVIDER_LABEL[billing.provider];
  switch (billing.status) {
    case 'canceling':
      return {
        label: `Canceled · paid until ${billing.endsAt ? dayOf(billing.endsAt) : 'its period ends'}`,
        intent: 'info'
      };
    case 'past_due':
      return { label: `${through}: last payment failed`, intent: 'warning' };
    case 'canceled':
      return { label: 'Subscription ended', intent: 'info' };
    default:
      return {
        label: `Pays through ${through}${billing.renewsAt ? ` · renews ${dayOf(billing.renewsAt)}` : ''}`,
        intent: 'success'
      };
  }
};

/** What changing its status says, in words of what its visitors now see. */
const saidOf = (name: string, status: TenantStatus): string =>
  status === 'active'
    ? `${name} is served: its addresses open its pages from the next request.`
    : status === 'rejected'
      ? `${name} was turned down: its addresses answer the 404. Nothing of it is lost; serve it again whenever you like.`
      : `${name} is suspended: its addresses answer the 404 until you serve it again. Nothing of it is lost.`;

/**
 * One business the space serves: where it is reached — each address opens its pages, as its visitors see them — and
 * what its managers change here: its brand, its domains, its people, whether it is served at all.
 */
const TenantRow = ({ tenant, contract, environment, onChanged }: TenantRowProps) => {
  const { mutate } = useBuilderNetwork();
  const { showDialog } = useModal();
  const [open, setOpen] = useState<Panel | undefined>();
  const [email, setEmail] = useState('');
  const roles = Object.keys(contract.roles ?? {});
  const [role, setRole] = useState(roles[0] ?? '');
  const [said, setSaid] = useState<{ tone: 'success' | 'danger'; text: string } | undefined>();

  const toggle = useCallback((panel: Panel) => () => setOpen(current => (current === panel ? undefined : panel)), []);

  const handleBrand = useCallback(
    async (change: Record<string, string | null>) => {
      const response = await mutate('SpaceUpdateTenant', { environment, id: tenant.id, brand: change });
      if (!response.success) {
        return messageOf(response.error, 'The brand was not saved.');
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
          : { tone: 'danger', text: messageOf(response.error, 'Its status was not changed.') }
      );
      await onChanged();
    },
    [environment, mutate, onChanged, tenant.id, tenant.name]
  );

  const plans = Object.entries(contract.plans ?? {});

  const handlePlan = useCallback(
    async (plan: string) => {
      const response = await mutate('SpaceUpdateTenant', { environment, id: tenant.id, plan });
      const label = contract.plans?.[plan]?.label ?? plan;
      setSaid(
        response.success
          ? {
              tone: 'success',
              text: `${tenant.name} is on the ${label} plan: what it includes is theirs from the next request.`
            }
          : { tone: 'danger', text: messageOf(response.error, 'Its plan was not changed.') }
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
            text: `Invited as ${role}: it is theirs once they sign in on ${tenant.name}'s pages with that address, proven.`
          }
        : { tone: 'danger', text: messageOf(response.error, 'Nobody was invited.') }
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

    const response = await mutate('SpaceDeleteTenant', { environment, id: tenant.id });
    if (!response.success) {
      setSaid({ tone: 'danger', text: messageOf(response.error, 'It was not removed.') });

      return;
    }

    await onChanged();
  }, [environment, mutate, onChanged, showDialog, tenant.id, tenant.name]);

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
          {tenant.billing && (
            // A plan set by hand on a business that pays lasts until its provider next says where it stands.
            <span title="It pays at the provider: a plan you set here lasts until the provider next says otherwise.">
              <Badge intent={billingOf(tenant.billing).intent} size="xs" solid={false}>
                {billingOf(tenant.billing).label}
              </Badge>
            </span>
          )}
          {STANDING[tenant.status] && (
            <Badge intent={STANDING[tenant.status]?.intent} size="xs" solid={false}>
              {STANDING[tenant.status]?.label}
            </Badge>
          )}
          {tenant.status === 'pending' && (
            <>
              <Button size="xs" onClick={handleStatus('active')}>
                Take it
              </Button>
              <Button size="xs" intent="secondary" onClick={handleStatus('rejected')}>
                Turn down
              </Button>
            </>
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
          {tenant.status === 'active' && (
            <Button size="xs" intent="secondary" onClick={handleStatus('suspended')}>
              Suspend
            </Button>
          )}
          {(tenant.status === 'suspended' || tenant.status === 'rejected') && (
            <Button size="xs" intent="secondary" onClick={handleStatus('active')}>
              Serve again
            </Button>
          )}
          <Button size="xs" intent="danger" onClick={handleRemove}>
            Remove
          </Button>
        </div>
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
      {said && <Notice tone={said.tone}>{said.text}</Notice>}
    </div>
  );
};

export default TenantRow;

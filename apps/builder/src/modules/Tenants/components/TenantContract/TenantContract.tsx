import Button from '@plitzi/plitzi-ui/Button';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback } from 'react';

import { isPaymentCredentialKind } from '@plitzi/sdk-shared/credentials';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import EmptyState from '@pmodules/App/components/EmptyState';
import Notice from '@pmodules/App/components/Notice';
import ViewSection from '@pmodules/App/components/ViewSection';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';
import RolesEditor from '@pmodules/Visitors/components/RolesEditor';

import useSaveTenantsContract from '../../hooks/useSaveTenantsContract';
import TenantBilling from '../TenantBilling';
import TenantPlans from '../TenantPlans';

import type { VisitorRoles } from '@plitzi/sdk-shared/auth';
import type { TenantsContract } from '@plitzi/sdk-shared/tenants';

export type TenantContractProps = {
  /** `settings.tenants` as the builder's document holds it — none, and the space serves no tenants yet. */
  contract: TenantsContract | undefined;
};

/** What a space that starts serving tenants declares first: a name, a logo, a colour — and who owns each. */
const STARTER: TenantsContract = {
  brand: {
    name: { type: 'text', label: 'Name', default: 'Untitled', head: 'title' },
    logo: { type: 'image', label: 'Logo', head: 'icon' },
    primary: { type: 'color', label: 'Main colour', default: '#7c3aed', token: 'primary', scale: true }
  },
  roles: { owner: ['tenantManage', 'tenantBrand'] },
  signup: false
};

/** The permissions the platform makes something of in a tenant; the rest are the space's actions' and pages'. */
const TENANT_PERMISSIONS: Readonly<Record<string, string>> = {
  tenantManage: 'Brings people and domains into the tenant, and takes them out',
  tenantBrand: "Changes the tenant's brand"
};

type Signup = 'off' | 'open' | 'review';

const SIGNUPS: { value: Signup; label: string }[] = [
  { value: 'off', label: 'Only you add them' },
  { value: 'review', label: 'They sign up, and wait until your people take them' },
  { value: 'open', label: 'They sign up, and are served at once' }
];

const signupOf = (signup: TenantsContract['signup']): Signup => {
  if (signup === 'review') {
    return 'review';
  }

  return signup === true ? 'open' : 'off';
};

const SIGNUP_VALUE: Record<Signup, TenantsContract['signup']> = { off: false, open: true, review: 'review' };

const isSignup = (value: string): value is Signup => SIGNUPS.some(entry => entry.value === value);

/**
 * How the space serves tenants (`settings.tenants`): the roles their people hold and how a tenant comes in —
 * published and exported with the space like its visitor roles. What each tenant brands is edited beside the
 * space's other variables, in Variables → Tenant.
 */
const TenantContract = ({ contract }: TenantContractProps) => {
  const { save, problem } = useSaveTenantsContract();
  const [[visitorRoles]] = useBuilderStore(['schema.settings.visitorRoles']);
  // The payment accounts the space keeps: what its priced plans may be billed through.
  const { data: credentials = [] } = useGraphQL('SpaceCredentials', result =>
    result?.SpaceCredentials.edges.filter(credential => isPaymentCredentialKind(credential.provider))
  );

  const handleStart = useCallback(() => save(STARTER), [save]);

  const handleSignup = useCallback(
    (value: string) => {
      if (contract && isSignup(value)) {
        save({ ...contract, signup: SIGNUP_VALUE[value] });
      }
    },
    [contract, save]
  );

  const handleRoles = useCallback((roles: VisitorRoles) => contract && save({ ...contract, roles }), [contract, save]);

  if (!contract) {
    return (
      <EmptyState
        icon="fa-solid fa-store"
        title="One app, many tenants"
        description="Serve many tenants from this space — each with its name, logo and colours, its own people and its own address — while every one runs the same pages you build here."
        action={
          <Button size="sm" onClick={handleStart}>
            Serve tenants from this space
          </Button>
        }
      />
    );
  }

  const fields = Object.keys(contract.brand).length;

  return (
    <>
      <ViewSection title="How a tenant comes in">
        <Select
          size="sm"
          name="tenantSignup"
          value={signupOf(contract.signup)}
          onChange={handleSignup}
          label="New tenants"
        >
          {SIGNUPS.map(entry => (
            <option key={entry.value} value={entry.value}>
              {entry.label}
            </option>
          ))}
        </Select>
        <span className="text-ui-fg-subtle text-xs">
          A tenant signs up from your pages with <code>tenant.create</code>, and owns what it creates. One waiting is
          taken or turned down by whoever holds <code>tenantManage</code> across the space (
          <code>tenant.setStatus</code>
          ), or here, under Tenants.
        </span>
      </ViewSection>
      <ViewSection title="Their people's roles">
        <span className="text-ui-fg-subtle text-xs">
          What someone may do in the tenant they belong to — never in another. Give a role the permissions your pages
          and actions ask for.
        </span>
        <RolesEditor
          roles={contract.roles ?? {}}
          onSave={handleRoles}
          path="settings.tenants.roles"
          known={TENANT_PERMISSIONS}
          example={{ role: 'staff', permission: 'bookingManage' }}
          givenElsewhere={Object.values(visitorRoles ?? {}).flat()}
        />
      </ViewSection>
      <ViewSection title="Plans and secrets">
        <TenantBilling contract={contract} save={save} credentials={credentials} />
        <TenantPlans contract={contract} save={save} />
      </ViewSection>
      <Notice tone="info">
        What each tenant brands — {fields === 1 ? '1 field' : `${String(fields)} fields`}, read as{' '}
        <code>{'{{ tenant.brand.<field> }}'}</code> — is edited in Variables, under Tenant.
      </Notice>
      {problem && <Notice tone="danger">{problem}</Notice>}
    </>
  );
};

export default TenantContract;

import Select from '@plitzi/plitzi-ui/Select';
import { useCallback } from 'react';

import { CREDENTIAL_KINDS } from '@plitzi/sdk-shared/credentials';
import { BILLING_PROVIDERS } from '@plitzi/sdk-shared/tenants';
import Notice from '@pmodules/App/components/Notice';

import type { BillingProvider, TenantsContract } from '@plitzi/sdk-shared/tenants';

/** A credential of the space's, as its list names it. */
export type BillingCredential = { identifier: string; name: string; provider: string };

export type TenantBillingProps = {
  contract: TenantsContract;
  /** Saves the contract as a whole, answering whether the platform took it. */
  save: (contract: TenantsContract) => boolean;
  /** The space's credentials: those of the provider chosen are offered. */
  credentials: readonly BillingCredential[];
};

const isProvider = (value: string): value is BillingProvider =>
  (BILLING_PROVIDERS as readonly string[]).includes(value);

/**
 * Through what businesses pay for a priced plan (`settings.tenants.billing`): the space's payment provider and the
 * credential of its own account there. The subscriptions are the space's customers', in its account.
 */
const TenantBilling = ({ contract, save, credentials }: TenantBillingProps) => {
  const billing = contract.billing;
  const priced = Object.values(contract.plans ?? {}).some(plan => plan.price !== undefined);
  const offered = credentials.filter(credential => credential.provider === billing?.provider);

  const handleProvider = useCallback(
    (value: string) => {
      const { billing: _billing, ...rest } = contract;
      if (!isProvider(value)) {
        save(rest);

        return;
      }

      // The credential of the provider left behind is not one of this one's: the first of the new one is taken.
      const first = credentials.find(credential => credential.provider === value);
      save({ ...rest, billing: { provider: value, credential: first?.identifier ?? '' } });
    },
    [contract, credentials, save]
  );

  const handleCredential = useCallback(
    (credential: string) => {
      if (billing) {
        save({ ...contract, billing: { ...billing, credential } });
      }
    },
    [billing, contract, save]
  );

  return (
    <div className="flex flex-col gap-2">
      <Select
        size="sm"
        name="billing-provider"
        value={billing?.provider ?? ''}
        onChange={handleProvider}
        label="Businesses pay for a priced plan through"
      >
        <option value="">Nothing: the space’s people put a business on a plan</option>
        {BILLING_PROVIDERS.map(provider => (
          <option key={provider} value={provider}>
            {CREDENTIAL_KINDS[provider].label}
          </option>
        ))}
      </Select>
      {billing && (
        <Select
          size="sm"
          name="billing-credential"
          value={billing.credential}
          onChange={handleCredential}
          label={`Its ${CREDENTIAL_KINDS[billing.provider].label} account`}
        >
          <option value="">Choose a credential</option>
          {offered.map(credential => (
            <option key={credential.identifier} value={credential.identifier}>
              {credential.name}
            </option>
          ))}
        </Select>
      )}
      {billing && offered.length === 0 && (
        <Notice tone="caution">
          The space has no {CREDENTIAL_KINDS[billing.provider].label} credential: add one in Credentials, then choose it
          here.
        </Notice>
      )}
      {billing && !priced && (
        <span className="text-ui-fg-subtle text-xs">
          Give a plan a price below: a business on its page subscribes to it, and is on it once the provider says it
          paid.
        </span>
      )}
    </div>
  );
};

export default TenantBilling;

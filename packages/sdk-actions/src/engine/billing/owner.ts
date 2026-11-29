import { isRecord } from '@plitzi/sdk-shared/helpers';

import type { SubscriptionOwner } from './types';

/** The keys a subscription's owner is written under, where a provider keeps key–value data. */
export const OWNER_KEYS = {
  space: 'plitzi_space',
  environment: 'plitzi_environment',
  tenant: 'plitzi_tenant',
  plan: 'plitzi_plan'
} as const satisfies Record<keyof SubscriptionOwner, string>;

/** The owner as key–value data. */
export const ownerData = (owner: SubscriptionOwner): Record<string, string> => ({
  [OWNER_KEYS.space]: owner.space,
  [OWNER_KEYS.environment]: owner.environment,
  [OWNER_KEYS.tenant]: owner.tenant,
  [OWNER_KEYS.plan]: owner.plan
});

/** The owner read back off key–value data — none unless every part of it is there. */
export const ownerOfData = (data: unknown): SubscriptionOwner | undefined => {
  if (!isRecord(data)) {
    return undefined;
  }

  const read = (key: string): string | undefined =>
    typeof data[key] === 'string' && data[key] !== '' ? data[key] : undefined;
  const space = read(OWNER_KEYS.space);
  const environment = read(OWNER_KEYS.environment);
  const tenant = read(OWNER_KEYS.tenant);
  const plan = read(OWNER_KEYS.plan);

  return space && environment && tenant && plan ? { space, environment, tenant, plan } : undefined;
};

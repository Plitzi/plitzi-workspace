import type { Environment } from '@plitzi/sdk-shared';
import type { TenantStatus } from '@plitzi/sdk-shared/tenants';

export const PAGE = 50;

/** Each environment keeps its own tenants: the draft's are what you try here, production's are your customers. */
export const ENVIRONMENTS: { value: Environment; label: string }[] = [
  { value: 'main', label: 'The draft — what you try here' },
  { value: 'development', label: 'Development' },
  { value: 'staging', label: 'Staging' },
  { value: 'production', label: 'Production — your customers' }
];

export type StatusFilter = TenantStatus | 'all';

export const STATUSES: { value: StatusFilter; label: string; attention?: boolean }[] = [
  { value: 'all', label: 'Every one' },
  { value: 'pending', label: 'Waiting for you', attention: true },
  { value: 'active', label: 'Served' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'rejected', label: 'Turned down' }
];

export const isEnvironment = (value: string): value is Environment => ENVIRONMENTS.some(entry => entry.value === value);

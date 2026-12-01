/**
 * What a tenant pays and how it stands — its billing, its seats, its suspension — read and reckoned. An entry of its own,
 * apart from `@plitzi/sdk-shared/tenants`: a page server routes by tenant and never bills one, and imported through the
 * folder, it loaded this too (`apps/server/scripts/checkFootprint.mjs`).
 */
export {
  extraSeatsProblem,
  MANUAL_BILLING,
  pricedWithSeats,
  TENANT_BILLING_STATUSES,
  tenantBillingOf,
  tenantBillingStatusAt,
  tenantOverdueSince,
  tenantSeatsOf,
  tenantSuspensionOf
} from './billing';

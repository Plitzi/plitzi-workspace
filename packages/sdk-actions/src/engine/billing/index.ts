import { paddleGateway } from './paddle';
import { paypalGateway } from './paypal';
import { stripeGateway } from './stripe';

import type { BillingGateway } from './types';
import type { ActionCredential } from '../types';
import type { BillingProvider } from '@plitzi/sdk-shared/tenants';

export type { BillingGateway, PlanCheckout, SeenSubscription, SubscriptionOwner } from './types';
export { ownerData, ownerOfData } from './owner';

/** A field of the credential the provider needs, or why the credential is not one of that provider's. */
const fieldOf = (credential: ActionCredential, key: string, provider: string, name: string): string => {
  const value = credential[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(
      `The credential "${name}" holds no ${key}: \`settings.tenants.billing.credential\` names a ${provider} credential of the space's`
    );
  }

  return value.trim();
};

/** The space's payment provider, signed in with its credential (`settings.tenants.billing`). */
export const billingGatewayOf = (
  provider: BillingProvider,
  credential: ActionCredential,
  name: string,
  fetcher: typeof fetch
): BillingGateway => {
  switch (provider) {
    case 'stripe':
      return stripeGateway(fieldOf(credential, 'secretKey', 'Stripe', name), fetcher);
    case 'paypal':
      return paypalGateway(
        {
          clientId: fieldOf(credential, 'clientId', 'PayPal', name),
          secret: fieldOf(credential, 'secret', 'PayPal', name),
          sandbox: credential.environment === 'sandbox'
        },
        fetcher
      );
    case 'paddle':
      return paddleGateway(
        { apiKey: fieldOf(credential, 'apiKey', 'Paddle', name), sandbox: credential.environment === 'sandbox' },
        fetcher
      );
  }
};

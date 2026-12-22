import { dayOf, standingOf } from '../StorageSettings/helpers';

import type { SpaceSecurity, SpaceStorage, SpaceTarget } from '@plitzi/sdk-shared';
import type { StatusTone } from '@pmodules/App/components/StatusBadge';

export const plural = (count: number, one: string, many: string): string =>
  `${String(count)} ${count === 1 ? one : many}`;

/** A part's state line: its words, in its tone. */
export const state = (label: string, tone: StatusTone): { label: string; tone: StatusTone } => ({ label, tone });

/**
 * The Security card's state: dev tools left on for visitors first, then how many addresses enforce their Content-Security-Policy —
 * the Plitzi address keeps to Plitzi's, a domain of the owner's to its own or to Plitzi's default.
 */
export const securityState = (
  debugMode: boolean,
  security: SpaceSecurity | undefined,
  targets: readonly SpaceTarget[] | undefined
): { label: string; tone: StatusTone } => {
  if (debugMode) {
    return state('Dev tools on for visitors', 'caution');
  }

  if (!security || !targets) {
    return state('Loading…', 'neutral');
  }

  const policies = targets.flatMap(target => {
    if (target.ownAddress) {
      return [security.plitziCspMode];
    }

    return target.security ? [target.security.cspMode ?? security.serverCspMode] : [];
  });
  const enforced = policies.filter(policy => policy === 'enforce').length;

  return state(
    `CSP enforced on ${String(enforced)} of ${plural(policies.length, 'address', 'addresses')}`,
    enforced === policies.length && enforced > 0 ? 'success' : 'neutral'
  );
};

/** The Domains card's state: a domain still waiting for its DNS records first, else how many are connected. */
export const domainsState = (own: readonly SpaceTarget[]): { label: string; tone: StatusTone } => {
  const waiting = own.filter(target => !target.verified).length;
  if (waiting > 0) {
    return state(`${plural(waiting, 'domain is waiting', 'domains are waiting')} for its DNS records`, 'caution');
  }

  return own.length === 0
    ? state('Only your Plitzi address', 'neutral')
    : state(`${plural(own.length, 'domain', 'domains')} connected`, 'success');
};

/** The Storage card's state: out of reach or going, full or nearly, else that there is room. */
export const storageState = (storage: SpaceStorage): { label: string; tone: StatusTone } => {
  switch (standingOf(storage)) {
    case 'closed':
      return state('Out of reach until a plan is taken again', 'danger');
    case 'ending':
      return state(`The plan ended: out of reach on ${dayOf(storage.closesAt ?? 0)}`, 'caution');
    case 'none':
      return state('Not in this plan', 'neutral');
    case 'full':
      return state('Full: saves are refused', 'danger');
    case 'nearly':
      return state('Nearly full', 'caution');
    default:
      return state(
        storage.used === 0 ? 'Nothing kept yet' : 'There is room',
        storage.used === 0 ? 'neutral' : 'success'
      );
  }
};

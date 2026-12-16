import { sitePolicyOf } from '@pmodules/Domains/security';

import type { SpaceSecurity, SpaceTarget } from '@plitzi/sdk-shared';
import type { StatusTone } from '@pmodules/App/components/StatusBadge';

export const plural = (count: number, one: string, many: string): string =>
  `${String(count)} ${count === 1 ? one : many}`;

/** A part's state line: its words, in its tone. */
export const state = (label: string, tone: StatusTone): { label: string; tone: StatusTone } => ({ label, tone });

/**
 * The Security card's state: dev tools left on for visitors first, then how many addresses enforce their script policy —
 * the Plitzi address keeps to the space's, a domain of the owner's to its own or to that one.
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
    return state('Reading it…', 'neutral');
  }

  const sitePolicy = sitePolicyOf(security.scriptPolicy, security.serverScriptPolicy);
  const policies = targets.flatMap(target => {
    if (target.ownAddress) {
      return [sitePolicy];
    }

    return target.security ? [target.security.scriptPolicy ?? sitePolicy] : [];
  });
  const enforced = policies.filter(policy => policy === 'enforce').length;

  return state(
    `Script policy enforced on ${String(enforced)} of ${plural(policies.length, 'address', 'addresses')}`,
    enforced === policies.length && enforced > 0 ? 'success' : 'neutral'
  );
};

/** The Domains card's state: a domain still waiting for its DNS records first, else how many are connected. */
export const domainsState = (own: readonly SpaceTarget[]): { label: string; tone: StatusTone } => {
  const waiting = own.filter(target => !target.verified).length;
  if (waiting > 0) {
    return state(`${plural(waiting, 'domain waits', 'domains wait')} for its DNS records`, 'caution');
  }

  return own.length === 0
    ? state('Only your Plitzi address', 'neutral')
    : state(`${plural(own.length, 'domain', 'domains')} connected`, 'success');
};

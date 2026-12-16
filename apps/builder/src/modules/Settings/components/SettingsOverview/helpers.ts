import { SCRIPT_POLICY_WORDS, sitePolicyOf } from '../SecuritySettings/helpers';

import type { SpaceSecurity, SpaceTarget } from '@plitzi/sdk-shared';
import type { StatusTone } from '@pmodules/App/components/StatusBadge';

export const plural = (count: number, one: string, many: string): string =>
  `${String(count)} ${count === 1 ? one : many}`;

/** A part's state line: its words, in its tone. */
export const state = (label: string, tone: StatusTone): { label: string; tone: StatusTone } => ({ label, tone });

/** The Security card's state: dev tools left on for visitors first, then the script policy the site keeps to. */
export const securityState = (
  debugMode: boolean,
  security: SpaceSecurity | undefined
): { label: string; tone: StatusTone } => {
  if (debugMode) {
    return state('Dev tools on for visitors', 'caution');
  }

  if (!security) {
    return state('Reading it…', 'neutral');
  }

  const policy = sitePolicyOf(security.scriptPolicy, security.serverScriptPolicy);

  return state(
    `Script policy: ${SCRIPT_POLICY_WORDS[policy].label.toLowerCase()}`,
    policy === 'enforce' ? 'success' : 'neutral'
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

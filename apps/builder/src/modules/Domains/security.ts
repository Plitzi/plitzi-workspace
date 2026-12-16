import type { SpaceDomainHsts, SpaceDomainSecurity, SpaceScriptPolicy } from '@plitzi/sdk-shared';

/** An address's own script policy, or none: what it inherits — Plitzi's for the Plitzi address, the Plitzi address's for a
 *  domain of the owner's. */
export type ScriptPolicyChoice = SpaceScriptPolicy | 'inherit';

export const SCRIPT_POLICY_WORDS: Record<SpaceScriptPolicy, { label: string; description: string }> = {
  'report-only': {
    label: 'Report only',
    description: 'Nothing is refused: each browser reports what the policy would refuse, listed below.'
  },
  enforce: {
    label: 'Enforce',
    description:
      'Only the site’s own scripts run. An inline handler, or a script pasted in raw HTML or injected, is refused.'
  },
  off: { label: 'Off', description: 'No policy is sent: any script that reaches a page runs.' }
};

export const SCRIPT_POLICIES: readonly SpaceScriptPolicy[] = ['report-only', 'enforce', 'off'];

export const HSTS_WORDS: Record<SpaceDomainHsts, string> = {
  host: 'This domain',
  subdomains: 'This domain and its sub-domains',
  off: 'Off'
};

export const HSTS_VALUES: readonly SpaceDomainHsts[] = ['host', 'subdomains', 'off'];

export const isScriptPolicy = (value: string): value is SpaceScriptPolicy =>
  SCRIPT_POLICIES.some(policy => policy === value);

export const isHsts = (value: string): value is SpaceDomainHsts => HSTS_VALUES.some(hsts => hsts === value);

/** The policy the Plitzi address keeps to — and every domain of the owner's that says none of its own. */
export const sitePolicyOf = (space: SpaceScriptPolicy | null, server: SpaceScriptPolicy): SpaceScriptPolicy =>
  space ?? server;

/** The sites that may frame a domain, as its field holds them: one a line. */
export const framingSitesText = (sites: readonly string[]): string => sites.join('\n');

/** …and as the API takes them: what a person wrote, split on lines, commas or spaces — the server checks each. */
export const framingSitesOf = (text: string): string[] =>
  text
    .split(/[\s,]+/)
    .map(site => site.trim())
    .filter(Boolean);

const HSTS_SUMMARY: Record<SpaceDomainHsts, string> = {
  host: 'Kept on https',
  subdomains: 'Kept on https, with its sub-domains',
  off: 'Not kept on https'
};

/**
 * What one domain holds its pages to, in a line beside its policy's badge: whose script policy it keeps, its https and
 * who may frame it.
 */
export const domainSecurityWords = (security: SpaceDomainSecurity): string =>
  [
    security.scriptPolicy ? 'Its own script policy' : 'Script policy of your Plitzi address',
    HSTS_SUMMARY[security.hsts].toLowerCase(),
    security.frameAncestors.length === 0
      ? 'framed only by your domains'
      : `framed by ${String(security.frameAncestors.length)} other ${security.frameAncestors.length === 1 ? 'site' : 'sites'} too`
  ].join(' · ');

/** What was reported on one address: its own host's pages, never another domain's. */
export const reportsOn = <T extends { page: string }>(reports: readonly T[], domain: string): T[] =>
  reports.filter(report => {
    try {
      return new URL(report.page).hostname === domain;
    } catch {
      return false;
    }
  });

/** An address's script policy as a list says it at a glance, in a word and a tone. */
export const SCRIPT_POLICY_BADGE: Record<
  SpaceScriptPolicy,
  { label: string; tone: 'success' | 'neutral' | 'caution' }
> = {
  enforce: { label: 'Enforced', tone: 'success' },
  'report-only': { label: 'Reports only', tone: 'neutral' },
  off: { label: 'No script policy', tone: 'caution' }
};

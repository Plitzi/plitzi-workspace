import type { SpaceDomainHsts, SpaceScriptPolicy } from '@plitzi/sdk-shared';

/** The space's own choice, or none: Plitzi's, whatever the server holds pages to where nothing else is said. */
export type ScriptPolicyChoice = SpaceScriptPolicy | 'default';

/** A domain's own choice, or none: the site's. */
export type DomainScriptPolicyChoice = SpaceScriptPolicy | 'site';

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

/** The policy a page of the site is held to where no domain says its own. */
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

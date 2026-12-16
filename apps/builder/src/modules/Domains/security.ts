import { CONTENT_SECURITY_DIRECTIVES } from '@plitzi/sdk-shared/responseSecurity';

import type { SpaceDomainHsts, SpaceDomainSecurity, SpaceScriptPolicy } from '@plitzi/sdk-shared';
import type { ContentSecurity, ContentSecurityDirective, ResponseHeaders } from '@plitzi/sdk-shared/responseSecurity';

/** A domain's own script policy, or none: Plitzi's default — what Plitzi's own hosts are held to. */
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
    security.scriptPolicy ? 'Its own script policy' : 'Plitzi’s default script policy',
    HSTS_SUMMARY[security.hsts].toLowerCase(),
    security.frameAncestors.length === 0
      ? 'framed only by your domains'
      : `framed by ${String(security.frameAncestors.length)} other ${security.frameAncestors.length === 1 ? 'site' : 'sites'} too`,
    ...(Object.keys(security.contentSecurity).some(key => key !== 'upgradeInsecureRequests')
      ? ['a Content-Security-Policy of its own']
      : []),
    ...(Object.keys(security.headers).length > 0
      ? [
          `${String(Object.keys(security.headers).length)} ${Object.keys(security.headers).length === 1 ? 'header' : 'headers'} of its own`
        ]
      : [])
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

/** A kind's sources as its field holds them: one line, a space between each. */
export const sourcesText = (sources: readonly string[] | undefined): string => (sources ?? []).join(' ');

/** …and as the server takes them: what a person wrote, split on spaces or commas — the server checks each. */
export const sourcesOf = (text: string): string[] =>
  text
    .split(/[\s,]+/)
    .map(source => source.trim())
    .filter(Boolean);

/** The form's content sources, as the server takes them: a kind with none is left out. */
export const contentSecurityOfForm = (
  fields: Partial<Record<ContentSecurityDirective, string>>,
  upgradeInsecureRequests: boolean
): ContentSecurity => {
  const security: ContentSecurity = {};
  for (const directive of CONTENT_SECURITY_DIRECTIVES) {
    const sources = sourcesOf(fields[directive] ?? '');
    if (sources.length > 0) {
      security[directive] = sources;
    }
  }

  return upgradeInsecureRequests ? { ...security, upgradeInsecureRequests: true } : security;
};

/** One header of the form: a key of its own, so a row keeps its place and focus while its name is typed. */
export type HeaderRow = { id: number; name: string; value: string };

export const headerRowsOf = (headers: ResponseHeaders): HeaderRow[] =>
  Object.entries(headers).map(([name, value], index) => ({ id: index + 1, name, value }));

/** The form's headers, as the server takes them: a row with no name is left out. */
export const headersOfRows = (rows: readonly HeaderRow[]): ResponseHeaders =>
  Object.fromEntries(rows.filter(row => row.name.trim() !== '').map(row => [row.name.trim(), row.value]));

/** What each kind keeps to while its field is empty: what Plitzi sends, said in the field. */
export const DIRECTIVE_EMPTY_WORDS: Record<ContentSecurityDirective, string> = {
  'script-src': 'Plitzi’s: the site’s own and what they load',
  'default-src': 'No list',
  'connect-src': 'Any source',
  'img-src': 'Any source',
  'font-src': 'Any source',
  'style-src': 'Any source',
  'media-src': 'Any source',
  'frame-src': 'Any source',
  'worker-src': 'Any source',
  'manifest-src': 'Any source',
  'form-action': 'Any source',
  'object-src': 'None (Plitzi’s)',
  'base-uri': 'None (Plitzi’s)'
};

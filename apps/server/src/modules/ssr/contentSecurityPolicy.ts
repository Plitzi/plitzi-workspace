import { randomBytes } from 'node:crypto';

import {
  contentSecurityDirectives,
  frameAncestorsOf,
  mergeContentSecurity,
  pageScriptDirectives,
  pageStyleDirectives
} from '@plitzi/sdk-kernel/http';
import { TRUSTED_TYPES_POLICIES } from '@plitzi/sdk-shared/helpers';

import type { SSRPageSecurityConfig } from '../../types';
import type { SSRResponseHelpers, SSRSpaceDeployment } from '@plitzi/sdk-kernel/types';
import type { ContentSecurity } from '@plitzi/sdk-shared/responseSecurity';

/** Where a browser reports what the page's Content-Security-Policy would have refused (`cspReportStage`). */
export const CSP_REPORT_PATH = '/_plitzi/csp-report';

/**
 * The nonce of one render of a page: what its template writes on each of its own scripts (`nonce="…"`), and what its
 * Content-Security-Policy names. A nonce and not the scripts' hashes, because the page is made of modules: what a script imports
 * (`import()`, the SDK and every plugin) is trusted by `'strict-dynamic'` through the importing script's nonce, and a
 * hash passes nothing on to the modules it loads.
 *
 * Kept with the page while it is cached, and made anew each time it is rendered again: a cached page is sent many
 * times, compressed once, and its bytes cannot change per response. A script someone wrote into the page (a raw HTML
 * block) carries none — the nonce is not in the document until the page is rendered, and is never one they could know.
 */
export const newScriptNonce = (): string => randomBytes(16).toString('base64');

/** What a page's template is given of its Content-Security-Policy: the render's nonce, and the policy said on `<html>`. */
export const cspTemplateParams = (
  security: SSRPageSecurityConfig | undefined,
  deployment?: Pick<SSRSpaceDeployment, 'security'>
): { nonce?: string; cspMode?: 'report-only' | 'enforce' } => {
  const mode = cspModeOf(security, deployment);

  return mode ? { nonce: newScriptNonce(), cspMode: mode } : {};
};

/** The page's Content-Security-Policy on a host: the deployment's for its domain, else the server's — none for `off`. */
export const cspModeOf = (
  security: SSRPageSecurityConfig | undefined,
  deployment: Pick<SSRSpaceDeployment, 'security'> | undefined
): 'report-only' | 'enforce' | undefined => {
  const chosen = deployment?.security?.cspMode ?? security?.cspMode ?? 'report-only';

  return chosen === 'off' || chosen === false ? undefined : chosen;
};

/** Markup written into the page only through the SDK's named policies (`TRUSTED_TYPES_POLICIES`). */
const trustedTypesDirectives = (): string[] => [
  "require-trusted-types-for 'script'",
  `trusted-types ${TRUSTED_TYPES_POLICIES.join(' ')} 'allow-duplicates'`
];

const REPORT_TO = `report-uri ${CSP_REPORT_PATH}`;

/**
 * A page's policies, as the two headers carry them: what is enforced — the Content-Security-Policy (`cspMode`,
 * `contentSecurity`) when it is, beside who may frame the page (`frameAncestors`, the one header carrying both, since a
 * second would only narrow the first) and the upgrade of `http:` requests, which refuses nothing — and what is only
 * reported: the Content-Security-Policy while it is reported, and Trusted Types (`trustedTypes`) until it
 * is enforced too.
 */
export const pagePolicies = ({
  nonce,
  mode,
  trustedTypes,
  frameAncestors,
  contentSecurity = {},
  ownOrigins = []
}: {
  nonce: string;
  mode: 'report-only' | 'enforce' | undefined;
  trustedTypes: boolean;
  frameAncestors: string | undefined;
  contentSecurity?: ContentSecurity;
  /** Where the server's own scripts and stylesheets come from besides the page's address: plugins published elsewhere. */
  ownOrigins?: readonly string[];
}): { enforced?: string; reportOnly?: string } => {
  const content = mode && nonce ? contentSecurityDirectives(contentSecurity) : { listed: [], upgrade: false };
  const own =
    mode && nonce
      ? [
          ...pageScriptDirectives(nonce, contentSecurity, ownOrigins),
          ...pageStyleDirectives(contentSecurity, ownOrigins)
        ]
      : [];
  const enforced = [
    ...(frameAncestors ? [frameAncestors] : []),
    ...(content.upgrade ? ['upgrade-insecure-requests'] : []),
    ...(mode === 'enforce' ? [...own, ...content.listed, REPORT_TO] : [])
  ];
  const reported = [
    ...(mode === 'report-only' ? [...own, ...content.listed] : []),
    ...(mode && trustedTypes ? trustedTypesDirectives() : [])
  ];

  return {
    ...(enforced.length > 0 ? { enforced: enforced.join('; ') } : {}),
    ...(reported.length > 0 ? { reportOnly: [...reported, REPORT_TO].join('; ') } : {})
  };
};

/**
 * The page's policies on its response (`pagePolicies`), for the host it was asked on; none without a nonce.
 * `ownOrigins` are where the server's own scripts and stylesheets come from besides the page's address
 * (`PluginManager.remoteOrigins`): a list of either keeps them, or the page's own plugins would be refused.
 */
export const sendContentSecurityPolicy = (
  res: Pick<SSRResponseHelpers, 'setHeader'>,
  security: SSRPageSecurityConfig | undefined,
  nonce: string,
  deployment: SSRSpaceDeployment | undefined,
  ownOrigins: readonly string[] = []
): void => {
  const { enforced, reportOnly } = pagePolicies({
    nonce,
    mode: cspModeOf(security, deployment),
    trustedTypes: security?.trustedTypes !== false,
    frameAncestors: frameAncestorsOf(security, deployment),
    contentSecurity: mergeContentSecurity(security?.contentSecurity, deployment?.security?.contentSecurity),
    ownOrigins
  });
  if (enforced) {
    res.setHeader('Content-Security-Policy', enforced);
  }

  if (reportOnly) {
    res.setHeader('Content-Security-Policy-Report-Only', reportOnly);
  }
};

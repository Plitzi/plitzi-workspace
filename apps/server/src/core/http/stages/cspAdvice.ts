import { SERVER_OPTIONS_FILE } from '@plitzi/sdk-shared/project/paths';
import { CONTENT_SECURITY_DIRECTIVES } from '@plitzi/sdk-shared/responseSecurity';

import type { Advice } from '@plitzi/sdk-kernel/log';
import type { SSRCspReport } from '@plitzi/sdk-kernel/types';
import type { ContentSecurityDirective } from '@plitzi/sdk-shared/responseSecurity';

/** Where the options are written, in a project and in a server of one's own. */
const WHERE = `the server's options (${SERVER_OPTIONS_FILE} in a project)`;

const allow = (directive: ContentSecurityDirective, source: string): string =>
  `security: { contentSecurity: { '${directive}': [${JSON.stringify(source)}] } } in ${WHERE}`;

/** The kind of content a report's directive is of: `script-src-elem` and `script-src-attr` are both `script-src`. */
const kindOf = (directive: string): ContentSecurityDirective | undefined =>
  CONTENT_SECURITY_DIRECTIVES.find(kind => kind === directive.replace(/-(?:elem|attr)$/, ''));

const originOf = (address: string): string | undefined => {
  try {
    const { origin, protocol } = new URL(address);

    return origin === 'null' ? protocol : origin;
  } catch {
    return undefined;
  }
};

/**
 * An address as a person finds it: within the page's own site its path alone, whole anywhere else — and never its
 * query, which may hold what a visitor typed or a link's token. A script's line stays (`/a.js?v=2:135` → `/a.js:135`).
 */
const shortOf = (address: string, page: string): string => {
  const site = originOf(page);
  const said = address.replace(/[?#].*?(?=:\d+$|$)/, '');

  return site !== undefined && said.startsWith(`${site}/`) ? said.slice(site.length) : said;
};

/** What a browser's extension does in a page is not the site's: nothing there can be changed. */
export const fromExtension = ({ source, blocked }: Pick<SSRCspReport, 'source' | 'blocked'>): boolean =>
  [source, blocked].some(each => /^(?:chrome|moz|safari|safari-web|ms-browser)-extension\b/.test(each));

/** What the policy refuses, and what to change for it to be allowed or not needed. */
const refusalOf = (blocked: string, directive: string): { subject: string; what: string; fix: string } => {
  const kind = kindOf(directive);
  if (blocked === 'wasm-eval') {
    return {
      subject: blocked,
      what: 'a script that runs WebAssembly',
      fix: `If the script is yours or a plugin's you trust, allow it: ${allow('script-src', "'wasm-unsafe-eval'")}`
    };
  }

  if (blocked === 'eval') {
    return {
      subject: blocked,
      what: 'a script that runs text as code (eval, new Function)',
      fix: `Use a build of the script that does not. Only if there is none and you trust it, allow it: ${allow('script-src', "'unsafe-eval'")}`
    };
  }

  if (blocked.startsWith('trusted-types') || directive.includes('trusted-types')) {
    return {
      subject: `${blocked}|${directive}`,
      what: 'a script that writes markup into the page as text (innerHTML)',
      fix: `Write it with textContent or React, or clean it with a policy of the SDK's (TRUSTED_TYPES_POLICIES). To stop hearing of it: security: { trustedTypes: false } in ${WHERE}`
    };
  }

  if (blocked === 'inline' || blocked === '') {
    return {
      subject: `inline|${directive}`,
      what: 'a script written in the page',
      fix: 'Move it out of the markup (a raw HTML block, an onclick="…"): into a plugin, a flow or a file the page loads. No option allows one'
    };
  }

  if (directive === 'frame-ancestors') {
    return {
      subject: directive,
      what: 'another site showing the page in a frame',
      fix: `If that site may, name it: security: { frameOptions: ['https://its-address'] } in ${WHERE}`
    };
  }

  const origin = originOf(blocked);

  return {
    subject: `${kind ?? directive}|${origin ?? blocked}`,
    what: origin === undefined || kind === undefined ? blocked : `what ${kind} loads from ${origin}`,
    fix:
      origin === undefined || kind === undefined
        ? `Change what loads it, or the policy: security.contentSecurity in ${WHERE}`
        : `If the site needs it, list it${kind === 'script-src' ? " (the page's scripts then become that list: name every site they come from)" : ''}: ${allow(kind, origin)}`
  };
};

/** A violation as what is worth changing: one per thing refused, however many pages and scripts meet it. */
export const cspAdvice = ({
  page,
  blocked,
  directive,
  source,
  disposition
}: Omit<SSRCspReport, 'spaceId' | 'environment'>): Advice => {
  const { subject, what, fix } = refusalOf(blocked, directive);
  const enforced = disposition === 'enforce';
  // Some browsers name the line and not the file: a number alone finds nothing.
  const script = /^\d*$/.test(source) ? undefined : shortOf(source, page);

  return {
    code: enforced ? 'csp-refused' : 'csp-would-refuse',
    subject,
    message: enforced
      ? `The pages' security policy stopped ${what}`
      : `The pages' security policy does not allow ${what}. It works today, because the policy only reports; enforced (security.cspMode), it would stop`,
    ...(script === undefined ? {} : { at: `${script}, on ${shortOf(page, page)}` }),
    fix
  };
};

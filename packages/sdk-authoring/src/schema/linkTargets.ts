import { hasTemplateSyntax } from '@plitzi/sdk-shared/helpers/twigWrapper';

import type { Element } from '@plitzi/sdk-shared';

/**
 * What a link inside the space is written to: a page by its id, or a path. `internal` is a path of the space the router
 * follows in place, as a page's is — a path no page answers lands on the 404 just the same; `/signup` written as a path
 * is authored that way. Its `href` is read as the link reads it: from the root. One with only a section (`#plans`, or
 * none) is the page it is on.
 */
export const linkTargetOf = ({ attributes, definition }: Element): string | undefined => {
  const { href, mode = 'page' } = attributes;
  if (definition.type !== 'link' || typeof href !== 'string') {
    return undefined;
  }

  if (mode === 'page') {
    return href;
  }

  return mode === 'internal' && href !== '' && !href.startsWith('#') && !/^[a-z][a-z\d+.-]*:/i.test(href)
    ? `/${href}`.replace(/\/+/g, '/')
    : undefined;
};

/** The path of this site a target names, without its query or its section; nothing for a page's id or a template. */
export const targetPathOf = (target: string): string | undefined =>
  target.startsWith('/') && !hasTemplateSyntax(target) ? target.split(/[?#]/, 1)[0] || '/' : undefined;

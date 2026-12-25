import { PROJECT_DATA_PREFIX } from '@plitzi/sdk-shared/project/paths';

import { textOf } from './context';

import type { LintContext } from './context';
import type { Element } from '@plitzi/sdk-shared';

/** The attributes of a built-in element that name a file it draws. */
const FILE_ATTRIBUTES: Readonly<Record<string, readonly string[]>> = {
  image: ['src', 'fallbackSrc'],
  video: ['src', 'poster']
};

/** What of an element names a file: its picture or video — unless a binding writes it — and a provider's JSON file. */
const filesOf = (ctx: LintContext, element: Element): [what: string, address: string][] => {
  const { type, bindings } = element.definition;
  const bound = new Set(Object.values(bindings ?? {}).flatMap(list => list.map(({ to }) => to)));
  const own = Object.hasOwn(FILE_ATTRIBUTES, type) ? FILE_ATTRIBUTES[type] : [];
  const drawn = own
    .filter(name => !bound.has(name))
    .map((name): [string, string] => [name, textOf(element.attributes[name])]);

  const query = textOf(element.attributes.query);
  const fed = ['connector', 'action'].some(key => textOf(element.attributes[key]) !== '');
  // `/data/…` is the project's own data where it has some, which its server reads and never serves: `data-file-missing`.
  const ownData = ctx.catalogs.serverData !== undefined && query.startsWith(PROJECT_DATA_PREFIX);
  const asksFile = type === 'apiContainer' && !fed && !ownData && /\.json(?:[?#]|$)/.test(query);

  return asksFile ? [...drawn, ['query', query]] : drawn;
};

/**
 * A file the space names and the site does not have — moved, misspelt, never added: a broken picture on the page, and
 * nothing at all where the page does not show it — the icon of a tab, the picture of a shared link.
 */
export const lintSiteFiles = (ctx: LintContext): void => {
  const { siteFile } = ctx.catalogs;
  if (!siteFile) {
    return;
  }

  const check = (where: string, address: string, elementId?: string): void => {
    if (siteFile(address) === false) {
      ctx.warn(
        'site-file-missing',
        `${where} names \`${address}\`, and the site has no such file: whoever asks for it is answered a 404. Add it as \`public${address.split(/[?#]/)[0]}\` — its name to the letter, capitals too — or name one there is.`,
        elementId
      );
    }
  };

  if (!ctx.component) {
    const { favicon, shareImage } = ctx.schema.settings;
    check('`settings.favicon`', textOf(favicon));
    check('`settings.shareImage`', textOf(shareImage));
    for (const pageId of ctx.pageIds) {
      check(`${ctx.describe(pageId)}, in its \`seoImage\`,`, textOf(ctx.element(pageId)?.attributes.seoImage), pageId);
    }
  }

  for (const element of Object.values(ctx.flat)) {
    for (const [what, address] of filesOf(ctx, element)) {
      check(`${ctx.describe(element.id)}, in its \`${what}\`,`, address, element.id);
    }
  }
};

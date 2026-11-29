import type { LintContext } from './context';

/** The warnings of a space's identity: what a fragment authored inside a scaffolding space (a snippet) never says. */
export const SPACE_IDENTITY_WARNINGS: readonly string[] = ['site-name-missing', 'site-language-missing'];

const said = (value: unknown): boolean => typeof value === 'string' && value.trim() !== '';

/**
 * What a visitor meets of the space before any page — the name a tab and a shared link call it, and the language its
 * pages are read in — said when it is missing: without them a tab shows the page's title alone, and the page carries no
 * `lang`, so a screen reader guesses. Its icon is Plitzi's until it names one, and the picture a link shows is offered
 * as a suggestion (`suggestShareImage`): neither is wrong left out. Read off the settings, so the builder, the MCP and
 * the CLI say it as authoring does; a written one that a head cannot read is refused (`space-identity-invalid`) first.
 */
export const lintSpaceIdentity = (ctx: LintContext): void => {
  if (ctx.component || ctx.pageIds.size === 0) {
    return;
  }

  const { settings } = ctx.schema;

  if (!said(settings.siteName)) {
    ctx.warn(
      'site-name-missing',
      "`settings.siteName` is not set: a browser tab and a shared link call the site by a page's title alone. Name it: `siteName: 'My site'`."
    );
  }

  if (!said(settings.language)) {
    ctx.warn(
      'site-language-missing',
      "`settings.language` is not set: its pages carry no `lang`, so a screen reader, a translator and a search engine guess the language. Say it: `language: 'en'`."
    );
  }
};

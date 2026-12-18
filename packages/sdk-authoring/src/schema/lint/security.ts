import { rulesOf } from './style';

import type { LintContext } from './context';

/** An address the page would fetch over plain http: the whole value, nothing else written round it. */
const INSECURE = /^http:\/\/\S+$/i;

/** A `url(…)` of CSS that names an `http://` address, quoted or not. */
const CSS_INSECURE = /url\(\s*['"]?(http:\/\/[^'")\s]+)/gi;

/**
 * Attributes that are not fetched by the page: where a link leads — a visitor may go on to an `http://` page — and words
 * shown to a reader, which may well spell an address out.
 */
const NOT_LOADED = new Set([
  'href',
  'content',
  'label',
  'title',
  'alt',
  'placeholder',
  'text',
  'description',
  'caption',
  'value'
]);

/** The `http://` addresses an attribute makes the page fetch: a `srcset` lists several, each before its size. */
const insecureIn = (name: string, value: string): string[] => {
  if (name === 'srcset') {
    return value
      .split(',')
      .map(candidate => candidate.trim().split(/\s+/)[0])
      .filter(url => INSECURE.test(url));
  }

  return INSECURE.test(value.trim()) ? [value.trim()] : [];
};

const said = (urls: readonly string[]): string => urls.map(url => `\`${url}\``).join(', ');

/**
 * A file an element loads over `http://` — an image's `src`, a frame's, a video's `poster`, any address a plugin's
 * attribute holds (a plugin fetches what it is given): on an https page that is mixed content, blocked or upgraded and
 * warned of. Warned, not refused: a page served over plain http — a self-hosted one without TLS — loads it as written.
 */
export const lintInsecureElements = (ctx: LintContext): void => {
  for (const element of Object.values(ctx.flat)) {
    for (const [name, value] of Object.entries(element.attributes)) {
      const urls = typeof value === 'string' && !NOT_LOADED.has(name) ? insecureIn(name, value) : [];
      if (urls.length === 0) {
        continue;
      }

      ctx.warn(
        'insecure-url',
        `${ctx.describe(element.id)} loads ${said(urls)} (\`${name}\`) over http://: on an https page the browser blocks it or upgrades it to https — and loses it where that host has none — and warns either way. Write its https:// address, or a path on the space's own host (\`/…\`).`,
        element.id,
        { attribute: name, urls }
      );
    }
  }
};

/**
 * The same of the stylesheet: a `url()` over `http://` in a selector's rules or in `customCss` — a background, a mask,
 * a cursor — and a font fetched over it, a remote stylesheet or one of its files.
 */
export const lintInsecureStyle = (ctx: LintContext): void => {
  const report = (where: string, urls: readonly string[]): void => {
    if (urls.length > 0) {
      ctx.warn(
        'insecure-url',
        `${where} loads ${said(urls)} over http://: on an https page the browser blocks it or upgrades it to https — and loses it where that host has none — and warns either way. Write its https:// address, or a path on the space's own host (\`/…\`).`,
        undefined,
        { urls: [...urls] }
      );
    }
  };

  const cssUrls = (text: string): string[] => [...new Set(Array.from(text.matchAll(CSS_INSECURE), match => match[1]))];
  const items = Object.values(ctx.style.platform).flatMap(byName => Object.values(byName));
  const seen = new Set<string>();
  for (const item of items) {
    // A selector is kept once per breakpoint: said once.
    const key = `${item.type}:${item.name}`;
    const urls = cssUrls(
      rulesOf(item)
        .flatMap(rule => Object.values(rule).map(String))
        .join('\n')
    );
    if (!seen.has(key) && urls.length > 0) {
      seen.add(key);
      report(`The ${item.type} "${item.name}"`, urls);
    }
  }

  report('The space’s `customCss`', cssUrls(ctx.schema.settings.customCss));

  for (const font of ctx.style.fonts ?? []) {
    if (font.source !== 'remote') {
      continue;
    }

    report(
      `The font "${font.family}"`,
      [font.stylesheet ?? '', ...(font.files ?? []).map(file => file.url)].filter(url => INSECURE.test(url))
    );
  }
};

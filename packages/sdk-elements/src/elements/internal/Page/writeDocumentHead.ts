import { PAGE_HEAD_MARK } from '@plitzi/sdk-shared/schema';

import type { PageHeadTags } from '@plitzi/sdk-shared/schema';

export type DocumentHead = PageHeadTags & {
  title?: string;
  /** Each JSON-LD object, escaped for its script (`jsonForScript`). */
  structuredData: string[];
};

const marked = (): Element[] => [...document.head.querySelectorAll(`[${PAGE_HEAD_MARK}]`)];

const tagOf = (name: string, attributes: Record<string, string | undefined>, body = ''): HTMLElement => {
  const tag = document.createElement(name);
  Object.entries(attributes).forEach(([key, value]) => {
    if (value !== undefined) {
      tag.setAttribute(key, value);
    }
  });
  tag.setAttribute(PAGE_HEAD_MARK, '');
  if (body !== '') {
    tag.innerHTML = body;
  }

  return tag;
};

/**
 * Makes the document's head say the page, over what is there — the tags the server wrote, or the last page's: one that
 * already says the same is kept as it is, so arriving on a page changes nothing, and the rest are replaced. Only the
 * tags marked as a page's are touched, and the mark is not Helmet's: every Helmet on the page takes away the tags of
 * the others', and the plugins' first write came before the page's.
 */
export const writeDocumentHead = ({ title, lang, meta, links, structuredData }: DocumentHead): void => {
  if (title && document.title !== title) {
    document.title = title;
  }

  if (lang && document.documentElement.lang !== lang) {
    document.documentElement.lang = lang;
  }

  const left = marked();
  const wanted = [
    ...meta.map(tag => tagOf('meta', { [tag.attribute]: tag.key, content: tag.content, media: tag.media })),
    ...links.map(link => tagOf('link', { rel: link.rel, href: link.href, type: link.type })),
    ...structuredData.map(json => tagOf('script', { type: 'application/ld+json' }, json))
  ];
  const missing = wanted.filter(tag => {
    const same = left.findIndex(each => each.isEqualNode(tag));
    if (same !== -1) {
      left.splice(same, 1);
    }

    return same === -1;
  });

  left.forEach(tag => tag.remove());
  document.head.append(...missing);
};

/** Leaves a document that was not written for the page — an application the space is embedded in — as it was before it. */
export const clearDocumentHead = (lang: string): void => {
  marked().forEach(tag => tag.remove());
  if (document.documentElement.lang !== lang) {
    document.documentElement.lang = lang;
  }
};

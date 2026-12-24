import { useEffect, useMemo } from 'react';

import { isRecord } from '@plitzi/sdk-shared/helpers';
import { pageAddress } from '@plitzi/sdk-shared/navigation';
import {
  awaitedServerElements,
  jsonForScript,
  pageHeadTags,
  pageServerContext,
  pageSeoText,
  pageStructuredData,
  spaceIdentity,
  untitledPageTitle
} from '@plitzi/sdk-shared/schema';
import { useCommonStore, useRenderSettings } from '@plitzi/sdk-shared/store';
import { readTenantBase, tenantIdentity, tenantOfSource, withoutTenantBase } from '@plitzi/sdk-shared/tenants';

import { clearDocumentHead, writeDocumentHead } from './writeDocumentHead';

import type { Schema } from '@plitzi/sdk-shared';
import type { OgType } from '@plitzi/sdk-shared/schema';

export type PageHeadProps = {
  pageId: string;
  /** The page's own; with none, the one its server gives a page without a title (`untitledPageTitle`). */
  title?: string;
  description?: string;
  robots?: string;
  structuredData?: Record<string, unknown>[];
  image?: string;
  imageAlt?: string;
  type?: OgType;
};

/** The page's whole address, without its query — what the server says as its `og:url`; none where there is no window. */
const pageUrl = (schema: Pick<Schema, 'flat' | 'pageFolders'>, pageId: string): string => {
  if (typeof window === 'undefined') {
    return '';
  }

  const { origin, pathname } = window.location;
  const base = readTenantBase() ?? '';
  const address = pageAddress(schema, pageId, withoutTenantBase(pathname));

  return `${origin}${base}${address === '/' && base !== '' ? '' : address}`;
};

/**
 * The page's head: its title, its JSON-LD and every tag `pageHeadTags` says of it — description, robots, Open Graph and
 * card with its picture, its address, the space's icon, colour and language — its words, or its templates read against
 * the answers of its server providers — `rsc.data`, what the server wrote the HTML's head from, and what a navigation
 * fetches before it lands — so the tab says the record a detail page shows, on arrival and after every move.
 */
const PageHead = ({ pageId, title, description, robots, structuredData, image, imageAlt, type }: PageHeadProps) => {
  const [[flat, pageFolders, serverData, routeParams, queryParams, origin, settings, tenantContract, tenant]] =
    useCommonStore([
      'schema.flat',
      'schema.pageFolders',
      'rsc.data',
      'navigation.routeParams',
      'navigation.queryParams',
      'navigation.origin',
      'schema.settings',
      'schema.settings.tenants',
      'runtime.sources.tenant'
    ]);
  // A render with no schema in its store (a widget, a test) has no providers to read. What the server wrote the head
  // from, and nothing more: a deferred provider answers after it, and the title must not change when it does.
  const elements = useMemo(() => (isRecord(flat) ? awaitedServerElements({ flat }, pageId) : []), [flat, pageId]);
  const context = useMemo(
    () =>
      pageServerContext(
        elements,
        serverData ?? {},
        { routeParams, queryParams, ...(origin ? { origin } : {}) },
        tenant ?? {}
      ),
    [elements, serverData, routeParams, queryParams, origin, tenant]
  );
  const { documentHead } = useRenderSettings();
  const head = useMemo(() => {
    const defaults = documentHead === false ? {} : documentHead;
    // A tenant's brand over the space's identity: the head the page server wrote, kept as the visitor moves.
    const identity = tenantIdentity(spaceIdentity(settings), tenantContract, tenantOfSource(tenant));
    const page = isRecord(flat) && Object.hasOwn(flat, pageId) ? flat[pageId].attributes : undefined;
    const shownTitle =
      pageSeoText(title, context) ??
      (documentHead === false ? undefined : untitledPageTitle(page, identity.siteName, defaults.title));
    const shownDescription = pageSeoText(description, context) ?? defaults.description;
    const shownImage = pageSeoText(image, context);
    const shownAlt = pageSeoText(imageAlt, context);
    const tags = pageHeadTags(
      {
        ...(shownTitle ? { title: shownTitle } : {}),
        ...(shownDescription ? { description: shownDescription } : {}),
        ...(robots ? { robots } : {}),
        ...(shownImage ? { image: shownImage } : {}),
        ...(shownImage && shownAlt ? { imageAlt: shownAlt } : {}),
        ...(type ? { type } : {})
      },
      identity,
      pageUrl({ flat: isRecord(flat) ? flat : {}, pageFolders: Array.isArray(pageFolders) ? pageFolders : [] }, pageId),
      defaults.shareImage
    );

    return {
      ...tags,
      ...(shownTitle ? { title: shownTitle } : {}),
      structuredData: pageStructuredData(structuredData, context).map(jsonForScript)
    };
  }, [
    context,
    description,
    documentHead,
    flat,
    image,
    imageAlt,
    pageFolders,
    pageId,
    robots,
    settings,
    structuredData,
    tenant,
    tenantContract,
    title,
    type
  ]);

  // In a document its server wrote, the next page writes over it: a page withheld meanwhile keeps the site's icon.
  useEffect(() => {
    const { lang } = document.documentElement;

    return documentHead === false ? () => clearDocumentHead(lang) : undefined;
  }, [documentHead]);
  useEffect(() => writeDocumentHead(head), [head]);

  return null;
};

export default PageHead;

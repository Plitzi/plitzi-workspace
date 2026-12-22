import { useToast } from '@plitzi/plitzi-ui/Toast';
import { use, useCallback } from 'react';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { isNotFoundPage, notFoundPageIn } from '@plitzi/sdk-shared/navigation';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { pageAudienceOf } from '@plitzi/sdk-shared/tenants';

import { nameOf, SECTION_TENANT } from '../components/AppDirectory/sites';

import type { PagesSection } from '../components/AppDirectory/sites';
import type { PageTenant } from '@plitzi/sdk-shared/tenants';

/** Where something is moved to: a folder (`''`, the top level), or the top of a site of a space that serves tenants. */
export type MoveTarget = { folder: string } | { site: PagesSection };

/** A site, in the words the Pages panel lists it under. */
const siteWords = (tenant: PageTenant | undefined): string =>
  tenant === 'none' ? "of your space's own site" : tenant === 'required' ? "of the tenants' site" : 'shared by both';

/** Attributes with their site said — or none, for what both share. */
const withTenant = <T extends Record<string, unknown>>(attributes: T, tenant: PageTenant | undefined) => {
  const { tenant: _left, ...rest } = attributes;

  return tenant ? { ...rest, tenant } : rest;
};

/**
 * Moving a page, a layout or a folder — the same from the Pages panel and its map. A page or a layout lives in a folder
 * by its `folder` attribute, a folder in another by its `parentId`; moved to a site, it goes to the top level and is of
 * that site from then on. A 404 page is refused where its folder already has one: the router would pick one of two.
 */
const useMovePages = () => {
  const { addToast } = useToast();
  const { eventBridge } = use(EventBridgeContext);
  const [[flat, pages, pageFolders]] = useBuilderStore(['schema.flat', 'schema.pages', 'schema.pageFolders']);

  const moveElement = useCallback(
    (id: string, to: MoveTarget) => {
      const element = Object.hasOwn(flat, id) ? flat[id] : undefined;
      if (!element) {
        return;
      }

      const into = 'folder' in to ? to.folder : '';
      const already =
        element.definition.type === 'page' && isNotFoundPage(element.attributes)
          ? notFoundPageIn({ flat, pages }, into, id)
          : undefined;
      if (already !== undefined) {
        const name = Object.hasOwn(flat, already) ? flat[already].attributes.name : undefined;
        addToast(
          `That folder already has its 404 page${typeof name === 'string' ? ` ("${name}")` : ''}: there can only be one per folder. Turn the other into an ordinary page first, or choose "Use as 404 page" on this one`,
          { appeareance: 'warning', autoDismiss: true, placement: 'top-right' }
        );

        return;
      }

      const attributes = { ...element.attributes, folder: into };
      const moved = 'site' in to ? withTenant(attributes, SECTION_TENANT[to.site]) : attributes;
      void eventBridge.emit('main', 'schemaUpdateElement', { ...element, attributes: moved });

      // Of another site now, in a layout of the one it left: said at once, with the way out (`page-layout-other-site`).
      const layoutId: unknown = Reflect.get(element.attributes, 'layout');
      const layout = typeof layoutId === 'string' && Object.hasOwn(flat, layoutId) ? flat[layoutId] : undefined;
      const shell = layout ? pageAudienceOf(layout.attributes, pageFolders) : undefined;
      const own = pageAudienceOf(moved, pageFolders);
      if (layout && shell !== undefined && shell !== own) {
        addToast(
          `"${nameOf(element)}" is ${siteWords(own)} now, but it still uses the layout "${nameOf(layout)}", which is ${siteWords(shell)}. In its settings, choose a layout from the same site or one that both share.`,
          { appeareance: 'warning', autoDismiss: true, placement: 'top-right' }
        );
      }
    },
    [flat, pages, pageFolders, eventBridge, addToast]
  );

  const moveFolder = useCallback(
    (id: string, to: MoveTarget) => {
      const folder = pageFolders.find(candidate => candidate.id === id);
      // Never into itself, nor into a folder inside it: a folder would hold its own parent.
      const inside = (candidate: string | undefined): boolean => {
        const seen = new Set<string>();
        for (let at = candidate; at && !seen.has(at); at = pageFolders.find(each => each.id === at)?.parentId) {
          if (at === id) {
            return true;
          }

          seen.add(at);
        }

        return false;
      };
      if (!folder || ('folder' in to && inside(to.folder))) {
        return;
      }

      const { parentId: _left, ...rest } = folder;
      const moved = 'folder' in to && to.folder ? { ...rest, parentId: to.folder } : rest;
      void eventBridge.emit(
        'main',
        'schemaUpdatePageFolder',
        'site' in to ? withTenant(moved, SECTION_TENANT[to.site]) : moved
      );
    },
    [pageFolders, eventBridge]
  );

  return { moveElement, moveFolder };
};

export default useMovePages;

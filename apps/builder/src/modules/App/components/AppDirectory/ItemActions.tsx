import { useToast } from '@plitzi/plitzi-ui/Toast';
import { useCallback, useMemo, use } from 'react';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { attributesAsType, notFoundPageIn, pageFolderOf } from '@plitzi/sdk-shared/navigation';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { useConfirm } from '@plitzi/sdk-style/builder';
import HeaderMenu from '@pmodules/App/components/AppHeader/HeaderMenu';

import { PageRedirectsContext, removalWords } from './pageRedirects';
import { nameOf } from './sites';
import { SOLE_PAGES } from './solePages';
import { useSetSolePage } from './useSetSolePage';

import type { Element } from '@plitzi/sdk-shared';

export type PageActionsProps = {
  id?: string;
  zoom?: boolean;
  type: string;
  defaultPage?: boolean;
  /** It is its place's 404 page (`pageType: 'notFound'`). */
  notFound?: boolean;
  /** It is the space's maintenance page (`pageType: 'maintenance'`). */
  maintenance?: boolean;
  /** It is the space's unavailable page (`pageType: 'unavailable'`). */
  unavailable?: boolean;
  onZoom: () => void;
};

const ItemActions = ({
  id = '',
  type = '',
  zoom = false,
  defaultPage = false,
  notFound = false,
  maintenance = false,
  unavailable = false,
  onZoom
}: PageActionsProps) => {
  const [[element, currentPageId, navigate, flat, pages]] = useBuilderStore([
    `schema.flat.${id}`,
    'navigation.currentPageId',
    'navigation.navigate',
    'schema.flat',
    'schema.pages'
  ]);
  const { eventBridge } = use(EventBridgeContext);
  const redirects = use(PageRedirectsContext).get(id);
  const confirm = useConfirm();
  const { addToast } = useToast();

  const setHome = useCallback(async () => {
    if (!(element as Element | undefined)) {
      return;
    }

    if (defaultPage) {
      addToast('This page is already the home page', {
        appeareance: 'info',
        autoDismiss: true,
        placement: 'top-right'
      });

      return;
    }

    const response = await confirm({
      title: `Make “${nameOf(element)}” the home page?`,
      body: 'It will be shown at the address of the site itself.',
      action: 'Set as home page',
      tone: 'primary'
    });

    if (response) {
      void eventBridge.emit('main', 'schemaHomePage', id);
    }
  }, [element, id, defaultPage, confirm, addToast, eventBridge]);

  /**
   * This page as its place's 404 — the space's, or its folder's: its type becomes `notFound`, and the page that was the
   * 404 there a page again, at an address of its own. One per place: two would leave the router to pick one
   * (`not-found-twice`).
   */
  const setNotFound = useCallback(async () => {
    const page = element as Element | undefined;
    if (!page || notFound) {
      return;
    }

    const folder = pageFolderOf(page.attributes);
    const place = folder ? 'in its folder' : 'in the space';
    const previous = notFoundPageIn({ flat, pages }, folder, id);
    const previousPage = previous === undefined ? undefined : flat[previous];
    const previousAttributes = previous === undefined ? undefined : attributesAsType({ flat, pages }, previous, 'page');
    const previousSlug = typeof previousAttributes?.slug === 'string' ? previousAttributes.slug : undefined;
    const name = nameOf(page);
    const response = await confirm({
      title: `Use “${name}” as the 404 page?`,
      body: (
        <>
          <p>
            &ldquo;{name}&rdquo; will be shown at every address with no page of its own {place}, with status 404. It
            will no longer have an address of its own.
          </p>
          {previousPage && (
            <p>
              &ldquo;{nameOf(previousPage)}&rdquo;, the current 404 page, will be at &ldquo;
              {previousSlug}&rdquo;.
            </p>
          )}
        </>
      ),
      action: 'Use as 404 page',
      tone: 'primary'
    });

    if (!response) {
      return;
    }

    // The old one first: for a moment there is none rather than two.
    if (previousPage && previousAttributes) {
      void eventBridge.emit('main', 'schemaUpdateElement', { ...previousPage, attributes: previousAttributes });
    }

    void eventBridge.emit('main', 'schemaUpdateElement', {
      ...page,
      attributes: attributesAsType({ flat, pages }, id, 'notFound')
    });
    addToast(
      previousPage
        ? `"${name}" is the 404 page ${place}; "${nameOf(previousPage)}" is at "${String(previousSlug)}" now`
        : `"${name}" is the 404 page ${place}`,
      { appeareance: 'success', autoDismiss: true, placement: 'top-right' }
    );
  }, [element, notFound, flat, pages, id, confirm, eventBridge, addToast]);

  const schema = useMemo(() => ({ flat, pages }), [flat, pages]);
  const setSolePage = useSetSolePage(id, element, schema);

  const ordinary = !defaultPage && !notFound && !maintenance && !unavailable && type === 'page';

  const remove = useCallback(async () => {
    if (!(element as Element | undefined)) {
      return;
    }

    if (defaultPage) {
      addToast("You can't delete the home page", {
        appeareance: 'warning',
        autoDismiss: true,
        placement: 'top-right'
      });

      return;
    }

    const response = await confirm({
      title: `Delete the ${type === 'page' ? 'page' : 'layout'} “${nameOf(element)}”?`,
      body: type === 'page' ? removalWords(redirects) : 'The pages that use it will be shown without it.',
      action: 'Delete'
    });

    if (!response) {
      return;
    }

    if (type === 'page') {
      void eventBridge.emit('main', 'schemaRemovePage', id);
      navigate('/');
    } else if (type === 'layoutContainer') {
      void eventBridge.emit('builder', 'builderSetBaseContext', currentPageId);
      void eventBridge.emit('main', 'schemaRemoveElement', id);
    }
  }, [element, id, defaultPage, confirm, type, redirects, addToast, eventBridge, navigate, currentPageId]);

  const sections = [
    {
      items: [
        {
          id: `page-look-${id}`,
          label: zoom ? 'Hide its preview' : 'Show its preview',
          icon: zoom ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye',
          onSelect: onZoom
        }
      ]
    },
    // The home, the 404, maintenance and unavailable pages are four pages (`page-catch-all-default`,
    // `maintenance-page-role`): none is offered to become another.
    ...(ordinary
      ? [
          {
            items: [
              { id: `page-home-${id}`, label: 'Set as home page', icon: 'fa-solid fa-house', onSelect: setHome },
              {
                id: `page-missing-${id}`,
                label: 'Use as 404 page',
                icon: 'fa-solid fa-signs-post',
                onSelect: setNotFound
              },
              {
                id: `page-maintenance-${id}`,
                label: 'Use as maintenance page',
                icon: SOLE_PAGES.maintenance.icon,
                onSelect: () => void setSolePage('maintenance')
              },
              {
                id: `page-unavailable-${id}`,
                label: 'Use as unavailable page',
                icon: SOLE_PAGES.unavailable.icon,
                onSelect: () => void setSolePage('unavailable')
              }
            ]
          }
        ]
      : []),
    {
      items: [
        {
          id: `page-remove-${id}`,
          label: type === 'page' ? 'Delete page' : 'Delete layout',
          icon: 'fa-regular fa-trash-can',
          danger: true,
          onSelect: remove
        }
      ]
    }
  ];

  return (
    <HeaderMenu
      id={`page-actions-${id}`}
      label={`More about ${nameOf(element)}`}
      align="end"
      trigger={<i className="fa-solid fa-ellipsis text-xs" />}
      // Under the pointer, with the keyboard on it, or open: at rest a mark on every page was the loudest of the panel.
      triggerClassName="text-ui-fg-muted hover:bg-ui-hover hover:text-ui-fg flex size-6 items-center justify-center rounded-md opacity-0 group-hover:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100"
      sections={sections}
    />
  );
};

export default ItemActions;

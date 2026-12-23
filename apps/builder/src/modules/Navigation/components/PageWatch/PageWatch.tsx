import { useToast } from '@plitzi/plitzi-ui/Toast';
import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import atPlace from '@pmodules/App/helpers/atPlace';

import { pageRenamedTo } from './pageRenamedTo';

/** How long the page is gone before it is said: whoever removes one from here leaves it by themselves at once. */
export const GONE_MS = 300;

type PageHeld = { id: string; name: string; pathname: string; pages: string[] };

/**
 * Keeps the builder on a page that is there: the one open renamed, it is followed to its new address; removed — by
 * someone else, an agent, a rollback —, the builder goes to the home page and says so. Left where it was, it showed the
 * space's "not found" page, to be edited in place of the one that was open. Draws nothing.
 */
const PageWatch = () => {
  const [[pageId, pages, flat]] = useBuilderStore(['navigation.currentPageId', 'schema.pages', 'schema.flat']);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const held = useRef<PageHeld | undefined>(undefined);

  useEffect(() => {
    const was = held.current;
    if (!was || was.pathname !== pathname || pages.includes(was.id)) {
      if (pageId && pages.includes(pageId)) {
        const { attributes, definition } = flat[pageId];
        const name = typeof attributes.name === 'string' && attributes.name ? attributes.name : definition.label;
        held.current = { id: pageId, name: name || pageId, pathname, pages };
      }

      return undefined;
    }

    const renamed = pageRenamedTo(was.id, was.pages, pages);
    if (renamed !== undefined) {
      held.current = undefined;
      void navigate(atPlace(`/${renamed}`), { replace: true });

      return undefined;
    }

    const timer = setTimeout(() => {
      held.current = undefined;
      void navigate(atPlace('/'), { replace: true });
      addToast(`The page “${was.name}” is not in the space any more. You are on the home page now.`, {
        appeareance: 'warning',
        autoDismiss: true,
        placement: 'top-right'
      });
    }, GONE_MS);

    return () => clearTimeout(timer);
  }, [addToast, flat, navigate, pageId, pages, pathname]);

  return null;
};

export default PageWatch;

import clsx from 'clsx';
import { use, useMemo } from 'react';

import { getPageFullPath } from '@plitzi/sdk-navigation';
import { processTwig } from '@plitzi/sdk-shared/helpers/twigWrapper';
import { usePlitzi } from '@plitzi/sdk-shared/hooks';
import { NetworkContext } from '@plitzi/sdk-shared/network/react';
import { useRenderSettings, useSdkStore } from '@plitzi/sdk-shared/store';

import { ariaCurrent } from './ariaCurrent';
import usePrefetchInView from './usePrefetchInView';
import useSectionRead from './useSectionRead';
import ElementWords from '../../../Element/ElementWords';
import withElement from '../../../Element/hocs/withElement';
import useElement from '../../../Element/hooks/useElement';
import RootElement from '../../../Element/RootElement';

import type { IconPlacement } from '../../../Element/ElementWords';
import type { ScrollStepBehavior, ScrollStepPosition } from '@plitzi/sdk-shared/helpers';
import type { MouseEvent, ReactNode, RefObject } from 'react';

export type LinkProps = {
  ref?: RefObject<HTMLElement>;
  children?: ReactNode;
  className?: string;
  href?: string;
  target?: 'self' | 'blank' | 'parent' | 'top';
  mode?: 'page' | 'internal' | 'external';
  /**
   * A section of the page it goes to: the `anchor` of an element there, without the `#`. `/pricing` and `hash: 'plans'`
   * land on `/pricing#plans`, scrolled to that element. Read in `page` and `internal` modes. On the page shown, the link
   * is current while its section is the one being read (`useSectionRead`).
   */
  hash?: string;
  /**
   * How it scrolls to its `hash`'s section: `smooth`, or at once — `auto`, as the page's CSS says. The "Scroll to" step's
   * words.
   */
  scrollBehavior?: ScrollStepBehavior;
  /** Where its `hash`'s section lands in the window: its top at the top (`start`), the middle, the foot, or nearest. */
  scrollBlock?: ScrollStepPosition;
  /**
   * What a screen reader announces instead of the link's contents.
   *
   * Worth setting on a link that wraps a whole card: with nothing here, the announced name is every word inside
   * it — the topic, the headline, the standfirst, the byline and the button — read out as one link.
   */
  label?: string;
  /**
   * The link's own words — `Pricing` — drawn without a text element inside it, so a link that says something is one
   * element rather than two. Beside its children when it has any, where `contentPlacement` says.
   */
  content?: string;
  contentPlacement?: 'before' | 'after';
  /**
   * An icon beside the words, as Font Awesome classes — `'fa-solid fa-arrow-right'` — instead of a `fontAwesome`
   * element inside. Decoration: the words (or `title`/`label`) name it. Its `icon` slot styles it.
   */
  icon?: string;
  /** Which side of the words the icon sits on. */
  iconPlacement?: IconPlacement;
  /**
   * Where the link is current. `page` (the default): on the page it leads to and nowhere else. `section`: on that page
   * and every page under its path — `/automations/runs` stays lit on `/automations/runs/42`, a journal's link on its
   * articles — announced there as the current entry (`aria-current="true"`) rather than the current page.
   */
  current?: 'page' | 'section';
};

/** A URL's scheme: `https:`, `mailto:`, `tel:`. */
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

const Link = ({
  ref,
  children,
  className = '',
  href = '#',
  target = 'self',
  mode = 'page',
  hash = '',
  scrollBehavior = 'auto',
  scrollBlock = 'start',
  label = '',
  content = '',
  contentPlacement = 'after',
  icon = '',
  iconPlacement = 'before',
  current = 'page'
}: LinkProps) => {
  const {
    style,
    definition: { styleSelectors }
  } = useElement();
  const {
    settings: { previewMode }
  } = usePlitzi();
  const { builder } = useRenderSettings();
  // Where the site's router is mounted (a tenant's `/acme`): a page's address carries it, its route does not.
  const base = (use(NetworkContext).server.basePath ?? '/').replace(/\/+$/, '');
  const [[pageDefinitions, pageFolders, routeParams, queryParams, navigate, location, prefetch]] = useSdkStore([
    'pageDefinitions',
    'schema.pageFolders',
    'navigation.routeParams',
    'navigation.queryParams',
    'navigation.navigate',
    'navigation.href',
    'navigation.prefetch'
  ]);

  // A value with a scheme — a URL the data hands a bound href, `mailto:`, `tel:` — is no page's path, whatever the mode
  // says: it is followed as written, never resolved into `/https:/…`. Authoring refuses one written out in page mode
  // (`page-target-url`); a bound one it cannot see — a page's path from the data is as likely — so it is decided here.
  const external = mode === 'external' || SCHEME.test(href);
  // The anchor it lands on, as the builder's field may have it typed: `#plans` is the section `plans`.
  const section = hash.replace(/^#+/, '');
  // A section and no page of its own — no `href`, or the `#` a link is declared with: that section of the page it is on.
  // Read as a page, its address was `/#` and the section's `/##plans`, which names no element.
  const sectionHere = (href === '' || href === '#') && section !== '';
  // A section of the page it is on — `#main-content`, a skip link's — is that section, followed by the browser: read as
  // a page of that name, it led to the home (`/#main-content`).
  const sameDocument = !external && ((href.length > 1 && href.startsWith('#')) || sectionHere);
  const path = useMemo(() => {
    if (external || sameDocument) {
      return sectionHere ? `#${section}` : href;
    }

    if (mode === 'internal') {
      const urlAux = `/${href}`.replaceAll(/[/]+/gim, '/');
      try {
        const result = processTwig(urlAux, { ...queryParams, ...routeParams }, true);
        if (typeof result !== 'string') {
          return urlAux;
        }

        return result;
      } catch {
        // nothing to do
      }

      return urlAux;
    }

    return getPageFullPath(pageDefinitions, pageFolders, href, true);
  }, [
    external,
    sameDocument,
    sectionHere,
    section,
    mode,
    href,
    pageDefinitions,
    pageFolders,
    queryParams,
    routeParams
  ]);
  const url = !external && !sameDocument && section ? `${path}#${section}` : path;
  // A section of the page being shown — an "On this page" entry, a one-page menu's — is current while it is the one
  // read (`useSectionRead`), announced as the reader's place on the page (`aria-current="location"`).
  const ofShownPage = section !== '' && (sameDocument || (!external && ariaCurrent(path, location, 'page') === 'page'));
  const read = useSectionRead(ref, section, previewMode === true && ofShownPage);
  // The page being shown, said by the link that leads to it — or by its section's: what a screen reader announces, and
  // what the `current` style state selects. From the address the server rendered, so the first paint already marks it;
  // a section's, from where the page is read once the browser has measured it.
  const byAddress = external || sameDocument ? undefined : ariaCurrent(url, location, current);
  const byReading: 'location' | undefined = read ? 'location' : undefined;
  const currentAs = read === undefined ? byAddress : byReading;

  usePrefetchInView(ref, url, prefetch, previewMode === true && !external && !sameDocument && target === 'self');

  const handleClick = (e: MouseEvent) => {
    if (!previewMode) {
      return;
    }

    e.stopPropagation();
    // A click a control inside the link cancelled — a button's flow, a card's menu — is that control's: the browser
    // would not follow the link, so neither does the router.
    if (e.defaultPrevented) {
      return;
    }

    // A page of the site is navigated to in place — unless the link, or the person, asked for somewhere else: a
    // `target` of its own, or a click held with ⌘, Ctrl or Shift, or not the main button. The browser opens those.
    const elsewhere = target !== 'self' || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0;
    // A section of the page is the browser's to land on — it moves the keyboard's place there too — unless the link says
    // how to scroll, or it is in the builder's canvas: a frame of the builder's page, where the browser took `#plans` for
    // the builder's own address and the frame went to the builder.
    const scroll = { behavior: scrollBehavior, block: scrollBlock };
    const scrollSaid = scrollBehavior !== 'auto' || scrollBlock !== 'start';
    if (!external && !elsewhere && (!sameDocument || builder || scrollSaid)) {
      e.preventDefault();
      if (scrollSaid) {
        navigate(url, { scroll });
      } else {
        navigate(url);
      }
    }
  };

  const propsMemo = useMemo(() => {
    const propsToReturn = {
      ref,
      style,
      target: `_${target}`,
      // Another tab is another page: it gets no handle back on this one, nor its address.
      ...(target === 'blank' ? { rel: 'noopener noreferrer' } : {}),
      // Empty means "let the contents name it", which is right for an ordinary link and only wrong for a card.
      'aria-label': label ? label : undefined,
      'aria-current': currentAs,
      className: clsx('plitzi-component__link', className)
    };
    // What a browser opens on its own (a new tab, a copied link) is an address: the base in front of a page's path.
    const address = !external && !sameDocument && url.startsWith('/') ? `${base}${url}` : url;
    if (!previewMode) {
      return { ...propsToReturn, 'href-disabled': address };
    }

    return { ...propsToReturn, href: address };
  }, [ref, style, target, label, currentAs, className, previewMode, url, external, sameDocument, base]);

  return (
    <RootElement tag="a" {...propsMemo} onClick={handleClick}>
      <ElementWords
        content={content}
        icon={icon}
        iconPlacement={iconPlacement}
        iconClassName={styleSelectors.icon}
        contentPlacement={contentPlacement}
      >
        {children}
      </ElementWords>
    </RootElement>
  );
};

export default withElement(Link);

export { Link };

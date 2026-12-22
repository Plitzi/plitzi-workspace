/** Static declaration for Link: type, default attributes and builder metadata. Data only, no React. */
import { elementDeclaration, valuesOf } from '@plitzi/sdk-shared/authoring';
import { SCROLL_BEHAVIORS, SCROLL_POSITIONS } from '@plitzi/sdk-shared/helpers';

import type { LinkProps } from './Link';
import type { AuthorableAttributes } from '@plitzi/sdk-shared/authoring';

/** What this element can be authored with — its component's own props, minus what the runtime supplies. */
export type LinkAttributes = AuthorableAttributes<LinkProps>;

const declaration = elementDeclaration<LinkAttributes>()({
  type: 'link',
  contentAttributes: ['content', 'href', 'label'],
  attributeValues: {
    mode: valuesOf<NonNullable<LinkProps['mode']>>()(['page', 'internal', 'external']),
    target: valuesOf<NonNullable<LinkProps['target']>>()(['self', 'blank', 'parent', 'top']),
    contentPlacement: valuesOf<NonNullable<LinkProps['contentPlacement']>>()(['before', 'after']),
    iconPlacement: valuesOf<NonNullable<LinkProps['iconPlacement']>>()(['before', 'after']),
    current: valuesOf<NonNullable<LinkProps['current']>>()(['page', 'section']),
    scrollBehavior: valuesOf<NonNullable<LinkProps['scrollBehavior']>>()(SCROLL_BEHAVIORS),
    scrollBlock: valuesOf<NonNullable<LinkProps['scrollBlock']>>()(SCROLL_POSITIONS)
  },
  content: {
    placeholders: ['content'],
    attributes: {
      href: '#',
      target: 'self',
      mode: 'page',
      hash: '',
      scrollBehavior: 'auto',
      scrollBlock: 'start',
      label: '',
      content: 'Link',
      contentPlacement: 'after',
      icon: '',
      iconPlacement: 'before',
      current: 'page'
    },
    definition: {
      label: 'Link',
      description:
        'Moves the user to another page of the site or to an external address (its `mode`/`href` decide which). Use ' +
        'this to go page-to-page rather than a button + interaction. Its words are its own `content` and an icon beside ' +
        'them its `icon` (Font Awesome classes) — no text or fontAwesome element inside it for them. It marks itself ' +
        'current on the page it leads to (`aria-current`, the `current` style state); one to a section of the page shown ' +
        'while that section is the one read — the last whose top has passed a quarter of the window, among two or more ' +
        '(`aria-current="location"`), so an "On this page" follows the reader; its `current` set to `section` ' +
        'keeps it current on every page under its path too — a menu entry for a section and its pages. Its `hash` lands ' +
        'on the section with that `anchor` — of the page it is on when it has no `href` — scrolled as `scrollBehavior` ' +
        '(`smooth`, or `auto` at once) and ' +
        '`scrollBlock` (where the section lands: start, center, end, nearest) say.',
      items: [],
      styleSelectors: {
        icon: ''
      }
    },
    builder: {
      itemsNotAllowed: ['link']
    },
    market: {
      category: 'basic',
      icon: 'fa-solid fa-link'
    },
    defaultStyle: {
      style: {
        base: {
          default: {
            display: 'inline-block',
            // The page's colour, whatever the space made it — as the stylesheet renders it (`_link.scss`).
            color: 'inherit',
            'text-decoration': 'none',
            cursor: 'pointer'
          }
        }
      }
    }
  }
});

export default declaration;

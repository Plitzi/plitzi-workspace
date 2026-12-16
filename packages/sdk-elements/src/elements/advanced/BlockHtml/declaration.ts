/** Static declaration for BlockHtml: type, default attributes and builder metadata. Data only, no React. */
import { elementDeclaration } from '@plitzi/sdk-shared/authoring';

import type { BlockHtmlProps } from './BlockHtml';
import type { AuthorableAttributes } from '@plitzi/sdk-shared/authoring';

/** What this element can be authored with — its component's own props, minus what the runtime supplies. */
export type BlockHtmlAttributes = AuthorableAttributes<BlockHtmlProps>;

const declaration = elementDeclaration<BlockHtmlAttributes>()({
  type: 'blockHtml',
  content: {
    attributes: {
      content: '',
      consent: ''
    },
    definition: {
      label: 'HTML Block',
      description:
        'Renders a raw HTML string as a block — a third party’s snippet or widget, for when no element of the space ' +
        'draws it. Its `<script>`s run once, when the block is on the page (never in the builder), in the order ' +
        'written; with `consent` (`analytics`, `marketing`, `preferences`) they wait for the visitor to allow that kind ' +
        'of cookie in the site’s `cookieConsent`. A domain whose Content-Security-Policy is enforced runs none of them, and the ' +
        'block says so (`data-plitzi-scripts`).'
    },
    market: {
      category: 'advanced',
      icon: 'fa-brands fa-html5'
    },
    defaultStyle: {
      style: {
        base: {
          default: {}
        }
      }
    }
  }
});

export default declaration;

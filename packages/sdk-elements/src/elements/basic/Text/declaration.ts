/** Static declaration for Text: type, default attributes and builder metadata. Data only, no React. */
import { elementDeclaration, valuesOf } from '@plitzi/sdk-shared/authoring';

import type { TextProps, TextTag } from './Text';
import type { AuthorableAttributes } from '@plitzi/sdk-shared/authoring';

/** What this element can be authored with — its component's own props, minus what the runtime supplies. */
export type TextAttributes = AuthorableAttributes<TextProps>;

/** Every tag a text may be drawn as, `span` first: what its settings offer and authoring accepts. */
export const TEXT_TAGS = valuesOf<TextTag>()([
  'span',
  'strong',
  'em',
  'b',
  'i',
  'small',
  'mark',
  'code',
  'kbd',
  'samp',
  'abbr',
  'cite',
  'q',
  'dfn',
  'del',
  'ins',
  's',
  'u',
  'sub',
  'sup'
]);

const declaration = elementDeclaration<TextAttributes>()({
  type: 'text',
  contentAttributes: ['content'],
  attributeValues: { subType: TEXT_TAGS },
  content: {
    placeholders: ['content'],
    attributes: {
      content: 'Text'
    },
    definition: {
      label: 'Text',
      description:
        'Inline plain-text content (a <span>, or the tag its `subType` names: strong, em, code…). Use for short runs of copy — inside a sentence beside a link too; bind its content to data for dynamic text.'
    },
    market: {
      category: 'basic',
      icon: 'fa-solid fa-align-left'
    },
    defaultStyle: {
      style: {
        base: {
          // Only how it flows: its size and line height are the words around it, which a span inside a heading or a
          // button has to keep.
          default: {
            display: 'inline'
          }
        }
      }
    }
  }
});

export default declaration;

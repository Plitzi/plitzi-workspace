import Contenteditable from '@plitzi/plitzi-ui/ContentEditable';
import clsx from 'clsx';

import useEditableContent from './hooks/useEditableContent';

import type { ReactNode } from 'react';

export type IconPlacement = 'before' | 'after';

type ElementIconProps = {
  icon: string;
  className?: string;
};

/**
 * Decoration, hidden from screen readers and browser agents: a glyph from an icon font reads as a private-use
 * character. What the button or the link does is named by its words, or its `title` and `label` when it has none.
 *
 * It takes the size of the words, and no space of its own: the space between them is the element's — the `gap` of a
 * flex box, or a margin on the `icon` slot — so a box that lays its children out with a gap is not given two.
 */
const ElementIcon = ({ icon, className }: ElementIconProps) => {
  if (!icon) {
    return null;
  }

  return <i className={clsx('plitzi-element-icon', icon, className)} aria-hidden="true" />;
};

export type ElementWordsProps = {
  /** The element's own words. */
  content?: string;
  /** Font Awesome classes for an icon beside them (`'fa-solid fa-arrow-right'`); empty for none. */
  icon?: string;
  iconPlacement?: IconPlacement;
  /** What the element's `icon` slot carries. */
  iconClassName?: string;
  /** Where the words go beside the element's children. */
  contentPlacement?: 'before' | 'after';
  children?: ReactNode;
};

/**
 * What a button or a link says itself — its words and an icon beside them, one element instead of a `text` and a
 * `fontAwesome` inside it — placed before or after the element's children, as its `contentPlacement` says. In the
 * builder the words are edited where they are, as a text's.
 */
const ElementWords = ({
  content = '',
  icon = '',
  iconPlacement = 'before',
  iconClassName,
  contentPlacement = 'after',
  children
}: ElementWordsProps) => {
  const { editable, text, handleChange } = useEditableContent(content);

  const words = (
    <>
      {iconPlacement === 'before' && <ElementIcon icon={icon} className={iconClassName} />}
      {editable && text !== '' ? (
        <Contenteditable
          className="plitzi-element-words focus-visible:outline-hidden"
          value={text}
          onChange={handleChange}
          openMode="doubleClick"
        />
      ) : (
        text
      )}
      {iconPlacement === 'after' && <ElementIcon icon={icon} className={iconClassName} />}
    </>
  );

  return (
    <>
      {contentPlacement === 'before' && words}
      {children}
      {contentPlacement === 'after' && words}
    </>
  );
};

export default ElementWords;

import Contenteditable from '@plitzi/plitzi-ui/ContentEditable';
import clsx from 'clsx';

import withElement from '../../../Element/hocs/withElement';
import useEditableContent from '../../../Element/hooks/useEditableContent';
import RootElement from '../../../Element/RootElement';

import type { RefObject } from 'react';

/**
 * The tag a text is drawn as: a phrase of a line, never a block — so it sits inside a sentence (`<p>`), a heading or a
 * link as written. `span` says nothing of its words; the others say what they are: `strong` important, `em` stressed,
 * `code` code, `abbr` an abbreviation (its `title` what it stands for), `del`/`ins` an edit, `sub`/`sup` a script.
 */
export type TextTag =
  | 'span'
  | 'strong'
  | 'em'
  | 'b'
  | 'i'
  | 'small'
  | 'mark'
  | 'code'
  | 'kbd'
  | 'samp'
  | 'abbr'
  | 'cite'
  | 'q'
  | 'dfn'
  | 'del'
  | 'ins'
  | 's'
  | 'u'
  | 'sub'
  | 'sup';

export type TextProps = {
  ref?: RefObject<HTMLElement>;
  className?: string;
  content?: string | number;
  /** The tag it is drawn as — `span` unless its words are something: `strong`, `em`, `code`… */
  subType?: TextTag;
  /**
   * What a pointer resting on it shows — the whole of a text cut short, what an abbreviation stands for. A screen reader
   * may not say it, so nothing only it says should matter.
   */
  title?: string;
  /** Words drawn for the look alone — a seal, a mark — that a screen reader skips, as a decorative container is. */
  decorative?: boolean;
};

const Text = ({ ref, content, className = '', title = '', decorative = false, subType = 'span' }: TextProps) => {
  const { previewMode, text, handleChange, emptyMark } = useEditableContent(content);

  return (
    <RootElement
      ref={ref}
      // While it is edited it holds the editor, a block of its own — as a heading does.
      tag={previewMode ? subType : 'div'}
      className={clsx('plitzi-component__text', className)}
      title={title || undefined}
      {...(decorative ? { 'aria-hidden': true } : {})}
      {...emptyMark}
    >
      {previewMode && text}
      {!previewMode && (
        <Contenteditable
          className="focus-visible:outline-hidden"
          value={text}
          onChange={handleChange}
          openMode="doubleClick"
        />
      )}
    </RootElement>
  );
};

export default withElement(Text);

export { Text };

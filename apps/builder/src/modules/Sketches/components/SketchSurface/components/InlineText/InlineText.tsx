import { useCallback, useLayoutEffect, useRef, useState } from 'react';

import { frameDocumentOf, wordsOf } from '../../../../helpers/frame';
import { SKETCH_UI } from '../../../../helpers/pointer';

import type { SketchBox, SketchObject } from '@plitzi/sdk-shared/sketch';
import type { ChangeEvent, CSSProperties, KeyboardEvent, PointerEvent as ReactPointerEvent, RefObject } from 'react';

export type InlineTextProps = {
  object: SketchObject;
  /** Where its words are drawn, on the page. */
  box: SketchBox;
  /** The page's canvas: what the words' look is read from, and hidden under the editor. */
  canvasHost: RefObject<HTMLElement | null>;
  /** The words as written, or the same: nothing then is changed. */
  onDone: (text: string) => void;
  onCancel: () => void;
};

/** CSS property names, written as React's style keys. */
const camel = (property: string): string => property.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());

/**
 * Words written where they are, as a design tool's text: an editor over the object in its own font, size, weight,
 * colour and alignment, the drawn words hidden under it. Enter writes a heading, a button or a link (⇧Enter a new
 * line); a text takes Enter as a line and ⌘Enter writes it; Escape leaves it as it was; leaving it writes it.
 */
const InlineText = ({ object, box, canvasHost, onDone, onCancel }: InlineTextProps) => {
  const [text, setText] = useState(object.text ?? '');
  const [look, setLook] = useState<CSSProperties>({});
  const field = useRef<HTMLTextAreaElement>(null);
  const done = useRef(false);

  useLayoutEffect(() => {
    const doc = frameDocumentOf(canvasHost.current);
    const words = doc ? wordsOf(doc, object.id) : undefined;
    if (words) {
      setLook(Object.fromEntries(Object.entries(words.look).map(([property, value]) => [camel(property), value])));
    }

    field.current?.focus();
    field.current?.select();

    return () => words?.show();
  }, [canvasHost, object.id]);

  const finish = useCallback(() => {
    if (!done.current) {
      done.current = true;
      onDone(text);
    }
  }, [onDone, text]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      // What is typed here is words, never the sketch's keys.
      e.stopPropagation();
      if (e.key === 'Escape') {
        done.current = true;
        onCancel();
      } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey || (object.kind !== 'text' && !e.shiftKey))) {
        e.preventDefault();
        finish();
      }
    },
    [finish, object.kind, onCancel]
  );

  const handlePointerDown = useCallback((e: ReactPointerEvent) => e.stopPropagation(), []);

  const handleChange = useCallback((e: ChangeEvent<HTMLTextAreaElement>) => setText(e.target.value), []);

  return (
    <textarea
      {...SKETCH_UI}
      ref={field}
      aria-label={`The words of ${object.kind}`}
      className="absolute resize-none overflow-hidden border-0 bg-transparent outline-2 outline-sky-500"
      style={{
        ...look,
        left: box.x,
        top: box.y,
        width: box.width,
        height: box.height,
        margin: 0,
        boxSizing: 'border-box',
        zIndex: 2147483000
      }}
      value={text}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      onBlur={finish}
      onPointerDown={handlePointerDown}
    />
  );
};

export default InlineText;

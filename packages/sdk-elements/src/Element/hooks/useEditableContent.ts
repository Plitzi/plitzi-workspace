import { use, useCallback, useMemo } from 'react';

import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { usePlitzi } from '@plitzi/sdk-shared/hooks';

import useElement from './useElement';
import { EditedRowContext } from '../EditedRow';

/** A `content` as the words drawn: a number written out, nothing as nothing, anything else that is not text as its JSON. */
export const contentText = (content: unknown): string => {
  if (typeof content === 'string') {
    return content;
  }

  if (typeof content === 'number') {
    return `${content}`;
  }

  if (content === undefined || content === null) {
    return '';
  }

  return JSON.stringify(content);
};

/**
 * What says on the page that an element has nothing to show — no words, no picture: a binding that read nothing, a
 * field the data lacks. Drawn empty, never as a placeholder a visitor reads (a run's room cards said "Text"); the
 * marker is how a page check tells it from an element left empty on purpose (`page check`, `element-empty`).
 */
export const emptyMark = (empty: boolean): { 'data-plitzi-empty'?: '' } => (empty ? { 'data-plitzi-empty': '' } : {});

/** The field a binding reads, as it is called where it is written: `list_menu.item.values.title` → `title`. */
const fieldOf = (source: string): string => source.split('.').at(-1) ?? source;

/**
 * A text element's words: drawn on a page, and edited in place in the builder — double-click, type — each change
 * written back to the element's `content`. Words a binding gives are only drawn (`editable`): typed over, they came
 * back as they were, for what was written is never what is shown. Nor over what the person may not write (`readOnly`),
 * nor inside an instance of a component: its words are the component's, under ids the page has none of, and what was
 * typed over them was shown and lost. They are edited in the component, or by the props it declares.
 */
const useEditableContent = (content: unknown) => {
  const { id, definition, plitziElementLayout } = useElement();
  const {
    settings: { previewMode }
  } = usePlitzi();
  const builderContext = use(BuilderContext);
  const text = useMemo(() => contentText(content), [content]);

  // Only the editor writes, and it is drawn only while editing — inside the builder, whose context this then is.
  const handleChange = useCallback(
    (value: string) => {
      if (!previewMode) {
        builderContext.updateElement(id, 'content', value);
      }
    },
    [builderContext, id, previewMode]
  );

  const within = use(EditedRowContext);
  const binding = definition.bindings?.attributes?.find(({ to, enabled }) => to === 'content' && enabled !== false);
  // Nothing to read yet, it had no height: the row a list is edited through could not be picked nor styled.
  const waits = !previewMode && within === 'placeholder' && text === '' && !!binding;

  return {
    previewMode,
    editable: !previewMode && !binding && !builderContext.readOnly && plitziElementLayout?.type !== 'component',
    text,
    handleChange,
    emptyMark: waits ? { 'data-plitzi-waits': fieldOf(binding.source) } : emptyMark(previewMode === true && text === '')
  };
};

export default useEditableContent;

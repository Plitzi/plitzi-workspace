import { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { useBuilderStoreGetter } from '@plitzi/sdk-shared/store';

import type { Element } from '@plitzi/sdk-shared';

/** How long the typing rests before it is saved: one step of the history, and one write, for what was typed at once. */
const REST_MS = 500;

/** The keys changed of each half of an element; `undefined` removes the key. */
type ElementChanges = { attributes: Readonly<Record<string, unknown>>; definition: Readonly<Record<string, unknown>> };

type EditsOf = { elementId: string; changes: ElementChanges };

export type ElementEdits = {
  attributes: Element['attributes'];
  definition: Element['definition'] | undefined;
  /** Shown at once, saved once the typing rests, to the element it was made on, whichever is selected by then. */
  edit: (key: string, value: unknown, isDefinition?: boolean) => void;
  /** Saves what is waiting now. */
  save: () => void;
};

const NO_CHANGES: ElementChanges = { attributes: {}, definition: {} };

const NO_ATTRIBUTES: Element['attributes'] = {};

/** An absent field is how an instance defers to its type, so one set to `undefined` is taken out, never stored. */
const withChanges = <T extends object>(kept: T, changes: Readonly<Record<string, unknown>>): T => {
  const next = { ...kept, ...changes };
  for (const key of Object.keys(changes)) {
    if (changes[key] === undefined) {
      Reflect.deleteProperty(next, key);
    }
  }

  return next;
};

const plus = (changes: ElementChanges, key: string, value: unknown, isDefinition: boolean): ElementChanges =>
  isDefinition
    ? { ...changes, definition: { ...changes.definition, [key]: value } }
    : { ...changes, attributes: { ...changes.attributes, [key]: value } };

/**
 * What is being edited of the selected element. An edit belongs to the element it was made on and carries only the
 * keys it changed, put on that element as it is when it is saved: saved as the whole element of the last render, it was
 * written over the one selected meanwhile, or over what somebody else changed of it.
 */
const useElementEdits = (element: Element | undefined): ElementEdits => {
  const { builderHandler } = use(BuilderContext);
  const getFlat = useBuilderStoreGetter('schema.flat');
  const elementId = element?.id;
  const elementRef = useRef(element);
  elementRef.current = element;
  const waiting = useRef<(EditsOf & { timer: ReturnType<typeof setTimeout> }) | undefined>(undefined);
  // Shown over the element until it comes back with them; `savedOver` is the element they were saved on.
  const [shown, setShown] = useState<(EditsOf & { savedOver?: Element }) | undefined>(undefined);
  if (shown && (shown.elementId !== elementId || (shown.savedOver && shown.savedOver !== element))) {
    setShown(undefined);
  }

  const save = useCallback(() => {
    const edits = waiting.current;
    if (!edits) {
      return;
    }

    clearTimeout(edits.timer);
    waiting.current = undefined;
    const current = (getFlat() as Record<string, Element | undefined> | undefined)?.[edits.elementId];
    // Removed meanwhile: there is nothing left to save it to.
    if (!current) {
      return;
    }

    setShown(before =>
      before?.elementId === edits.elementId ? { ...before, savedOver: elementRef.current ?? current } : before
    );
    builderHandler('schemaUpdateElement', {
      ...current,
      attributes: withChanges(current.attributes, edits.changes.attributes),
      definition: withChanges(current.definition, edits.changes.definition)
    });
  }, [builderHandler, getFlat]);

  const edit = useCallback(
    (key: string, value: unknown, isDefinition = false) => {
      if (elementId === undefined) {
        return;
      }

      if (waiting.current?.elementId !== elementId) {
        save();
      }

      clearTimeout(waiting.current?.timer);
      waiting.current = {
        elementId,
        changes: plus(waiting.current?.changes ?? NO_CHANGES, key, value, isDefinition),
        timer: setTimeout(save, REST_MS)
      };

      // A panel may answer late, when another element is already the one shown.
      if (elementRef.current?.id === elementId) {
        setShown(before => ({
          elementId,
          changes: plus(before?.elementId === elementId ? before.changes : NO_CHANGES, key, value, isDefinition)
        }));
      }
    },
    [elementId, save]
  );

  // Another element selected, or the tools closed: what waits is saved then, not left to a timer.
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => () => saveRef.current(), [elementId]);

  const changes = shown?.elementId === elementId ? shown?.changes : undefined;
  const attributes = useMemo(
    () => withChanges(element?.attributes ?? NO_ATTRIBUTES, changes?.attributes ?? NO_CHANGES.attributes),
    [changes?.attributes, element?.attributes]
  );
  const definition = useMemo(
    () => element && withChanges(element.definition, changes?.definition ?? NO_CHANGES.definition),
    [changes?.definition, element]
  );

  return { attributes, definition, edit, save };
};

export default useElementEdits;

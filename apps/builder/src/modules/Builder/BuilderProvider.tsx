import { get, pick, set } from '@plitzi/plitzi-ui/helpers';
import useStateMemo from '@plitzi/plitzi-ui/hooks/useStateMemo';
import { produce } from 'immer';
import { useCallback, use, useMemo, useState, useEffect } from 'react';

import { EventBridgeContext, EventBridgeTypesPerModule, useEventBridge } from '@plitzi/sdk-event-bridge';
import { FlatMap } from '@plitzi/sdk-schema';
import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { ComponentContext } from '@plitzi/sdk-shared/elements';
import { isInViewport } from '@plitzi/sdk-shared/helpers';
import { useBuilderStore, useBuilderStoreGetter, useBuilderStoreSync } from '@plitzi/sdk-shared/store';
import { generateCache } from '@plitzi/sdk-style';
import useCollaboratorElements from '@pmodules/Collaboration/hooks/useCollaboratorElements';
import { getInitialItems, makeIdMinter } from '@pmodules/Elements/ElementHelper';
import { useSpaceAccess } from '@pmodules/Space/hooks/useSpaceEntitlements';

import { isInRoot } from './helpers/elementChain';
import { formWithoutSubmit } from './helpers/formWithoutSubmit';
import { holdsChildren } from './helpers/holdsChildren';
import useUploadSnippet from './hooks/useUploadSnippet';

import type { EventBridgeCallback } from '@plitzi/sdk-event-bridge';
import type {
  Element,
  EventBridgeEvent,
  PluginBuilder,
  Schema,
  Style,
  DropPosition,
  Snippet
} from '@plitzi/sdk-shared';
import type { BuilderContextValue } from '@plitzi/sdk-shared/builder';

export type BuilderProviderProps = {
  children: React.ReactNode;
  baseElementId: string;
  mode?: 'normal' | 'snippet';
  schemaName?: string;

  onHandler?: (event: EventBridgeEvent, data: unknown[]) => void;
  onBaseElementChange?: (baseElementId: string) => void;
};

const BuilderProvider = ({
  children,
  baseElementId: baseElementIdProp = '',
  mode = 'normal',
  schemaName = '',
  onHandler,
  onBaseElementChange
}: BuilderProviderProps) => {
  const uploadSnippet = useUploadSnippet();
  const [baseContext, setBaseContext] = useStateMemo(() => ({ baseElementId: baseElementIdProp }), [baseElementIdProp]);
  const { componentDefinitions, getComponent } = use(ComponentContext);
  const { baseElementId } = baseContext;
  const [multiPagesMode, setMultiPagesMode] = useState(false);
  const [[pages, elementHovered, elementSelected], , setElementHovered, setElementSelected] = useBuilderStore([
    'schema.pages',
    'elementHovered',
    'elementSelected'
  ]);
  const [getElement, getElementSelected, getSchema, getStyle] = useBuilderStoreGetter([
    'schema.flat',
    'elementSelected',
    'schema',
    'style'
  ]);

  // Builder Methods

  const { eventBridge } = use(EventBridgeContext);

  const builderHandler = useCallback(
    (event: EventBridgeEvent, ...data: unknown[]) => {
      if (EventBridgeTypesPerModule.builder.includes(event)) {
        void eventBridge.emit('builder', event, ...data);
      } else if (typeof onHandler === 'function') {
        onHandler(event, data);
      }
    },
    [eventBridge, onHandler]
  );

  const { may } = useSpaceAccess();
  const designs = may('spaceUpdate');
  const readOnly = !designs && !may('spaceContent');

  const builderElementPermissions = useCallback(
    (element: Element, path?: string, defaultValue: boolean = true) => {
      const type = get(element, 'definition.type');
      if (!type && !path) {
        return {};
      }

      if (!type && path) {
        return defaultValue;
      }

      // A copy: what follows adjusts it for this element, and the registry's is every element's of the type.
      let permissions = { ...(get(componentDefinitions.current, `${type}.builder`, {}) as PluginBuilder) };
      if (!path && element.id === baseElementId) {
        permissions = { ...permissions, canDelete: false, canSnippet: false, canMove: false };
      }

      // A role that may not change the design: selected and read, never deleted, dragged or moved.
      if (!designs) {
        permissions = { ...permissions, canDelete: false, canDragDrop: false, canMove: false, canSnippet: false };
      }

      if (mode !== 'normal' && !path) {
        permissions.canSnippet = false;
      } else if (mode === 'normal' && path === 'canSnippet') {
        return false;
      }

      if (path) {
        return get(permissions, path, defaultValue);
      }

      return permissions;
    },
    [componentDefinitions, baseElementId, mode, designs]
  ) as BuilderContextValue['builderElementPermissions'];

  const setSelected = useCallback(
    (elementId?: string, iframeDOM?: HTMLIFrameElement | null, force = false) => {
      setElementSelected(state => {
        if (force) {
          return elementId;
        }

        if ((!state && !elementId) || (elementId && state === elementId)) {
          return state;
        }

        const element = elementId ? getElement(elementId) : undefined;
        if (!elementId || !element) {
          return undefined;
        }

        if (elementId) {
          const canSelect = builderElementPermissions(element, 'canSelect');
          if (!canSelect) {
            return state;
          }
        }

        if (elementId && iframeDOM) {
          const elementDOM: HTMLElement | undefined | null = iframeDOM.contentWindow?.document.querySelector(
            `[data-id="${elementId}"]`
          );
          if (elementDOM && !isInViewport(elementDOM) && elementDOM.offsetParent) {
            const { offsetParent, offsetTop } = elementDOM;
            offsetParent.scrollTop = offsetTop;
          }
        }

        return elementId;
      });
    },
    [builderElementPermissions, getElement, setElementSelected]
  );

  const setHovered = useCallback(
    (elementId?: string) => {
      setElementHovered(state => {
        if (
          (!state && !elementId) ||
          (elementId && state === elementId) ||
          (elementId && !getElement(elementId, undefined))
        ) {
          return state;
        }

        return elementId;
      });
    },
    [getElement, setElementHovered]
  );

  const builderSetBaseContext = useCallback(
    (id?: string) => {
      if (!id) {
        id = baseElementIdProp;
      }

      const element = getElement(id, undefined);
      if (!element) {
        return;
      }

      onBaseElementChange?.(id);
      setBaseContext(state => {
        setHovered(undefined);
        if (state.baseElementId === id) {
          return state;
        }

        if (!isInRoot(getElement(), getElementSelected(), element.id)) {
          setSelected(undefined);
        }

        return { baseElementId: id };
      });
    },
    [getElement, getElementSelected, onBaseElementChange, setBaseContext, baseElementIdProp, setHovered, setSelected]
  );

  const isDragAllowed = useCallback(
    (element?: Element, parentElement?: Element, dataType?: string, dropPosition?: DropPosition) => {
      if (!element) {
        return true;
      }

      let { itemsAllowed, itemsNotAllowed } = builderElementPermissions(element);
      if (parentElement && dropPosition !== 'inside') {
        ({ itemsAllowed, itemsNotAllowed } = builderElementPermissions(parentElement));
      }

      if (itemsAllowed && itemsAllowed.length > 0 && dataType && !itemsAllowed.includes(dataType)) {
        return false;
      }

      if (itemsNotAllowed && dataType && itemsNotAllowed.includes(dataType)) {
        return false;
      }

      return true;
    },
    [builderElementPermissions]
  );

  const drop = useCallback(
    (
      type: string,
      data:
        | { elements: Record<string, Element>; baseElement?: Element; style: Style; variables: Schema['variables'] }
        | { id?: string; element: Element }
        | { id?: string; parentId: string; element: Element },
      dropPosition: DropPosition,
      toElementId: string,
      rootId?: string
    ) => {
      const toElement = getElement(toElementId, undefined);
      if (!toElement) {
        return false;
      }

      const toParentId = get(toElement, 'definition.parentId');
      const toParentElement = toParentId ? getElement(toParentId) : undefined;
      if (!type) {
        return false;
      }

      const typeArr = type.split('##');
      if (typeArr.length !== 2 || (typeArr[0] !== 'add' && typeArr[0] !== 'move')) {
        return false;
      }

      if (dropPosition === 'inside' && !holdsChildren(toElement, componentDefinitions.current)) {
        return false;
      }

      if (typeArr[1] === 'plitzi-snippet') {
        const dataParsed = data as {
          elements: Record<string, Element>;
          baseElement?: Element;
          style: Style;
          variables: Schema['variables'];
        };

        // A snippet is held to what any element dropped there is: the types the place takes, and those it does not.
        if (
          !dataParsed.baseElement ||
          !isDragAllowed(toElement, toParentElement, dataParsed.baseElement.definition.type, dropPosition)
        ) {
          return false;
        }

        // The payload is a throwaway copy of the snippet document, so nothing here has to be detached from an
        // original — the names it brought are kept, and `schemaAddSnippet` renames only the ones this space already
        // holds (`fitSnippet`). Re-cloning first would have renamed all of them and thrown the authored names away.
        const baseElement = {
          ...pick(dataParsed.baseElement, ['id', 'attributes', 'definition']),
          definition: {
            ...dataParsed.baseElement.definition,
            rootId: baseElementId,
            parentId: dropPosition === 'inside' ? toElementId : toParentId
          }
        };
        const elements = Object.fromEntries(
          Object.values(dataParsed.elements).map((el: Element) => [
            el.id,
            { ...el, definition: { ...el.definition, rootId: baseElementId } }
          ])
        );

        builderHandler(
          'schemaAddSnippet',
          toElementId,
          baseElement,
          dropPosition,
          elements,
          dataParsed.style,
          dataParsed.variables
        );

        return true;
      }

      if (typeArr[1]) {
        try {
          const dataParsed = data as {
            id: string;
            element: Element;
            variables?: string[];
          };

          const type = get(dataParsed, 'element.definition.type', '');
          if (!type) {
            return false;
          }

          if (
            !isDragAllowed(toElement, toParentElement, type, dropPosition) ||
            (dataParsed.id === toElement.id && dropPosition === 'inside')
          ) {
            return false;
          }

          if (typeArr[0] === 'move') {
            const fromParentId = get(dataParsed.element, 'definition.parentId');
            builderHandler('schemaMoveElement', fromParentId, toElementId, dataParsed.id, dropPosition);
            setHovered(undefined);
          } else if ((typeArr[0] as string) === 'add') {
            // The name is minted here, against the document being dropped into — not by whatever started the drag,
            // which has no idea what this space already holds.
            const mintId = makeIdMinter(getSchema());
            const element = {
              ...pick(dataParsed.element, ['attributes', 'definition']),
              id: mintId(type),
              definition: { ...dataParsed.element.definition, rootId }
            };
            // The first button of a form is what sends it: `button`, its own default, did nothing in one.
            if (type === 'button' && formWithoutSubmit(getSchema('flat'), toElementId)) {
              element.attributes = { ...element.attributes, subType: 'submit' };
            }

            const initialItems = get(componentDefinitions.current, `${type}.initialItems`, undefined);
            let itemsToAdd: ReturnType<typeof getInitialItems> = { directItems: {}, items: {} };
            if (initialItems && initialItems.length > 0) {
              itemsToAdd = getInitialItems(
                element.id,
                initialItems,
                componentDefinitions.current,
                mintId,
                baseElementId
              );
              set(element, 'definition.items', Object.keys(itemsToAdd.directItems));
            }

            builderHandler(
              'schemaAddElement',
              toElementId,
              pick(element, ['id', 'attributes', 'definition']),
              dropPosition,
              itemsToAdd.items,
              get(dataParsed, 'variables', [])
            );
            setSelected(element.id, undefined, true);
          }

          return true;
        } catch {
          return false;
        }
      }

      return false;
    },
    [getElement, getSchema, baseElementId, builderHandler, setHovered, componentDefinitions, setSelected, isDragAllowed]
  );

  const elementAsSnippet = useCallback<BuilderContextValue['elementAsSnippet']>(
    async ({ cdnIdentifier, bucketIdentifier }, { name, description }, element) => {
      const { elements, elementsStyle, variables } = FlatMap.flatAsSnippet(getSchema(), getStyle(), element.id);
      if (!elements.item) {
        return { saved: false, reason: `"${element.definition.label}" is no longer on the page.` };
      }

      const snippet: Snippet = {
        definition: { name, description, baseElementId: elements.item.id },
        schema: { flat: elements.acum, variables },
        style: { ...elementsStyle, cache: generateCache(elementsStyle) }
      };

      return uploadSnippet({ cdnIdentifier, bucketIdentifier }, snippet);
    },
    [getSchema, getStyle, uploadSnippet]
  );

  const setVisibility = useCallback(
    (elementId: string, visibility: boolean) => {
      const element = getElement(elementId, undefined);
      if (!element) {
        return;
      }

      builderHandler(
        'schemaUpdateElement',
        produce(element, draft => {
          set(draft, 'definition.initialState.visibility', visibility);
        })
      );
    },
    [getElement, builderHandler]
  );

  const getBaseElement = useCallback(
    (otherBaseElementId?: string) => {
      if (!baseElementId && !baseElementId) {
        return undefined;
      }

      const element = getElement(otherBaseElementId ?? baseElementId, undefined);
      if (!element) {
        return undefined;
      }

      const {
        definition: { type, items }
      } = element;
      if (!items) {
        return undefined;
      }

      return { data: element, Plugin: getComponent(type) };
    },
    [baseElementId, getComponent, getElement]
  );

  const updateElement = useCallback(
    (
      elementId: string,
      attributeKey: string,
      attributeValue: unknown,
      category: 'attributes' | 'definition' = 'attributes'
    ) => {
      if (!elementId) {
        return;
      }

      const element = getElement(elementId, undefined);
      if (!element || elementId !== getElementSelected()) {
        return;
      }

      builderHandler('schemaUpdateElement', {
        ...element,
        [category]: { ...element[category], [attributeKey]: attributeValue }
      });
    },
    [builderHandler, getElement, getElementSelected]
  );

  useCollaboratorElements({ rootId: baseElementId, elementHovered, elementSelected });

  useEffect(() => {
    if (baseElementId) {
      setHovered(undefined);
      // A selection inside the root being opened is where the author was going, not a leftover from where they were:
      // the element search selects in the same tick it asks for the page, and this effect only runs after the route
      // has changed. Clearing it unconditionally dropped every cross-page result on arrival.
      if (!isInRoot(getElement(), getElementSelected(), baseElementId)) {
        setSelected(undefined);
      }

      if (baseContext.baseElementId !== baseElementId && mode !== 'normal') {
        builderSetBaseContext(baseElementId);
      }
    }
    // A root opened, once: what it reads — the selection, the base context it may set — is read as it is then. With
    // them as dependencies, the base context it sets would run it again, and a selection made inside the new root
    // would clear the hover it was given.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseElementId, mode]);

  useBuilderStoreSync(
    ['elementHovered', 'setHovered', 'elementSelected', 'setSelected'],
    [elementHovered, () => setHovered, elementSelected, () => setSelected]
  );

  const events = useMemo<Record<string, EventBridgeCallback>>(
    () => ({ builderSetBaseContext, builderSetSelected: setSelected, builderSetHovered: setHovered }),
    [builderSetBaseContext, setSelected, setHovered]
  );
  useEventBridge('builder', events);

  const builderValue = useMemo(
    () => ({
      mode,
      schemaName,
      setMultiPagesMode,
      multiPagesMode,
      hasMultiPages: pages.length > 1 && mode === 'normal',
      baseContext,
      baseElementIdOriginal: baseElementIdProp,
      builderSetBaseContext,
      builderElementPermissions,
      readOnly,
      builderHandler,
      updateElement,
      elementAsSnippet,
      builderGetBaseElement: getBaseElement,
      builderDropElement: drop,
      builderSetElementVisibility: setVisibility
    }),
    [
      mode,
      schemaName,
      multiPagesMode,
      pages.length,
      baseContext,
      baseElementIdProp,
      builderSetBaseContext,
      builderElementPermissions,
      readOnly,
      builderHandler,
      updateElement,
      elementAsSnippet,
      getBaseElement,
      drop,
      setVisibility
    ]
  );

  return <BuilderContext value={builderValue}>{children}</BuilderContext>;
};

export default BuilderProvider;

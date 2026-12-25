import useReducerWithMiddleware from '@plitzi/plitzi-ui/hooks/useReducerWithMiddleware';
import useValueMemo from '@plitzi/plitzi-ui/hooks/useValueMemo';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import { useMemo, useCallback, use, useEffect } from 'react';

import { EventBridgeContext, useEventBridge } from '@plitzi/sdk-event-bridge';
import { flatMapOf, fitSnippet, SchemaReducer, SchemaActions } from '@plitzi/sdk-schema';
import { get, pick } from '@plitzi/sdk-shared/helpers';
import { schemaFromWire } from '@plitzi/sdk-shared/network';
import { NetworkInternalContext } from '@plitzi/sdk-shared/network/react';
import { EMPTY_SCHEMA, settingPermission } from '@plitzi/sdk-shared/schema';
import { SchemaContext } from '@plitzi/sdk-shared/schema/react';
import { useBuilderStore, useBuilderStoreGetter, useBuilderStoreSync } from '@plitzi/sdk-shared/store';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import { queueHears } from '@pmodules/Queue/helpers';
import QueueContext from '@pmodules/Queue/QueueContext';
import { useSpaceAccess } from '@pmodules/Space/hooks/useSpaceEntitlements';
import UndoableContext from '@pmodules/Undoable/UndoableContext';

import useKeptAddresses from './hooks/useKeptAddresses';
import useReplayedDispatch from './hooks/useReplayedDispatch';

import type {
  DropPosition,
  Element,
  PageFolder,
  Schema,
  SchemaFlag,
  SchemaRaw,
  SchemaVariable,
  SpaceComponent,
  SpaceComponentDeclaration,
  SnippetStyle
} from '@plitzi/sdk-shared';
import type { SchemaSettingValue } from '@plitzi/sdk-shared/schema';
import type { ReactNode } from 'react';

export type SchemaContextProviderProps = {
  children?: ReactNode;
  schema?: Schema;
  includeSubscriptions?: boolean;
};

const SchemaContextProvider = ({
  children,
  schema: schemaProp,
  includeSubscriptions = true
}: SchemaContextProviderProps) => {
  const internalData = use(NetworkInternalContext);
  const { eventBridge } = use(EventBridgeContext);
  const schemaPropMemo = useMemo<Schema>(
    () => ({ ...EMPTY_SCHEMA.schema, ...(schemaProp ? schemaProp : internalData.schema) }),
    [schemaProp, internalData.schema]
  );
  const { enqueueSchema } = use(QueueContext);
  const { undoableSchema } = use(UndoableContext);
  // The history middleware is deliberately unfiltered: it has to SEE another session's edit to know its snapshots
  // are stale (it drops them). The queue hears it too, and never sends it: a refused edit is taken out from under it.
  const [schema, dispatchToReducer] = useReducerWithMiddleware(SchemaReducer, schemaPropMemo, [
    { middleware: undoableSchema },
    {
      middleware: enqueueSchema,
      filterCallback: queueHears
    }
  ]);
  // An agent's change played on the canvas, and every other change put on once that play is ended.
  const { dispatchSchema: dispatchReplayed, playAgentChange } = useReplayedDispatch(dispatchToReducer);
  // What moves a page keeps its old address leading to it.
  const dispatchSchema = useKeptAddresses(dispatchReplayed);
  const { mutate, subscriptionManager } = useBuilderNetwork();
  useBuilderStoreSync('schema', schema);
  const getSchema = useBuilderStoreGetter('schema');
  const getStyle = useBuilderStoreGetter('style');
  const [[elementSelected, setSelectedElement]] = useBuilderStore(['elementSelected', 'setSelected']);

  const pageDefinitions = useValueMemo(
    pick(get(schema, 'flat', {} as Record<string, Element>), get(schema, 'pages', [])),
    'soft'
  );
  useBuilderStoreSync('pageDefinitions', pageDefinitions);

  const schemaUpdate = useCallback(
    (newSchema: SchemaRaw, fromSubscriptions = false) =>
      dispatchSchema({
        type: SchemaActions.SCHEMA_UPDATE,
        schema: schemaFromWire(newSchema),
        fromSubscriptions
      }),
    [dispatchSchema]
  );

  // Elements

  const schemaAddElement = useCallback(
    (
      to: string,
      data: Element,
      dropPosition: DropPosition = 'inside',
      initialItems: Record<string, Element> = {},
      variables: SchemaVariable[] = [],
      fromSubscriptions = false
    ) => {
      dispatchSchema({
        type: SchemaActions.SCHEMA_ADD_ELEMENT,
        to,
        data,
        dropPosition,
        initialItems,
        variables,
        fromSubscriptions
      });
    },
    [dispatchSchema]
  );

  const schemaUpdateElement = useCallback(
    (element: Element, fromSubscriptions = false) =>
      dispatchSchema({ type: SchemaActions.SCHEMA_UPDATE_ELEMENT, element, fromSubscriptions }),
    [dispatchSchema]
  );

  const schemaRenameElement = useCallback(
    (elementId: string, id: string, fromSubscriptions = false) => {
      dispatchSchema({ type: SchemaActions.SCHEMA_RENAME_ELEMENT, elementId, id, fromSubscriptions });
      // The selection is held by name like everything else, so it has to move with the rename — otherwise the
      // element tools point at a name the document no longer holds and the panel empties. Here rather than at the
      // two places a person renames from, because a rename can also arrive from another collaborator on an
      // element this session has selected.
      if (elementSelected === elementId) {
        // `force`: the dispatch above has not landed in the store yet, so the unforced path would look the new
        // name up, find nothing, and clear the selection instead of moving it.
        setSelectedElement(id, undefined, true);
      }
    },
    [dispatchSchema, elementSelected, setSelectedElement]
  );

  const schemaUpdateElements = useCallback(
    (elements: Element[], fromSubscriptions = false) =>
      dispatchSchema({ type: SchemaActions.SCHEMA_UPDATE_ELEMENTS, elements, fromSubscriptions }),
    [dispatchSchema]
  );

  const schemaMoveElement = useCallback(
    (from: string, to: string, elementId: string, dropPosition: DropPosition = 'inside', fromSubscriptions = false) =>
      dispatchSchema({ type: SchemaActions.SCHEMA_MOVE_ELEMENT, from, to, elementId, dropPosition, fromSubscriptions }),
    [dispatchSchema]
  );

  const schemaCloneElement = useCallback(
    (elementId: string, targetId?: string, fromSubscriptions = false) => {
      // Cloned in the tree the element is in — a page's or a component's — with names free across all of them.
      const elements = flatMapOf(getSchema(), elementId)?.cloneElements(elementId, targetId);
      if (!elements?.item) {
        return;
      }

      if (elements.acum[elements.item.id] as Element | undefined) {
        Reflect.deleteProperty(elements.acum, elements.item.id);
      }

      dispatchSchema({
        type: SchemaActions.SCHEMA_ADD_ELEMENT,
        // Beside the original, where a copy is looked for — not at the end of what holds it.
        to: targetId ?? elementId,
        data: elements.item,
        dropPosition: targetId ? 'inside' : 'bottom',
        initialItems: elements.acum,
        fromSubscriptions
      });
      if (!fromSubscriptions) {
        // Forced: the copy has not landed in the store yet, and looked up it would not be there.
        setSelectedElement(elements.item.id, undefined, true);
      }
    },
    [dispatchSchema, getSchema, setSelectedElement]
  );

  const schemaRemoveElement = useCallback(
    (elementId: string, fromSubscriptions = false) =>
      dispatchSchema({ type: SchemaActions.SCHEMA_REMOVE_ELEMENT, elementId, fromSubscriptions }),
    [dispatchSchema]
  );

  // Components

  const schemaAddComponent = useCallback(
    (
      component: SpaceComponent,
      from?: { elementId: Element['id']; instanceId: Element['id'] },
      fromSubscriptions = false
    ) => dispatchSchema({ type: SchemaActions.SCHEMA_ADD_COMPONENT, component, from, fromSubscriptions }),
    [dispatchSchema]
  );

  const schemaUpdateComponent = useCallback(
    (componentId: SpaceComponent['id'], declaration: SpaceComponentDeclaration, fromSubscriptions = false) =>
      dispatchSchema({ type: SchemaActions.SCHEMA_UPDATE_COMPONENT, componentId, declaration, fromSubscriptions }),
    [dispatchSchema]
  );

  const schemaRemoveComponent = useCallback(
    (componentId: SpaceComponent['id'], fromSubscriptions = false) =>
      dispatchSchema({ type: SchemaActions.SCHEMA_REMOVE_COMPONENT, componentId, fromSubscriptions }),
    [dispatchSchema]
  );

  const schemaDetachInstance = useCallback(
    (instanceId: Element['id'], fromSubscriptions = false) =>
      dispatchSchema({ type: SchemaActions.SCHEMA_DETACH_INSTANCE, instanceId, fromSubscriptions }),
    [dispatchSchema]
  );

  // Pages

  const schemaAddPage = useCallback(
    async (page: Element, fromSubscriptions = false, initialItems?: Element[]) => {
      // Added by somebody else, and kept already: asked for again, the server would refuse it or add another.
      if (fromSubscriptions) {
        dispatchSchema({ type: SchemaActions.SCHEMA_ADD_PAGE, page, initialItems, fromSubscriptions });

        return;
      }

      const response = await mutate('SpaceAddPage', page);
      if (response.result) {
        const { initialItems: held, ...added } = response.result;
        dispatchSchema({ type: SchemaActions.SCHEMA_ADD_PAGE, page: added, initialItems: held ?? undefined });
      }
    },
    [dispatchSchema, mutate]
  );

  const schemaHomePage = useCallback(
    (pageId: string, fromSubscriptions = false) =>
      dispatchSchema({ type: SchemaActions.SCHEMA_HOME_PAGE, pageId, fromSubscriptions }),
    [dispatchSchema]
  );

  const schemaUpdatePage = useCallback(
    (page: Element, fromSubscriptions = false) =>
      dispatchSchema({ type: SchemaActions.SCHEMA_UPDATE_PAGE, page, fromSubscriptions }),
    [dispatchSchema]
  );

  const schemaRemovePage = useCallback(
    (pageId: string, fromSubscriptions = false) =>
      dispatchSchema({ type: SchemaActions.SCHEMA_REMOVE_PAGE, pageId, fromSubscriptions }),
    [dispatchSchema]
  );

  // Page Folders

  const schemaAddPageFolder = useCallback(
    async (pageFolder: PageFolder, fromSubscriptions = false) => {
      // Its id is the server's, given once: asked for again, two builders added folders to each other without end.
      if (fromSubscriptions) {
        dispatchSchema({ type: SchemaActions.SCHEMA_ADD_PAGE_FOLDER, pageFolder, fromSubscriptions });

        return;
      }

      const response = await mutate('SpaceAddPageFolder', pageFolder);
      if (response.result) {
        dispatchSchema({ type: SchemaActions.SCHEMA_ADD_PAGE_FOLDER, pageFolder: response.result });
      }
    },
    [dispatchSchema, mutate]
  );

  const schemaUpdatePageFolder = useCallback(
    (pageFolder: PageFolder, fromSubscriptions = false) =>
      dispatchSchema({ type: SchemaActions.SCHEMA_UPDATE_PAGE_FOLDER, pageFolder, fromSubscriptions }),
    [dispatchSchema]
  );

  const schemaRemovePageFolder = useCallback(
    (pageFolderId: string, fromSubscriptions = false) =>
      dispatchSchema({ type: SchemaActions.SCHEMA_REMOVE_PAGE_FOLDER, pageFolderId, fromSubscriptions }),
    [dispatchSchema]
  );

  // Variables

  const schemaAddVariable = useCallback(
    (variable: SchemaVariable, fromSubscriptions = false) => {
      dispatchSchema({ type: SchemaActions.SCHEMA_ADD_VARIABLE, variable, fromSubscriptions });
    },
    [dispatchSchema]
  );

  const schemaUpdateVariable = useCallback(
    (variable: SchemaVariable, fromSubscriptions = false) =>
      dispatchSchema({ type: SchemaActions.SCHEMA_UPDATE_VARIABLE, variable, fromSubscriptions }),
    [dispatchSchema]
  );

  const schemaRemoveVariable = useCallback(
    (name: string, fromSubscriptions = false) =>
      dispatchSchema({ type: SchemaActions.SCHEMA_REMOVE_VARIABLE, name, fromSubscriptions }),
    [dispatchSchema]
  );

  // Flags

  const schemaSetFlag = useCallback(
    (name: string, flag: SchemaFlag, fromSubscriptions = false) =>
      dispatchSchema({ type: SchemaActions.SCHEMA_SET_FLAG, name, flag, fromSubscriptions }),
    [dispatchSchema]
  );

  const schemaRemoveFlag = useCallback(
    (name: string, fromSubscriptions = false) =>
      dispatchSchema({ type: SchemaActions.SCHEMA_REMOVE_FLAG, name, fromSubscriptions }),
    [dispatchSchema]
  );

  // Others

  const schemaAddSnippet = useCallback(
    (
      to: string,
      data: Element,
      dropPosition: DropPosition = 'inside',
      initialItems: Record<string, Element> = {},
      style?: SnippetStyle,
      variables: SchemaVariable[] = [],
      fromSubscriptions = false
    ) => {
      // Named here, once, for the editor, the server and every collaborator alike; a broadcast already carries the
      // names the server took, and is inserted under them.
      const fitted = fromSubscriptions
        ? { data, initialItems, style }
        : fitSnippet({ schema: getSchema(), style: getStyle() }, { data, initialItems, style });
      // Before the elements, so an undo takes them out first and their classes after, never leaving them unstyled.
      if (fitted.style) {
        void eventBridge.emit('main', 'styleAddSnippet', fitted.style, fromSubscriptions);
      }

      dispatchSchema({
        type: SchemaActions.SCHEMA_ADD_SNIPPET,
        to,
        data: fitted.data,
        dropPosition,
        initialItems: fitted.initialItems,
        variables,
        style: fitted.style,
        fromSubscriptions
      });
    },
    [dispatchSchema, eventBridge, getSchema, getStyle]
  );

  const schemaUpdateSettings = useCallback(
    (value: SchemaSettingValue, path: string = '', fromSubscriptions = false) =>
      dispatchSchema({ type: SchemaActions.SCHEMA_UPDATE_SETTINGS, value, path, fromSubscriptions }),
    [dispatchSchema]
  );

  useEffect(() => {
    if (!includeSubscriptions) {
      return undefined;
    }

    // Pages
    subscriptionManager.subscribe(
      'SPACE_ADD_PAGE',
      ({ page, initialItems }) => void schemaAddPage(page, true, initialItems)
    );
    subscriptionManager.subscribe('SPACE_SET_HOME_PAGE', ({ page }) => schemaHomePage(page.id, true));
    subscriptionManager.subscribe('SPACE_UPDATE_PAGE', ({ page }) => schemaUpdatePage(page, true));
    subscriptionManager.subscribe('SPACE_REMOVE_PAGE', ({ pageId }) => schemaRemovePage(pageId, true));

    // Page Folders
    subscriptionManager.subscribe('SPACE_ADD_PAGE_FOLDER', ({ pageFolder }) => {
      void schemaAddPageFolder(pageFolder, true);
    });
    subscriptionManager.subscribe('SPACE_UPDATE_PAGE_FOLDER', ({ pageFolder }) =>
      schemaUpdatePageFolder(pageFolder, true)
    );
    subscriptionManager.subscribe('SPACE_REMOVE_PAGE_FOLDER', ({ pageFolderId }) =>
      schemaRemovePageFolder(pageFolderId, true)
    );

    // Variables
    subscriptionManager.subscribe('SPACE_ADD_VARIABLE', ({ variable }) => schemaAddVariable(variable, true));
    subscriptionManager.subscribe('SPACE_UPDATE_VARIABLE', ({ variable }) => schemaUpdateVariable(variable, true));
    subscriptionManager.subscribe('SPACE_REMOVE_VARIABLE', ({ name }) => schemaRemoveVariable(name, true));

    // Flags
    subscriptionManager.subscribe('SPACE_SET_FLAG', ({ name, flag }) => schemaSetFlag(name, flag, true));
    subscriptionManager.subscribe('SPACE_REMOVE_FLAG', ({ name }) => schemaRemoveFlag(name, true));

    // Elements
    subscriptionManager.subscribe(
      'SPACE_ADD_ELEMENT',
      ({ element, to, dropPosition, initialItems = [], variables = [] }) =>
        schemaAddElement(
          to,
          element,
          dropPosition,
          initialItems.reduce((acum, item) => ({ ...acum, [item.id]: item }), {}),
          variables,
          true
        )
    );
    subscriptionManager.subscribe('SPACE_UPDATE_ELEMENT', ({ element }) => schemaUpdateElement(element, true));
    subscriptionManager.subscribe('SPACE_UPDATE_ELEMENTS', ({ elements }) => schemaUpdateElements(elements, true));
    // Replayed rather than applied from a payload of elements: repointing a name is a pure pass over the document,
    // and this connection holds the same document the writer did.
    subscriptionManager.subscribe('SPACE_RENAME_ELEMENT', ({ elementId, id }) =>
      schemaRenameElement(elementId, id, true)
    );
    subscriptionManager.subscribe('SPACE_REMOVE_ELEMENT', ({ elementId }) => schemaRemoveElement(elementId, true));
    subscriptionManager.subscribe('SPACE_MOVE_ELEMENT', ({ from, to, elementId, dropPosition }) =>
      schemaMoveElement(from, to, elementId, dropPosition, true)
    );

    // Components — replayed as the call that made them, like a rename: this connection holds the same document.
    subscriptionManager.subscribe('SPACE_ADD_COMPONENT', ({ component, from }) =>
      schemaAddComponent(component, from, true)
    );
    subscriptionManager.subscribe('SPACE_UPDATE_COMPONENT', ({ componentId, declaration }) =>
      schemaUpdateComponent(componentId, declaration, true)
    );
    subscriptionManager.subscribe('SPACE_REMOVE_COMPONENT', ({ componentId }) =>
      schemaRemoveComponent(componentId, true)
    );
    subscriptionManager.subscribe('SPACE_DETACH_INSTANCE', ({ instanceId }) => schemaDetachInstance(instanceId, true));

    // Others
    subscriptionManager.subscribe('SPACE_UPDATED', ({ schema, by }) =>
      by ? playAgentChange(by.instanceId, schemaFromWire(schema)) : schemaUpdate(schema, true)
    );
    subscriptionManager.subscribe('SPACE_UPDATE_SETTINGS', ({ value, path }) =>
      schemaUpdateSettings(value, path, true)
    );
    subscriptionManager.subscribe(
      'SPACE_ADD_SNIPPET',
      ({ element, style, to, dropPosition, initialItems = [], variables = [] }) =>
        schemaAddSnippet(
          to,
          element,
          dropPosition,
          initialItems.reduce((acum, item) => ({ ...acum, [item.id]: item }), {}),
          style,
          variables,
          true
        )
    );

    // The cleanup names the events and clears every listener on them: this effect owns them all, and the
    // flag says so out loud rather than leaving it to whichever handler happened to register last.
    return () =>
      subscriptionManager.unsubscribe(
        [
          'SPACE_ADD_PAGE',
          'SPACE_SET_HOME_PAGE',
          'SPACE_UPDATE_PAGE',
          'SPACE_REMOVE_PAGE',
          'SPACE_ADD_PAGE_FOLDER',
          'SPACE_UPDATE_PAGE_FOLDER',
          'SPACE_REMOVE_PAGE_FOLDER',
          'SPACE_ADD_VARIABLE',
          'SPACE_UPDATE_VARIABLE',
          'SPACE_REMOVE_VARIABLE',
          'SPACE_SET_FLAG',
          'SPACE_REMOVE_FLAG',
          'SPACE_ADD_ELEMENT',
          'SPACE_UPDATE_ELEMENT',
          'SPACE_UPDATE_ELEMENTS',
          'SPACE_RENAME_ELEMENT',
          'SPACE_REMOVE_ELEMENT',
          'SPACE_MOVE_ELEMENT',
          'SPACE_ADD_COMPONENT',
          'SPACE_UPDATE_COMPONENT',
          'SPACE_REMOVE_COMPONENT',
          'SPACE_DETACH_INSTANCE',
          'SPACE_UPDATED',
          'SPACE_UPDATE_SETTINGS',
          'SPACE_ADD_SNIPPET'
        ],
        true
      );
  }, [
    subscriptionManager,
    includeSubscriptions,
    schemaAddPage,
    schemaHomePage,
    schemaUpdatePage,
    schemaRemovePage,
    schemaAddPageFolder,
    schemaUpdatePageFolder,
    schemaRemovePageFolder,
    schemaAddVariable,
    schemaUpdateVariable,
    schemaRemoveVariable,
    schemaSetFlag,
    schemaRemoveFlag,
    schemaUpdateSettings,
    schemaAddElement,
    schemaUpdateElement,
    schemaRenameElement,
    schemaUpdateElements,
    schemaRemoveElement,
    schemaMoveElement,
    schemaUpdate,
    playAgentChange,
    schemaAddSnippet,
    schemaAddComponent,
    schemaUpdateComponent,
    schemaRemoveComponent,
    schemaDetachInstance
  ]);

  /**
   * What a role may do, held to before anything is sent: an edit of an element's or a page's content asks
   * the content, the rest the design. A shortcut, the context menu, the tree, the pages panel — every way in reaches
   * the schema through these events, so one guard says it once, in the role's words, instead of a server refusal.
   * Remote changes arrive by the subscription, never through here.
   */
  const { access, may } = useSpaceAccess();
  const { addToast } = useToast();
  const refuse = useCallback(
    (permission: string) =>
      addToast(
        `${access?.label ?? 'Your role'} on this space does not ${permission === 'spaceContent' ? 'edit its content' : 'change its design'}.`,
        { appeareance: 'warning', autoDismiss: true }
      ),
    [access?.label, addToast]
  );
  // Each handler keeps its own shape: one answered at once, or one that is waited for.
  const allowed = useCallback(
    <A extends unknown[]>(permission: string, handler: (...args: A) => void) =>
      (...args: A): void => {
        if (!may(permission)) {
          refuse(permission);

          return;
        }

        handler(...args);
      },
    [may, refuse]
  );
  const allowedAsync = useCallback(
    <A extends unknown[]>(permission: string, handler: (...args: A) => void | Promise<void>) =>
      async (...args: A): Promise<void> => {
        if (!may(permission)) {
          refuse(permission);

          return;
        }

        await handler(...args);
      },
    [may, refuse]
  );

  // When type = 'main'
  const mainEvents = useMemo(
    () => ({
      schemaAddPage: allowedAsync('spaceUpdate', schemaAddPage),
      schemaHomePage: allowed('spaceUpdate', schemaHomePage),
      schemaUpdatePage: allowed('spaceContent', schemaUpdatePage),
      schemaRemovePage: allowed('spaceUpdate', schemaRemovePage),
      schemaAddPageFolder: allowedAsync('spaceUpdate', schemaAddPageFolder),
      schemaUpdatePageFolder: allowed('spaceUpdate', schemaUpdatePageFolder),
      schemaRemovePageFolder: allowed('spaceUpdate', schemaRemovePageFolder),
      schemaAddVariable: allowed('spaceUpdate', schemaAddVariable),
      schemaUpdateVariable: allowed('spaceUpdate', schemaUpdateVariable),
      schemaRemoveVariable: allowed('spaceUpdate', schemaRemoveVariable),
      schemaSetFlag: allowed('spaceUpdate', schemaSetFlag),
      schemaRemoveFlag: allowed('spaceUpdate', schemaRemoveFlag),
      schemaUpdateSettings: (value: SchemaSettingValue, path: string = '', fromSubscriptions = false) =>
        allowed(settingPermission(path), schemaUpdateSettings)(value, path, fromSubscriptions)
    }),
    [
      allowed,
      allowedAsync,
      schemaAddPage,
      schemaHomePage,
      schemaUpdatePage,
      schemaRemovePage,
      schemaAddPageFolder,
      schemaUpdatePageFolder,
      schemaRemovePageFolder,
      schemaAddVariable,
      schemaUpdateVariable,
      schemaRemoveVariable,
      schemaSetFlag,
      schemaRemoveFlag,
      schemaUpdateSettings
    ]
  );

  useEventBridge('main', mainEvents, undefined, undefined);
  // End When type = 'main'

  const events = useMemo(
    () => ({
      schemaUpdate: allowed('spaceUpdate', schemaUpdate),
      schemaAddElement: allowed('spaceUpdate', schemaAddElement),
      schemaUpdateElement: allowed('spaceContent', schemaUpdateElement),
      schemaRenameElement: allowed('spaceUpdate', schemaRenameElement),
      schemaUpdateElements: allowed('spaceContent', schemaUpdateElements),
      schemaMoveElement: allowed('spaceUpdate', schemaMoveElement),
      schemaCloneElement: allowed('spaceUpdate', schemaCloneElement),
      schemaRemoveElement: allowed('spaceUpdate', schemaRemoveElement),
      schemaAddSnippet: allowed('spaceUpdate', schemaAddSnippet),
      schemaAddComponent: allowed('spaceUpdate', schemaAddComponent),
      schemaUpdateComponent: allowed('spaceUpdate', schemaUpdateComponent),
      schemaRemoveComponent: allowed('spaceUpdate', schemaRemoveComponent),
      schemaDetachInstance: allowed('spaceUpdate', schemaDetachInstance)
    }),
    [
      allowed,
      schemaUpdate,
      schemaAddElement,
      schemaUpdateElement,
      schemaRenameElement,
      schemaUpdateElements,
      schemaMoveElement,
      schemaCloneElement,
      schemaRemoveElement,
      schemaAddSnippet,
      schemaAddComponent,
      schemaUpdateComponent,
      schemaRemoveComponent,
      schemaDetachInstance
    ]
  );

  useEventBridge('main', events);

  const valueMemo = useMemo(
    () => ({
      dispatchSchema,
      ...events,
      ...mainEvents,
      schemaCloneElement: allowed('spaceUpdate', schemaCloneElement)
    }),
    [dispatchSchema, events, mainEvents, allowed, schemaCloneElement]
  );

  return <SchemaContext value={valueMemo}>{children}</SchemaContext>;
};

export default SchemaContextProvider;

import { cloneDeep } from '@plitzi/plitzi-ui/helpers';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import { useCallback, useRef } from 'react';

import { SchemaActions, SchemaReducer } from '@plitzi/sdk-schema';
import { isUserEdit } from '@plitzi/sdk-shared/helpers';
import { keepAddresses, pageAddresses, redirectsSetting, withoutRedirect } from '@plitzi/sdk-shared/navigation';
import { useBuilderStoreGetter } from '@plitzi/sdk-shared/store';
import useWorkingBranch from '@pmodules/Branches/useWorkingBranch';

import MovedAddressNotice from '../components/MovedAddressNotice';

import type { SchemaReducerActions } from '@plitzi/sdk-schema';
import type { Schema, SpaceRedirect } from '@plitzi/sdk-shared';

/** Long enough to read where the address leads now and to answer it. */
const NOTICE_MS = 10_000;

/** Whether a change may give a page another address: its own, its folder's, or the home's. */
const movesPages = (action: SchemaReducerActions): boolean => {
  switch (action.type) {
    case SchemaActions.SCHEMA_UPDATE_ELEMENT:
      return action.element.definition.type === 'page';
    case SchemaActions.SCHEMA_UPDATE_ELEMENTS:
      return action.elements.some(element => element.definition.type === 'page');
    case SchemaActions.SCHEMA_UPDATE_PAGE:
    case SchemaActions.SCHEMA_HOME_PAGE:
    case SchemaActions.SCHEMA_UPDATE_PAGE_FOLDER:
    case SchemaActions.SCHEMA_REMOVE_PAGE_FOLDER:
      return true;
    default:
      return false;
  }
};

/**
 * The document's changes, with the old address of every page one moves kept leading to it (`settings.redirects`) in the
 * same gesture, so one undo takes both back — and said, with the way to have none. Only for what is done here: another
 * person's change, or an agent's, arrives with its own. On a branch, whose addresses nobody was given, none is kept until
 * it is merged: the draft takes them then, and it is said here.
 */
const useKeptAddresses = (dispatchSchema: (action: SchemaReducerActions) => void) => {
  const getSchema = useBuilderStoreGetter('schema');
  const { addToast } = useToast();
  const branch = useWorkingBranch();
  // One act may make several changes before any of them is in the store: each is read on top of the one before.
  const aheadRef = useRef<Schema>(undefined);

  const saveRedirects = useCallback(
    (redirects: SpaceRedirect[]) =>
      dispatchSchema({
        type: SchemaActions.SCHEMA_UPDATE_SETTINGS,
        path: 'redirects',
        value: redirectsSetting(redirects)
      }),
    [dispatchSchema]
  );

  return useCallback(
    (action: SchemaReducerActions) => {
      dispatchSchema(action);
      if (!isUserEdit(action) || !movesPages(action)) {
        return;
      }

      const before = aheadRef.current ?? getSchema();
      const next = SchemaReducer(before, cloneDeep(action));
      const { redirects, added, dropped, lost } = keepAddresses(pageAddresses(before), next);
      if (aheadRef.current === undefined) {
        queueMicrotask(() => (aheadRef.current = undefined));
      }

      aheadRef.current = { ...next, settings: { ...next.settings, redirects } };
      if (branch) {
        if (added.length > 0) {
          addToast(
            `When you merge this branch, ${added.map(({ from }) => from).join(', ')} will redirect to ${added.length === 1 ? pageAddresses(next)[added[0].to] : 'where the pages are'}, so old links keep working.`,
            { appeareance: 'info', autoDismiss: true, autoDismissTimeout: NOTICE_MS }
          );
        }

        return;
      }

      if (added.length > 0 || dropped.length > 0) {
        saveRedirects(redirects);
      }

      if (added.length > 0) {
        const remove = () =>
          saveRedirects(
            added.reduce<SpaceRedirect[]>(
              (left, { from }) => withoutRedirect({ ...next, settings: { redirects: left } }, from).redirects,
              [...(getSchema().settings.redirects ?? [])]
            )
          );
        addToast(
          <MovedAddressNotice
            from={added.map(({ from }) => from)}
            {...(added.length === 1 ? { to: pageAddresses(next)[added[0].to] } : {})}
            onRemove={remove}
          />,
          { appeareance: 'info', autoDismiss: true, autoDismissTimeout: NOTICE_MS }
        );
      }

      if (lost.length > 0) {
        addToast(
          `Links to ${lost.map(({ from }) => from).join(', ')} will show the 404 page: ${lost[0].why}. You can send ${lost.length === 1 ? 'it' : 'them'} elsewhere in Settings, under Redirects.`,
          { appeareance: 'warning', autoDismiss: true, autoDismissTimeout: NOTICE_MS }
        );
      }
    },
    [addToast, branch, dispatchSchema, getSchema, saveRedirects]
  );
};

export default useKeptAddresses;

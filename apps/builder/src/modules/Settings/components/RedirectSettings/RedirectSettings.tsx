import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import { useCallback, use, useMemo, useState } from 'react';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { redirectProblems, redirectsOf, redirectsSetting, redirectStatusOf } from '@plitzi/sdk-shared/navigation';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import EmptyState from '@pmodules/App/components/EmptyState';
import ViewPage from '@pmodules/App/components/ViewPage';
import ViewSection from '@pmodules/App/components/ViewSection';

import RedirectForm from './components/RedirectForm';
import RedirectRow from './components/RedirectRow';
import { destinationSaid, draftOf, redirectPages, savedDraft } from './helpers';

import type { RedirectDraft } from './helpers';
import type { SpaceRedirect } from '@plitzi/sdk-shared';

/** From how many on the list is searched. */
const SEARCHED_FROM = 8;

/**
 * Every old address of the space that leads on, and where to: those kept by themselves as a page moved and those
 * written here. A page always wins over a redirect from its address, and one that does not do what it says tells why.
 * Saved to the draft, as the pages are.
 */
const RedirectSettings = () => {
  const [[flat, pages, pageFolders, setting]] = useBuilderStore([
    'schema.flat',
    'schema.pages',
    'schema.pageFolders',
    'schema.settings.redirects'
  ]);
  const { eventBridge } = use(EventBridgeContext);
  // The form open: the redirect it changes by its place in the list, or a new one.
  const [editing, setEditing] = useState<number | 'new'>();
  const [query, setQuery] = useState('');
  const space = useMemo(
    () => ({ flat, pages, pageFolders, settings: { redirects: setting } }),
    [flat, pages, pageFolders, setting]
  );
  const redirects = redirectsOf(space);
  const choices = useMemo(() => redirectPages(space), [space]);
  const problems = useMemo(() => redirectProblems(space), [space]);
  const wanted = query.trim().toLowerCase();
  const rows = redirects
    .map((redirect, index) => ({
      index,
      redirect,
      to: destinationSaid(space, redirect),
      problem: problems.find(each => each.index === index)?.message
    }))
    .filter(({ redirect, to }) => `${redirect.from} ${to}`.toLowerCase().includes(wanted));
  const ofTheList = problems.find(each => each.index === undefined)?.message;

  const save = useCallback(
    (next: SpaceRedirect[]) =>
      void eventBridge.emit('main', 'schemaUpdateSettings', redirectsSetting(next), 'redirects'),
    [eventBridge]
  );

  const handleSave = useCallback(
    (draft: RedirectDraft): string | undefined => {
      const saved = savedDraft(space, draft, editing === 'new' ? undefined : editing);
      if ('problem' in saved) {
        return saved.problem;
      }

      save(saved.redirects);
      setEditing(undefined);

      return undefined;
    },
    [editing, save, space]
  );

  const handleRemove = useCallback(
    (index: number) => {
      save(redirectsOf(space).filter((_redirect, at) => at !== index));
      setEditing(undefined);
    },
    [save, space]
  );

  const handleAdd = useCallback(() => setEditing('new'), []);

  const handleCancel = useCallback(() => setEditing(undefined), []);

  const add = (
    <Button size="sm" onClick={handleAdd}>
      Add redirect
    </Button>
  );

  return (
    <ViewPage
      narrow
      title="Redirects"
      description="Old addresses that still open a page, so saved links and search results keep working. When you change the address of a page or a folder, its redirect is added for you. Your own domain follows them once you publish."
    >
      {editing === 'new' && (
        <ViewSection id="new-redirect" title="New redirect" rows>
          <RedirectForm
            draft={draftOf(space)}
            pages={choices}
            submitLabel="Add redirect"
            onSave={handleSave}
            onCancel={handleCancel}
          />
        </ViewSection>
      )}
      {redirects.length === 0 && editing !== 'new' && (
        <EmptyState
          icon="fa-solid fa-diamond-turn-right"
          title="No redirects yet"
          description="Add one when an address people already use, from an old site for example, has no page here."
          action={add}
        />
      )}
      {redirects.length > 0 && (
        <ViewSection
          id="redirects"
          title={`${String(redirects.length)} ${redirects.length === 1 ? 'redirect' : 'redirects'}`}
          description="Used only when no page has the address: a page always comes first."
          actions={editing === 'new' ? undefined : add}
          rows
        >
          {redirects.length >= SEARCHED_FROM && (
            <div className="px-5 py-3">
              <Input
                size="sm"
                value={query}
                onChange={setQuery}
                placeholder="Find a redirect"
                aria-label="Find a redirect"
              >
                <Input.Icon icon="fa-solid fa-magnifying-glass" />
              </Input>
            </div>
          )}
          {ofTheList !== undefined && (
            <p className="px-5 py-3 text-xs text-amber-700 dark:text-amber-400">{ofTheList}</p>
          )}
          <ul className="divide-ui-line flex flex-col divide-y">
            {rows.map(({ index, redirect, to, problem }) =>
              editing === index ? (
                <li key={`${String(index)} ${redirect.from}`}>
                  <RedirectForm
                    draft={draftOf(space, redirect)}
                    pages={choices}
                    submitLabel="Save redirect"
                    onSave={handleSave}
                    onCancel={handleCancel}
                  />
                </li>
              ) : (
                <RedirectRow
                  key={`${String(index)} ${redirect.from}`}
                  index={index}
                  from={redirect.from}
                  to={to}
                  permanent={redirectStatusOf(redirect) === 301}
                  problem={problem}
                  onEdit={setEditing}
                  onRemove={handleRemove}
                />
              )
            )}
          </ul>
          {rows.length === 0 && (
            <p className="text-ui-fg-muted px-5 py-4 text-xs">{`No redirect matches “${query.trim()}”.`}</p>
          )}
        </ViewSection>
      )}
    </ViewPage>
  );
};

export default RedirectSettings;

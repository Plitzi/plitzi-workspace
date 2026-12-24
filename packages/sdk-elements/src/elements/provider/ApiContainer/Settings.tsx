import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import CodeMirror from '@plitzi/plitzi-ui/CodeMirror';
import { get } from '@plitzi/plitzi-ui/helpers';
import Input from '@plitzi/plitzi-ui/Input';
import KVInput from '@plitzi/plitzi-ui/KVInput';
import QueryBuilder from '@plitzi/plitzi-ui/QueryBuilder';
import Select from '@plitzi/plitzi-ui/Select';
import Switch from '@plitzi/plitzi-ui/Switch';
import { useCallback, useMemo, useState } from 'react';

import { emptyObject } from '@plitzi/sdk-shared/helpers';
import { useSdkStore, useBuilderStore, useCommonStore } from '@plitzi/sdk-shared/store';
import { useTheme } from '@plitzi/sdk-shared/theme/react';

import useSettingsUpdate from '../../useSettingsUpdate';
import FiltersInput from './components/FiltersInput';

import type { ConnectorFilterValue } from './components/FiltersInput';
import type { AutoComplete } from '@plitzi/plitzi-ui/CodeMirror';
import type { RuleGroup } from '@plitzi/plitzi-ui/QueryBuilder';
import type { ElementRuntime } from '@plitzi/sdk-shared';
import type { ChangeEvent } from 'react';

const emptyFilters: ConnectorFilterValue[] = [];

type SettingsProps = {
  query?: string;
  method?: 'get' | 'post';
  accessToken?: string;
  headers?: object;
  when?: RuleGroup;
  subType?: 'div' | 'header' | 'footer' | 'nav' | 'main' | 'section' | 'article' | 'aside' | 'address' | 'figure' | '';
  mockData?: string;
  credentials?: RequestCredentials;
  runtime?: ElementRuntime;
  connector?: string;
  action?: string;
  endpoint?: string;
  resource?: string;
  limit?: string;
  singleRecord?: boolean;
  filters?: ConnectorFilterValue[];
  pagination?: 'none' | 'url' | 'append';
  pageParam?: string;
  renderWhileLoading?: boolean;
  loadingSlot?: string;
  cache?: boolean;
  staleTime?: number | string;
  gcTime?: number | string;
  refreshSeconds?: number | string;
  /** A server provider the page cannot go without: failing, the space's unavailable page is drawn in its place. */
  essential?: boolean;
  /** `undefined` removes the key. */
  onUpdate?: (key: string, value: string | boolean | number | object | undefined, isDefinition?: boolean) => void;
};

/** Who a provider asks: the browser an address, or the page server a connector, an action or an address. */
type ProviderSource = 'client' | 'connector' | 'action' | 'query';

const sourceOf = ({
  serverMode,
  connector,
  action,
  asksQuery
}: {
  serverMode: boolean;
  connector: string;
  action: string;
  asksQuery: boolean;
}): ProviderSource => {
  if (!serverMode) {
    return 'client';
  }

  if (connector !== '') {
    return 'connector';
  }

  if (action !== '') {
    return 'action';
  }

  return asksQuery ? 'query' : 'connector';
};

const Settings = ({
  query = '',
  method = 'get',
  accessToken = '',
  headers = emptyObject,
  when,
  subType = '',
  mockData = '{}',
  credentials = 'same-origin',
  runtime = 'client',
  connector = '',
  action = '',
  endpoint = '',
  resource = '',
  limit = '10',
  singleRecord = false,
  filters = emptyFilters,
  pagination = 'none',
  pageParam = 'page',
  renderWhileLoading = false,
  loadingSlot = '',
  cache = false,
  staleTime = 30,
  gcTime = 300,
  refreshSeconds = 0,
  essential = false,
  onUpdate
}: SettingsProps) => {
  const { resolvedTheme } = useTheme();
  const [pageDefinitions] = useBuilderStore('pageDefinitions');
  const [connectors] = useBuilderStore('connectors');
  const [actionCatalog] = useCommonStore('actions.catalog');
  const [hasServerRendering] = useBuilderStore('hasServerRendering');
  const [advancedSettings, setAdvancedSettings] = useState(false);
  const serverMode = runtime === 'server';
  // Chosen here with nothing written yet: the element cannot say it until its address is.
  const [asksQuery, setAsksQuery] = useState(false);
  // What the element already says, read back for the picker, in the order the server reads it. A server element that
  // names nothing yet is being set up as a connector, the common case.
  const source = sourceOf({ serverMode, connector, action, asksQuery: asksQuery || query !== '' });
  const [[routeParams, queryParams, currentPageId]] = useSdkStore([
    'navigation.routeParams',
    'navigation.queryParams',
    'navigation.currentPageId'
  ]);

  const update = useSettingsUpdate(onUpdate);

  const handleChangeQuery = useCallback((value: string) => onUpdate?.('query', value), [onUpdate]);

  const handleChangeWhen = useCallback((whenQuery: RuleGroup) => onUpdate?.('when', whenQuery), [onUpdate]);

  const handleChangeSubType = useCallback((value: string) => onUpdate?.('subType', value), [onUpdate]);

  const handleChangeMockData = useCallback((value: string) => onUpdate?.('mockData', value), [onUpdate]);

  const handleChangeEnabled = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => setAdvancedSettings(e.target.checked),
    []
  );

  const handleChangeHeaders = useCallback(
    (_value: unknown, valueObj: object) => onUpdate?.('headers', valueObj),
    [onUpdate]
  );

  /**
   * Where this provider's data comes from — one place, so the others are cleared.
   *
   * The server checks the connector first, then the action, then the query: an element carrying two would keep
   * resolving through the first however the panel was set. And a connector or an action left on a browser provider is
   * one that never asks (`server-source-in-browser`).
   */
  const handleChangeSource = useCallback(
    (value: string) => {
      setAsksQuery(value === 'query');
      if (value !== 'connector' && connector !== '') {
        onUpdate?.('connector', '');
      }

      if (value !== 'action' && action !== '') {
        onUpdate?.('action', '');
      }

      if (value === 'client') {
        onUpdate?.('runtime', 'client', true);
        // How long the page waits is a server element's alone: left on a browser one, Space Issues refuses it.
        onUpdate?.('defer', undefined, true);
        // So is being essential: a browser provider failing is its own section's, never the page's.
        onUpdate?.('essential', undefined);
        // And saying "not found": a browser provider's answer arrives after the page was sent with its status.
        onUpdate?.('notFound', undefined);

        return;
      }

      onUpdate?.('runtime', 'server', true);
      if (value !== 'query' && query !== '') {
        onUpdate?.('query', '');
      }
    },
    [action, connector, onUpdate, query]
  );

  const handleChangeEssential = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onUpdate?.('essential', e.target.checked ? true : undefined),
    [onUpdate]
  );

  const handleChangeSingleRecord = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onUpdate?.('singleRecord', e.target.checked),
    [onUpdate]
  );

  const handleChangeLoadingSlot = useCallback((value: string) => onUpdate?.('loadingSlot', value), [onUpdate]);

  const handleChangeRenderWhileLoading = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onUpdate?.('renderWhileLoading', e.target.checked),
    [onUpdate]
  );

  const handleChangeCache = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onUpdate?.('cache', e.target.checked),
    [onUpdate]
  );

  const handleChangeFilters = useCallback((value: ConnectorFilterValue[]) => onUpdate?.('filters', value), [onUpdate]);

  const connectorOptions = useMemo(() => Object.values(connectors), [connectors]);

  const manifest = useMemo(
    () => connectorOptions.find(item => item.identifier === connector)?.manifest,
    [connectorOptions, connector]
  );

  // Operators come from the selected manifest, so the filter rows only ever offer comparisons this provider can
  // actually execute.
  const operators = useMemo(() => Object.keys(manifest?.operators ?? {}), [manifest]);

  // Likewise the endpoints: a connector declares which reads it supports, and offering anything else would author
  // an element that resolves to an error.
  const readEndpoints = useMemo(() => Object.keys(manifest?.endpoints.read ?? {}), [manifest]);

  const urlParams = useMemo(() => {
    const slug: string = get(pageDefinitions, `${currentPageId}.attributes.slug`, '');

    return [...slug.matchAll(/:[a-z0-9_-]+/gim)].map(match => match[0].slice(1));
  }, [pageDefinitions, currentPageId]);

  const queryParamsAutoComplete = useMemo<AutoComplete[]>(
    () =>
      [...Object.keys(routeParams), ...Object.keys(queryParams), ...urlParams].map(token => ({
        type: 'token',
        value: token
      })),
    [routeParams, queryParams, urlParams]
  );

  const queryField = (
    <div className="flex flex-col">
      <label className="text-xs font-medium">{serverMode ? 'Data file or address' : 'Query'}</label>
      <CodeMirror
        size="xs"
        className="border-ui-line-strong min-h-6.5 basis-auto rounded-sm border px-1 text-xs"
        value={query}
        theme={resolvedTheme}
        mode="text"
        autoComplete={queryParamsAutoComplete}
        lineWrapping
        multiline={false}
        onChange={handleChangeQuery}
      />
    </div>
  );

  return (
    <div className="flex grow flex-col gap-4 py-2">
      <Select value={source} label="Data source" onChange={handleChangeSource} size="xs">
        <option value="client">Browser request</option>
        <option value="connector">Connector (server-side)</option>
        <option value="action">Server action (server-side)</option>
        <option value="query">Data file or address (server-side)</option>
      </Select>
      <span className="text-ui-fg-subtle text-xs">
        {source === 'connector' &&
          'The server calls the API and hands the page its records. The endpoint and the credential never reach the browser, and the content is in the HTML search engines see — unless it answers slower than the page waits for it ("Wait for its data", below).'}
        {source === 'action' &&
          'A flow runs on the server and hands the page whatever its output step returns — for the read a connector cannot express: two calls joined, a computed field, a shape that depends on who is looking. It is fed this page’s route and query params.'}
        {source === 'query' &&
          'The server reads it and the page arrives with it: one of the space’s data files (/data/products.json, in Server › Data) or the address of another site. An address that needs a key goes behind a connector or an action.'}
        {source === 'client' &&
          'The browser calls the URL directly. Anything it needs to authenticate with is visible to the visitor, and the content is not in the initial HTML.'}
      </span>
      {source === 'action' && (
        <>
          {actionCatalog?.length === 0 && (
            <div className="border-ui-line-strong text-ui-fg-subtle rounded-sm border p-2 text-xs">
              No actions yet. Add one in the Actions panel and give it a “While a page renders” trigger — that is the
              way in this element uses.
            </div>
          )}
          <Select value={action} label="Action" onChange={update.text('action')} size="xs">
            <option value="">Select an action…</option>
            {(actionCatalog ?? []).map(item => (
              <option key={item.identifier} value={item.identifier}>
                {item.name}
              </option>
            ))}
          </Select>
        </>
      )}
      {serverMode && !hasServerRendering && (
        <div className="rounded-sm border border-yellow-300 bg-yellow-50 p-2 text-xs text-yellow-800 dark:border-yellow-700 dark:bg-yellow-950 dark:text-yellow-200">
          This space has no server-rendered deployment. It resolves here in the builder, but a published page would have
          no server to resolve it — publish with a Plitzi SSR credential, or read the API from the browser instead.
        </div>
      )}
      {serverMode && (
        <div className="flex flex-col">
          <Checkbox label="Essential to the page" checked={essential} onChange={handleChangeEssential} size="xs" />
          <span className="text-ui-fg-subtle pl-5 text-xs">
            The page cannot go without it: failing or too slow, the space&apos;s unavailable page is drawn in its place,
            where that page says so. Otherwise its section arrives empty.
          </span>
        </div>
      )}
      {source === 'connector' && (
        <>
          {connectorOptions.length === 0 && (
            <div className="border-ui-line-strong text-ui-fg-subtle rounded-sm border p-2 text-xs">
              No connectors yet. Add one in the Connectors panel — it holds the API endpoints, and the credential stays
              on the server.
            </div>
          )}
          <Select value={connector} label="Connector" onChange={update.text('connector')} size="xs">
            <option value="">Select a connector…</option>
            {connectorOptions.map(item => (
              <option key={item.identifier} value={item.identifier}>
                {item.name}
              </option>
            ))}
          </Select>
          {readEndpoints.length > 1 && (
            <Select value={endpoint} label="Endpoint" onChange={update.text('endpoint')} size="xs">
              {readEndpoints.map(name => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </Select>
          )}
          <Input
            value={resource}
            label="Resource"
            placeholder="posts"
            title="The collection read through the connector — what {{resource}} becomes in the endpoint path."
            onChange={update.text('resource')}
            size="xs"
          />
          <FiltersInput value={filters} operators={operators} onChange={handleChangeFilters} />
          <Switch
            checked={singleRecord}
            size="xs"
            label="Single record (detail page)"
            onChange={handleChangeSingleRecord}
          />
          {!singleRecord && (
            <>
              <Input value={limit} label="Records per page" onChange={update.text('limit')} size="xs" />
              <Select value={pagination} label="Pagination" onChange={update.text('pagination')} size="xs">
                <option value="none">None</option>
                <option value="url">URL (indexable)</option>
                <option value="append">Load more</option>
              </Select>
              {pagination !== 'none' && (
                <Input
                  value={pageParam}
                  label="Page parameter"
                  title="Query-string key this list pages on. Give each list its own so they page independently."
                  onChange={update.text('pageParam')}
                  size="xs"
                />
              )}
            </>
          )}
        </>
      )}
      {source === 'query' && queryField}
      {!serverMode && (
        <>
          {queryField}
          <Select value={method} label="Method" onChange={update.text('method')} size="xs">
            <option value="get">Get</option>
            <option value="post">Post</option>
          </Select>
          <Input
            value={accessToken}
            label="Access token"
            title="Bind this to the signed-in visitor's token. A value typed here is saved in the page and served to
              every visitor — put anything secret behind a connector instead."
            onChange={update.text('accessToken')}
            size="xs"
          />
          <Select value={credentials} label="Include credentials" onChange={update.text('credentials')} size="xs">
            <option value="include">Include</option>
            <option value="omit">Omit</option>
            <option value="same-origin">Same origin</option>
          </Select>
          <Switch checked={cache} size="xs" label="Cache responses" onChange={handleChangeCache} />
          {cache && (
            <>
              <Input
                value={String(staleTime)}
                label="Fresh for (s)"
                title="How long an answer is reused without asking again — here and by every provider requesting the
                  same thing. Past it, the answer stays on screen while a fresh one is fetched. 0 asks on every mount."
                onChange={update.text('staleTime')}
                size="xs"
              />
              <Input
                value={String(gcTime)}
                label="Keep unused for (s)"
                title="How long an answer nobody is showing is kept, so coming back to it within that time paints at once."
                onChange={update.text('gcTime')}
                size="xs"
              />
              <div className="border-ui-line-strong text-ui-fg-subtle rounded-sm border p-2 text-xs">
                A completed server action refreshes every cached request, in case it changed what they read. On its
                step, “Refresh cached requests” can name only the containers it affects, or none for an action that only
                reads. A webhook step can do the same.
              </div>
            </>
          )}
          <Switch
            checked={renderWhileLoading}
            size="xs"
            label="Render children while loading"
            onChange={handleChangeRenderWhileLoading}
          />
          <Input
            value={loadingSlot}
            label="Loading slot"
            placeholder="catalog-skeleton"
            title="The id of a child shown instead of the others until the first answer arrives — a skeleton — and gone after it."
            size="xs"
            onChange={handleChangeLoadingSlot}
          />
        </>
      )}
      <Input
        value={String(refreshSeconds)}
        label="Refresh every (s)"
        title="Asks again on its own this often, for a page showing something that keeps moving. Paused while the tab
          is hidden. 0 never does."
        onChange={update.text('refreshSeconds')}
        size="xs"
      />
      <Switch checked={advancedSettings} size="xs" label="Advanced settings" onChange={handleChangeEnabled} />
      {advancedSettings && (
        <>
          <KVInput value={Object.entries(headers)} label="Headers" onChange={handleChangeHeaders} size="xs" />
          <div className="flex flex-col">
            <label className="text-xs font-medium">When to perform query request</label>
            <QueryBuilder
              direction="vertical"
              className="w-full"
              size="xs"
              query={when}
              onChange={handleChangeWhen}
              showBranches
            />
          </div>
          <Select value={subType} label="Tag" onChange={handleChangeSubType} size="xs">
            <option value="">None</option>
            <option value="div">Div</option>
            <option value="header">Header</option>
            <option value="footer">Footer</option>
            <option value="nav">Nav</option>
            <option value="main">Main</option>
            <option value="section">Section</option>
            <option value="article">Article</option>
            <option value="aside">Aside</option>
            <option value="address">Address</option>
            <option value="figure">Figure</option>
          </Select>
          <div className="border-ui-line-strong bg-ui-line-strong my-2 h-px w-full border" />
          <div className="flex min-h-50 grow flex-col">
            <label className="text-xs font-medium">Mock Data (Build Mode)</label>
            <CodeMirror
              size="xs"
              value={mockData}
              theme={resolvedTheme}
              mode="json"
              lineWrapping
              onChange={handleChangeMockData}
            />
          </div>
        </>
      )}
    </div>
  );
};

export default Settings;

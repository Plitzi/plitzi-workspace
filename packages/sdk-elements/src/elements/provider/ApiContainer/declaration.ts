/** Static declaration for ApiContainer: type, default attributes and builder metadata. Data only, no React. */
import { elementDeclaration, valuesOf } from '@plitzi/sdk-shared/authoring';

import type { ApiContainerProps } from './ApiContainer';
import type { AuthorableAttributes } from '@plitzi/sdk-shared/authoring';

/** What this element can be authored with — its component's own props, minus what the runtime supplies. */
export type ApiContainerAttributes = AuthorableAttributes<ApiContainerProps>;

const declaration = elementDeclaration<ApiContainerAttributes>()({
  type: 'apiContainer',
  attributeValues: {
    subType: valuesOf<NonNullable<ApiContainerProps['subType']>>()([
      '',
      'div',
      'header',
      'footer',
      'nav',
      'main',
      'section',
      'article',
      'aside',
      'address',
      'figure'
    ]),
    method: valuesOf<NonNullable<ApiContainerProps['method']>>()(['get', 'post', 'put', 'delete', 'patch']),
    credentials: valuesOf<NonNullable<ApiContainerProps['credentials']>>()(['include', 'omit', 'same-origin']),
    pagination: valuesOf<NonNullable<ApiContainerProps['pagination']>>()(['none', 'url', 'append'])
  },
  sourceType: 'apiContainer',
  publishes: {
    '…': "The answer's own fields, as the service sends them",
    records: 'The rows of a paged answer, every page loaded so far',
    isLoading: 'Whether an answer (or a next page) is on its way',
    isEmpty: 'Whether the answer holds nothing',
    hasError: 'Whether the service could not be reached',
    errorMessage: 'What to tell the visitor when it could not',
    isStale: 'A refresh from the server failed: what shows is from before'
  },
  serverTemplates: ['notFound'],
  triggers: {
    onApiError: {
      action: 'onApiError',
      title: 'On Api Error',
      type: 'trigger',
      params: {},
      preview: { url: '', method: '', status: '', data: '' }
    },
    onApiSuccess: {
      action: 'onApiSuccess',
      title: 'On Api Success',
      type: 'trigger',
      params: {},
      preview: { url: '', method: '', status: '', data: '' }
    }
  },
  callbacks: {
    performQuery: {
      action: 'performQuery',
      title: 'Perform Query',
      type: 'callback',
      preview: {},
      params: {
        input: {
          label: 'Input (server providers)',
          type: 'codemirror-json',
          defaultValue: '{}',
          description:
            'Values handed to a server-driven provider with its request, beside the page’s own route and query params — ' +
            'a search, a filter. Kept for the pages it loads after (`loadMore`, `goToPage`) until the next query.'
        }
      }
    },
    cancelQuery: { action: 'cancelQuery', title: 'Cancel Query', type: 'callback', preview: {}, params: {} },
    loadMore: { action: 'loadMore', title: 'Load More', type: 'callback', preview: {}, params: {} },
    goToPage: {
      action: 'goToPage',
      title: 'Go To Page',
      type: 'callback',
      preview: {},
      params: { page: { label: 'Page', defaultValue: '1', type: 'text' } }
    },
    // Registered only by a server-driven provider: writes go through the server, which owns the credential.
    writeRecord: {
      action: 'writeRecord',
      title: 'Write Record',
      type: 'callback',
      preview: { action: 'create' },
      params: {
        action: { label: 'Endpoint', defaultValue: 'create', type: 'text' },
        recordId: { label: 'Record ID', defaultValue: '', type: 'text' }
      }
    }
  },
  content: {
    attributes: {
      query: '',
      method: 'get',
      accessToken: '',
      mockData: '{}',
      subType: '',
      credentials: 'same-origin',
      connector: '',
      resource: '',
      limit: '10',
      singleRecord: false,
      filters: [],
      pagination: 'none',
      pageParam: 'page',
      renderWhileLoading: false,
      cache: false,
      staleTime: 30,
      gcTime: 300
    },
    definition: {
      label: 'API Container',
      description:
        'Fetches data from a backend HTTP API (its `query`/`method`/`credentials`) and exposes the response as a data ' +
        'source ITS DESCENDANTS bind to (source `apiContainer_<id>.data`; only elements inside it can consume it). ' +
        'This is how you get backend data into the frontend. Its `mockData` prop is builder-only sample data — the ' +
        'published runtime fetches the real `query`, so always set a real query for production. With `cache: true` a ' +
        'browser request is kept for `staleTime` seconds (default 30) and shared with every provider asking the same ' +
        'thing; it is off unless set. A flow refreshes it with `performQuery` or the global `invalidateQueries` step, ' +
        'and `refreshSeconds` makes it ask again on its own every N seconds (either runtime; paused while the tab is ' +
        'hidden) — the way to keep a queue, feed or status board current without a plugin. ' +
        '`when` (a rule group over sources — `auth.isAuthenticated`, `roomData.room.closed != true`) makes it wait: ' +
        'it asks nothing until the rules hold — the page server holds a server one too, so a page that has nothing ' +
        'to ask for (a closed room, a guest) asks nothing, in either runtime. ' +
        'An `action` or a `connector` is resolved only by the page server: a provider naming one needs ' +
        '`runtime: "server"` — in the browser it never asks; a browser flow that changes data calls the action with ' +
        'the `runServerAction` step, then `performQuery` or `invalidateQueries` reads it again. `onApiSuccess` and ' +
        "`onApiError` say `url`, `method`, `status` and `data` (the answer) to their flow — a server provider's " +
        'error says the `status` its address answered and no `data`: the body stays on the server. ' +
        'A server provider (`runtime: "server"`) whose answer means the address shows nothing — a record not found — ' +
        'says so in `notFound`, a template against its answer: the page is sent with status 404, rendered as written. ' +
        'What it reads depends on what feeds it: a `query` — a `/data/posts.json` file too — is under `source.data` ' +
        '(`{{ source.data.title is empty }}`), an `action` answers its own fields (`{{ source.found == false }}`). ' +
        'Its `subType` (container tag) is empty by default, and then it renders NO element of its own: its children ' +
        'lay out directly in its parent, and any class, variant or style binding on it applies to nothing. To style ' +
        'the provider itself give it a tag (`subType: "div"`, `section`, …); otherwise style its parent or a child.',
      items: []
    },
    market: {
      category: 'provider',
      icon: 'fa-solid fa-server'
    },
    defaultStyle: {
      style: {
        base: {
          default: {}
        }
      },
      subTypes: {}
    }
  }
});

export default declaration;

import { isRecord } from '@plitzi/sdk-shared/helpers';

import { plainSpace } from '../spaces';

import type { OfflineDataRaw, Style } from '@plitzi/sdk-shared';

/** The backend the builder talks to, answered in the browser.
 *
 *  This exists for one environment: CI, where there is no `plitzi-sdk-server` to talk to — no sibling repository,
 *  no databases, no certificates. Everywhere else the suite runs against the real thing, because a mock proves
 *  nothing about the server: what it returns here is what THIS FILE says, not what the server would say.
 *
 *  So the claim a mocked run makes is deliberately narrower — the builder mounts, renders a space and reacts to
 *  being used. Anything whose subject is the server itself is marked `onlyLiveBackend()` and skips.
 *
 *  The shapes come from a recording of the real boot: three operations, no more. Their `__typename`s are part of
 *  the contract — Apollo's cache normalises on them, and a response missing one is a response the client quietly
 *  refuses to store. */

type GraphQLBody = { operationName?: string; variables?: Record<string, unknown> };

/** What the mocked backend serves. A whole page from element types the SDK ships — a space needing plugin
 *  components would render "Component … Not Found" here, since a mock has no deployment behind it to provide
 *  them. A spec that needs a different one says so: `test.use({ mockSpace: minimalSpace() })`. */
export const defaultMockSpace = (): OfflineDataRaw => plainSpace();

/**
 * Who the builder is open for, as the space's comments and reviews say: an agent at work for them is theirs — the one
 * agent a builder follows as it joins.
 */
export const VIEWER_ID = 1;

/** Everything the builder needs to draw a space: what it is called, its elements, its stylesheet. */
/** Apollo normalises what it stores, and it reports every field the query asked for but the response did not
 *  carry — as a console error, which the suite's guard then fails on. So the mock has to answer with the SHAPE
 *  the schema declares, not merely with data that happens to render: the `__typename`s included. */
const asList = (value: unknown): Record<string, unknown>[] => {
  if (Array.isArray(value)) {
    return value as Record<string, unknown>[];
  }

  return value && typeof value === 'object' ? Object.values(value as Record<string, Record<string, unknown>>) : [];
};

/** Every field the init query selects, each present: an absent one is a field Apollo reports missing, not a null. */
const motionOf = (motion: Record<string, unknown>) => ({
  enter: motion.enter ?? null,
  on: motion.on ?? null,
  duration: motion.duration ?? null,
  delay: motion.delay ?? null,
  stagger: motion.stagger ?? null,
  loop: motion.loop ?? null,
  __typename: 'SpaceElementMotion'
});

const asElement = (id: string, node: Record<string, unknown>) => {
  const definition = (node.definition ?? {}) as Record<string, unknown>;

  return {
    id,
    attributes: node.attributes ?? {},
    definition: {
      label: definition.label ?? '',
      type: definition.type ?? 'container',
      initialState: definition.initialState ?? null,
      styleSelectors: definition.styleSelectors ?? { base: '' },
      bindings: definition.bindings ?? null,
      interactions: definition.interactions ?? null,
      parentId: definition.parentId ?? null,
      rootId: definition.rootId ?? null,
      items: definition.items ?? [],
      runtime: definition.runtime ?? null,
      defer: definition.defer ?? null,
      loadStrategy: definition.loadStrategy ?? null,
      flag: isRecord(definition.flag) ? { ...definition.flag, __typename: 'SpaceElementFlagGate' } : null,
      anchor: definition.anchor ?? null,
      motion: isRecord(definition.motion) ? motionOf(definition.motion) : null,
      quiet: definition.quiet ?? null,
      __typename: 'SpaceElementDefinition'
    },
    __typename: 'SpaceElement'
  };
};

/** The element a write sent, as the server answers it once kept. */
const sentElement = (variables: Record<string, unknown>) => {
  const element = isRecord(variables.element) ? variables.element : {};

  return asElement(idOf(element), element);
};

const initQuery = (space: OfflineDataRaw) => {
  const { schema } = space;
  /** Read as partial on purpose: the type says a space always carries a whole stylesheet, and a space built by
   *  hand for one spec carries the one rule it is about. The mock has to answer for both. */
  const style: Partial<Style> = space.style;
  /** A LIST over the wire, keyed only once it reaches the client. The offline shape is a map, so this is where
   *  the two representations of the same space meet — and returning the map is a response Apollo reads as one
   *  element missing every field it asked for. */
  const flat = Object.entries(schema.flat).map(([id, node]) =>
    asElement(id, node as unknown as Record<string, unknown>)
  );

  return {
    data: {
      Space: {
        definition: { name: 'E2E Space', permanentUrl: 'e2e-space', __typename: 'SpaceDefinition' },
        schema: {
          settings: schema.settings,
          rsc: schema.rsc ?? null,
          flat,
          pages: schema.pages,
          // Lists over the wire, both of them. A space that declares neither still has to answer with an empty
          // one: an empty OBJECT is read as a single record missing every field the query selected.
          // `parentId` and `tenant` written for every folder, as `null` when it has none: the query selects both, and
          // a field left out is a record Apollo reads as missing it — and says so in the console.
          pageFolders: asList(schema.pageFolders).map(folder => ({
            ...folder,
            parentId: folder.parentId ?? null,
            tenant: folder.tenant ?? null,
            __typename: 'SpacePageFolder'
          })),
          variables: asList(schema.variables),
          components: schema.components,
          flags: schema.flags ?? {},
          __typename: 'SpaceSchema'
        },
        // No remote plugins: every element in the sample space is one the SDK ships, and a resource fetched from
        // a CDN is the one thing a run without network cannot have.
        plugins: [],
        /** Every field the query selects, present even when the space left it out — a space small enough to be
         *  readable in a spec defines a stylesheet and nothing else. */
        style: {
          id: 'e2e-style',
          platform: style.platform ?? {},
          variables: style.variables ?? {},
          mode: style.mode ?? 'desktop-first',
          fonts: style.fonts ?? [],
          keyframes: style.keyframes ?? {},
          cache: style.cache ?? '',
          __typename: 'Style'
        },
        __typename: 'Space'
      }
    }
  };
};

const emptyConnection = (typename: string) => ({
  edges: [],
  pageInfo: { hasPrevPage: false, hasNextPage: false, from: 0, to: 0, total: 0, __typename: 'PageInfo' },
  __typename: typename
});

/**
 * The space's tests as the mocked backend keeps them: what the last save stored, every unit test passing — and two of
 * a month's ten plays on the server used, which a page shows only where the server says a plan.
 */
const testsAnswer = (tests: { unit?: { id: string; title: string }[]; e2e?: { id: string }[] }) => ({
  tests,
  problems: [],
  unitPassed: tests.unit?.length ?? 0,
  unitFailed: 0,
  unit: (tests.unit ?? []).map(test => ({
    id: test.id,
    title: test.title,
    ok: true,
    misses: [],
    problem: null,
    __typename: 'SpaceUnitTestResult'
  })),
  e2eNotRun: (tests.e2e ?? []).map(test => test.id),
  serverPlays: { used: 2, limit: 10, resetsOn: '2026-11-01', __typename: 'SpaceServerPlays' },
  __typename: 'SpaceTests'
});

/** A picture of a page after a step, as the run view shows it: one grey pixel, enough to be an image. */
const FRAME =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN89+5dPQAJBwOyeKKnngAAAABJRU5ErkJggg==';

type MockTests = { unit?: { id: string; title: string }[]; e2e?: { id: string }[] };

/** Each space's tests, as its document starts them (`schema.tests`) and as the builder saved them since. */
const savedTests = new WeakMap<OfflineDataRaw, MockTests>();

const testsOf = (space: OfflineDataRaw): MockTests =>
  savedTests.get(space) ?? space.schema.tests ?? { unit: [], e2e: [] };

type MockInstructions = { files: Record<string, unknown>; version: string };

/** What each space tells its agents, as the builder saved it. */
const savedInstructions = new WeakMap<OfflineDataRaw, MockInstructions>();

const instructionsOf = (space: OfflineDataRaw): MockInstructions =>
  savedInstructions.get(space) ?? { files: {}, version: 'v0' };

/** The id an element was sent with: a text, or `''`. */
const idOf = (element: Record<string, unknown>): string => (typeof element.id === 'string' ? element.id : '');

const handlers: Record<string, ((space: OfflineDataRaw, variables: Record<string, unknown>) => unknown) | undefined> = {
  InitQuery: initQuery,
  SpaceSampleConnectorMutation: () => ({
    data: {
      SpaceSampleConnector: {
        fields: [{ name: 'title', type: 'text', sample: 'Opening night', __typename: 'SpaceConnectorSampleField' }],
        problem: null,
        __typename: 'SpaceConnectorSample'
      }
    }
  }),
  SpaceConnectorsQuery: () => ({ data: { SpaceConnectors: emptyConnection('SpaceConnectorListType') } }),
  /** The Server view's functions and data, as a space with none answers: the fallback acknowledgement gave each a `true`,
   *  which the client's cache refused field by field into the console of any spec that opened the view. */
  SpaceFunctionsQuery: () => ({
    data: {
      SpaceFunctions: {
        __typename: 'SpaceFunctions',
        files: {},
        version: 'e2e',
        manifest: null,
        offer: null,
        sizes: ['small', 'medium', 'large']
      }
    }
  }),
  /** What the space tells its agents: nothing, until the builder saves it. */
  SpaceInstructionsQuery: space => ({
    data: { SpaceInstructions: { __typename: 'SpaceInstructions', ...instructionsOf(space) } }
  }),
  SpaceSaveInstructionsMutation: (space, { files }) => {
    const version = `v${String(Number(instructionsOf(space).version.slice(1)) + 1)}`;
    savedInstructions.set(space, { files: isRecord(files) ? files : {}, version });

    return {
      data: {
        SpaceSaveInstructions: {
          __typename: 'SpaceInstructionsSave',
          ok: true,
          version,
          problems: [],
          refusal: null
        }
      }
    };
  },
  SpaceDataQuery: () => ({ data: { SpaceData: { __typename: 'SpaceData', files: {}, version: 'e2e' } } }),
  /** Settings reads both as it opens: a space with no tenants, no accounts of its own and nobody given a role. */
  SpaceTenancyQuery: () => ({
    data: {
      SpaceTenancy: {
        __typename: 'SpaceTenancy',
        enabled: false,
        addressing: ['domain', 'subdomain'],
        required: false,
        servesEnvironment: null,
        servesRevision: null,
        store: 'platform',
        credential: null,
        spaceHost: 'space.plitzi.test',
        accounts: {
          __typename: 'SpaceAccountsSettings',
          enabled: false,
          store: 'platform',
          credential: null,
          mailCredential: null
        }
      }
    }
  }),
  SpaceVisitorsQuery: () => ({ data: { SpaceVisitors: [] } }),
  /** A space whose storage holds two versions, one of them older than what is live: what Server → Storage lists. */
  SpaceStorageQuery: () => ({
    data: {
      SpaceStorage: {
        __typename: 'SpaceStorage',
        used: 6 * 1024 * 1024,
        included: 25 * 1024 * 1024,
        plan: 'Site',
        parts: [{ __typename: 'SpaceStoragePart', kind: 'runtime', bytes: 6 * 1024 * 1024 }],
        more: {
          __typename: 'SpaceStorageMore',
          requires: 'App',
          included: 100 * 1024 * 1024,
          upgradeUrl: 'https://plitzi.test/pricing'
        },
        closesAt: null,
        closed: false
      }
    }
  }),
  SpaceStorageItemsQuery: () => ({
    data: {
      SpaceStorageItems: {
        __typename: 'SpaceStorageItems',
        items: [2, 1].map(revision => ({
          __typename: 'SpaceStorageItem',
          id: `version:production:${String(revision)}`,
          group: 'version',
          environment: 'production',
          label: `production v${String(revision)}`,
          detail: revision === 2 ? 'The new menu' : 'First version',
          at: 1_760_000_000 + revision * 86_400,
          heldBy: revision === 2 ? 'Live on shop.example' : null,
          place: revision === 2 ? 'domains' : null
        })),
        files: [2, 1].map(revision => ({
          __typename: 'SpaceStorageItemFile',
          kind: 'runtime',
          bytes: 3 * 1024 * 1024,
          items: [`version:production:${String(revision)}`]
        }))
      }
    }
  }),
  SpaceCleanStorageMutation: (_space, variables) => {
    const removed = Array.isArray(variables.items) ? variables.items : [];

    return {
      data: {
        SpaceCleanStorage: {
          __typename: 'SpaceStorageCleanup',
          removed,
          freed: removed.length * 3 * 1024 * 1024,
          kept: []
        }
      }
    };
  },
  /** A space with no server actions still has to ANSWER: the builder reads `.edges` off whatever comes back, and
   *  the fallback acknowledgement gives it `true`. That crashed the panel's provider on boot — which took the
   *  whole app down, since it mounts above the canvas. */
  SpaceActionsQuery: () => ({ data: { SpaceActions: emptyConnection('SpaceActionListType') } }),
  /** Same rule as the actions above, and the panel reads this one at boot too: a space with no credentials still
   *  has to answer with a connection, because `true` is not something `.edges` can be read off. */
  SpaceAddCredentialMutation: (_space, { name, provider }) => ({
    data: {
      SpaceAddCredential: {
        __typename: 'SpaceCredentialListType',
        identifier: 'credential-e2e',
        name,
        provider,
        database: null,
        inUse: false,
        usedIn: [],
        createdAt: 1,
        updatedAt: 1
      }
    }
  }),
  SpaceCredentialsQuery: () => ({ data: { SpaceCredentials: emptyConnection('SpaceCredentialListType') } }),
  /** The Assets panel's CDN providers, read when it opens: a space with none answers a connection too, or reading
   *  `.edges` off `true` takes the builder down. */
  SpaceCdnsQuery: () => ({ data: { SpaceCdns: emptyConnection('SpaceCdnListType') } }),
  /** What the server can tell about an action without running it. Nothing is wrong with an offline space's
   *  nothing, and the panel reads `.issues` off whatever comes back. */
  SpaceCheckActionQuery: () => ({
    data: { SpaceCheckAction: { valid: true, issues: [], __typename: 'SpaceActionCheck' } }
  }),
  /** The action feed, read by the panel whenever one is open. Same rule again: `.edges` off `true` is a crash. */
  SpaceActionEventsQuery: () => ({ data: { SpaceActionEvents: emptyConnection('SpaceActionEventListType') } }),
  /** The step catalog, which is SERVED rather than compiled in — so a mocked backend serves an empty one. A
   *  builder with no tasks offers no server steps, which is exactly right for a run with no server behind it. */
  SpaceActionTasksQuery: () => ({ data: { SpaceActionTasks: [] } }),
  /** The header's quota meter asks at boot. An unlimited plan, so nothing on the screen a spec looks at is a
   *  warning about limits a run with no server behind it cannot have spent. */
  SpaceQuotaQuery: () => {
    const unlimited = {
      views: 0,
      viewsQuota: 0,
      viewsUnlimited: true,
      viewsPercent: null,
      viewsRemaining: null,
      elements: null,
      elementsQuota: 0,
      elementsUnlimited: true,
      elementsPercent: null,
      overLimit: false,
      __typename: 'SpaceQuotaPlane'
    };

    return {
      data: {
        SpaceQuota: {
          planName: 'E2E',
          tier: 'e2e',
          isFree: false,
          periodStart: null,
          periodEnd: null,
          space: unlimited,
          account: unlimited,
          overLimit: false,
          __typename: 'SpaceQuota'
        }
      }
    };
  },
  /** The header's problems button asks at boot, and again whenever the save queue drains. Same rule: `.errors` off
   *  `true` is nothing, and Apollo reports the missing field as an error the page guard catches. A mocked space is one
   *  the linter finds nothing in. */
  /** The Tests view asks at its first paint and after each save: what the last save stored. */
  SpaceTestsQuery: space => ({ data: { SpaceTests: testsAnswer(testsOf(space)) } }),
  // The element as saved, as the server answers it: the query selects its fields, and `true` in their place is an answer
  // Apollo reads as an element missing every one of them.
  // A keyframes saved or removed answers its name, as the platform's does: `true` in its place was a record missing it.
  StyleSetKeyframesMutation: (_space, variables) => ({
    data: { StyleSetKeyframes: { name: variables.name, __typename: 'StyleKeyframes' } }
  }),
  StyleRemoveKeyframesMutation: (_space, variables) => ({
    data: { StyleRemoveKeyframes: { name: variables.name, __typename: 'StyleKeyframes' } }
  }),
  SpaceUpdateElementMutation: (_space, variables) => {
    const element = isRecord(variables.element) ? variables.element : {};

    return { data: { SpaceUpdateElement: asElement(idOf(element), element) } };
  },
  SpaceUpdateSettingsMutation: (space, { path, value }) => ({
    data: {
      SpaceUpdateSettings: {
        settings: typeof path === 'string' && path !== '' ? { ...space.schema.settings, [path]: value } : value,
        __typename: 'SpaceSchema'
      }
    }
  }),
  SpaceUpdateElementsMutation: (_space, variables) => {
    const elements = Array.isArray(variables.elements) ? variables.elements.filter(isRecord) : [];

    return { data: { SpaceUpdateElements: elements.map(element => asElement(idOf(element), element)) } };
  },
  // An element added — by hand, as a snippet (a sketch's page made a page of the space), or cloned — is answered as it
  // was sent, as the server answers it once kept.
  SpaceAddElementMutation: (_space, variables) => ({ data: { SpaceAddElement: sentElement(variables) } }),
  SpaceAddSnippetMutation: (_space, variables) => ({ data: { SpaceAddSnippet: sentElement(variables) } }),
  // The threads pinned on a sketch's page carried to the page made of it: none here, as the mock keeps no comments.
  SpaceCommentFollowSketchPageMutation: () => ({ data: { SpaceCommentFollowSketchPage: [] } }),
  // A page added — a sketch's page made a page of the space — as the server makes it from its name, address and id
  // (plitzi-sdk-server's SpaceAddPageMutation): its definition and attributes are JSON, answered whole.
  SpaceAddPageMutation: (_space, variables) => {
    const id = typeof variables.id === 'string' ? variables.id : '';

    return {
      data: {
        SpaceAddPage: {
          id,
          initialItems: null,
          attributes: {
            slug: typeof variables.slug === 'string' ? variables.slug : '',
            default: false,
            name: typeof variables.name === 'string' ? variables.name : '',
            folder: typeof variables.pageFolder === 'string' ? variables.pageFolder : ''
          },
          definition: {
            label: 'Page',
            type: 'page',
            description: '',
            parentId: null,
            rootId: id,
            items: [],
            styleSelectors: { base: '' }
          },
          __typename: 'SpacePage'
        }
      }
    };
  },
  SpaceSetTestsMutation: (space, variables) => {
    // What the builder sent, kept as the server would keep it — read back by the next SpaceTestsQuery.
    savedTests.set(space, isRecord(variables.tests) ? variables.tests : {});

    return { data: { SpaceSetTests: testsAnswer(testsOf(space)) } };
  },
  /** How its tests stand against what goes out: one that cannot pass is named `wrong-…`; production has a follower. */
  SpaceTestsStandingMutation: (space, { into }) => {
    const { unit = [], e2e = [] } = testsOf(space);
    const failures = e2e
      .filter(({ id }) => id.startsWith('wrong-'))
      .map(({ id }) => ({ id, title: id, said: 'Goodbye expected, it says Welcome back' }));
    const total = unit.length + e2e.length;

    return {
      data: {
        SpaceTestsStanding: {
          print: 'mocked',
          standing: {
            state: total === 0 ? 'none' : failures.length > 0 ? 'failed' : 'passed',
            total,
            journeys: e2e.length,
            played: e2e.length,
            failures
          },
          followers: into === 'production' ? ['www.e2e.test'] : []
        }
      }
    };
  },
  /** A version kept, as the header reads it back. */
  SpacePublishMutation: (_space, { environment, description }) => ({
    data: { SpacePublish: { environment, description, revision: 1, publishedAt: 0, __typename: 'SpacePublish' } }
  }),
  /** The draft's e2e tests played: every one passing, a picture after each step — what the run view replays. */
  SpaceRunE2eTestsMutation: space => ({
    data: {
      SpaceRunE2eTests: {
        results: (testsOf(space).e2e ?? []).map(test => ({
          id: test.id,
          title: test.id,
          ok: true,
          ms: 1200,
          steps: ((test as { steps?: { kind: string }[] }).steps ?? []).map(step => ({
            said: step.kind,
            ok: true,
            ms: 300,
            frame: FRAME
          }))
        })),
        notRun: null,
        // Each journey played counted against the month, past the two the tests' answer says were used.
        serverPlays: {
          used: 2 + (testsOf(space).e2e ?? []).length,
          limit: 10,
          resetsOn: '2026-11-01',
          __typename: 'SpaceServerPlays'
        },
        __typename: 'SpaceE2eRun'
      }
    }
  }),
  /** The comments, read as the builder opens for its pins and its panel: a mocked space has none. */
  SpaceCommentsQuery: () => ({
    data: {
      SpaceComments: {
        viewerId: VIEWER_ID,
        threads: [],
        people: [],
        settings: { deleteAfterDays: 30, __typename: 'SpaceCommentSettings' },
        plan: {
          comments: { included: true, requires: null, upgradeUrl: null, __typename: 'SpaceCollaborationTool' },
          reviewLinks: { included: true, requires: null, upgradeUrl: null, __typename: 'SpaceCollaborationTool' },
          __typename: 'SpaceCollaborationPlan'
        },
        __typename: 'SpaceComments'
      }
    }
  }),
  // The space's version reviews, what greets the reader and where its pages stand: none in a space nobody reviewed.
  SpaceReviewsQuery: () => ({
    data: {
      SpaceReviews: {
        viewerId: VIEWER_ID,
        reviews: [],
        policies: [],
        approvers: [],
        gate: { included: true, requires: null, upgradeUrl: null, __typename: 'SpaceCollaborationTool' },
        __typename: 'SpaceReviews'
      }
    }
  }),
  // The versions handed over to a client: none yet.
  SpaceDeliveriesQuery: () => ({ data: { SpaceDeliveries: [] } }),
  // The space's branches: none open. The canvas bar and the preview's Compare tab read them on boot.
  SpaceBranchesQuery: () => ({
    data: {
      SpaceBranches: {
        branches: [],
        gate: { included: true, requires: null, upgradeUrl: null, __typename: 'SpaceCollaborationTool' },
        __typename: 'SpaceBranches'
      }
    }
  }),
  SpaceSinceLastLookedQuery: () => ({
    data: { SpaceSinceLastLooked: { since: null, changes: 0, by: [], __typename: 'SpaceSinceLastLooked' } }
  }),
  SpaceMarkLookedMutation: () => ({ data: { SpaceMarkLooked: true } }),
  // The reader's inbox and choices, read as the builder opens (the zone kept as the browser's): none in a mock.
  InboxQuery: () => ({ data: { Inbox: { items: [], unread: 0, more: false, __typename: 'Inbox' } } }),
  NotificationPrefsQuery: () => ({
    data: {
      NotificationPrefs: {
        email: {},
        digest: 'daily',
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        // Slack linked by nobody in a mock.
        slackId: null,
        __typename: 'NotificationPrefs'
      }
    }
  }),
  SpaceFollowsQuery: () => ({ data: { SpaceFollows: [] } }),
  // The space's open review links, read as the comments load: none in a mock.
  SpaceReviewLinksQuery: () => ({ data: { SpaceReviewLinks: [] } }),
  // The design system, read by every panel that edits it: open in a mock.
  SpaceDesignSystemQuery: () => ({
    data: {
      SpaceDesignSystem: {
        locked: false,
        gate: { included: true, requires: null, upgradeUrl: null, __typename: 'SpaceCollaborationTool' },
        mayChange: true,
        editors: [],
        __typename: 'SpaceDesignSystem'
      }
    }
  }),
  SpaceTeamMetricsQuery: () => ({
    data: {
      SpaceTeamMetrics: {
        resolveHours: null,
        resolvedThreads: 0,
        openByPage: [],
        agentThreads: 0,
        reviewHours: null,
        approvedReviews: 0,
        __typename: 'TeamMetrics'
      }
    }
  }),
  SpacePageStatusQuery: () => ({
    data: { SpacePageStatus: { environment: 'production', pages: [], __typename: 'SpacePageStatus' } }
  }),
  /** The Activity panel, when it opens with the builder: a mocked space has nothing recorded. */
  SpaceActivityQuery: () => ({
    data: { SpaceActivity: { items: [], snapshots: [], nextBefore: null, __typename: 'SpaceActivity' } }
  }),
  SpaceIssuesQuery: () => ({
    data: { SpaceIssues: { errors: [], warnings: [], suggestions: [], __typename: 'SpaceIssues' } }
  }),
  /** The header's idle notice asks at boot, and every half minute after. A mocked space has no server code, so no
   *  runtime: no environments, and nothing for the notice to warn about. */
  SpaceRuntimeQuery: () => ({
    data: { SpaceRuntime: { environments: [], variables: [], idleMinutes: 0, sizes: [], __typename: 'SpaceRuntime' } }
  }),
  /** The header's draft status asks every environment's latest version at boot, and the publish sheet the list: a
   *  mocked space has kept none. The fallback's `true` has no `[0]`, and reading it took the whole header down. */
  SpaceSnapshotsQuery: () => ({ data: { SpaceSnapshots: [] } }),
  /** Of a space with no version yet, only the draft is made of anything. */
  SpaceVersionContentsQuery: ({ schema }, { environment }) => ({
    data: {
      SpaceVersionContents:
        environment === 'main'
          ? {
              __typename: 'SpaceVersionContentsType',
              environment,
              revision: 0,
              snapshot: null,
              pages: schema.pages.length,
              layouts: 0,
              components: 0,
              elements: Object.keys(schema.flat).length,
              plugins: [],
              actions: 0,
              connectors: 0,
              functions: null,
              runtime: null
            }
          : null
    }
  }),
  /** The header's maintenance badge asks every environment at boot: none under maintenance. */
  SpaceMaintenanceQuery: () => ({
    data: {
      SpaceMaintenance: ['main', 'development', 'staging', 'production'].map(environment => ({
        environment,
        since: null,
        until: null,
        message: null,
        by: null
      }))
    }
  }),
  /** The header's release cluster asks the space's targets at boot: none, no provider, an unlimited plan. */
  SpaceTargetsQuery: () => ({
    data: {
      SpaceTargets: {
        targets: [],
        providers: [],
        targetFields: [],
        limits: { deployTargets: 0, keptArtifacts: 2, deployMinutesPerMonth: null },
        deployMinutes: { used: 0, limit: null }
      }
    }
  }),
  /** Settings reads the site's CSP modes (its Overview and Security): Plitzi's, nothing reported. */
  SpaceSecurityQuery: () => ({
    data: { SpaceSecurity: { plitziCspMode: 'enforce', serverCspMode: 'report-only', reports: [] } }
  }),
  SpaceDeploymentsQuery: () => ({
    data: {
      SpaceDeployments: {
        edges: [
          {
            id: '1',
            environment: 'main',
            revision: null,
            domain: 'e2e.plitzi.app',
            isVerified: true,
            default: true,
            // Served by the platform's own page server, as every `<space>.plitzi.app` is.
            provider: 'ssr',
            credential: null,
            createdAt: 0,
            updatedAt: 0,
            __typename: 'SpaceDeployment'
          }
        ],
        pageInfo: { hasPrevPage: false, hasNextPage: false, from: 0, to: 1, total: 1, __typename: 'PageInfo' },
        __typename: 'SpaceDeploymentListType'
      }
    }
  })
};

/** Writes are accepted and discarded. The builder only needs to know its mutation succeeded to move on; what the
 *  spec then asserts is the state the app itself holds, which is where an unsaved edit lives anyway. */
const acknowledge = (operationName: string) => ({ data: { [operationName.replace(/Mutation$/, '')]: true } });

export const answerGraphQL = (raw: string | null, space: OfflineDataRaw): unknown => {
  if (!raw) {
    return { data: {} };
  }

  const body = JSON.parse(raw) as GraphQLBody | GraphQLBody[];
  const operations = Array.isArray(body) ? body : [body];

  const answers = operations.map(operation => {
    const name = operation.operationName ?? '';
    const handler = handlers[name];

    return handler ? handler(space, operation.variables ?? {}) : acknowledge(name);
  });

  return Array.isArray(body) ? answers : answers[0];
};

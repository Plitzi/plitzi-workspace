import { projectDataReader } from '@plitzi/sdk-kernel/data';
import { DRAFT_REVISION } from '@plitzi/sdk-kernel/deployment';
import { serverLog } from '@plitzi/sdk-kernel/log';
import { cappedResponse } from '@plitzi/sdk-kernel/outbound';
import { ActionRefusal } from '@plitzi/sdk-shared/functions';
import { featureIncluded, tenantFeaturesOf } from '@plitzi/sdk-shared/tenants';

import { ActionRunError } from './errors';
import { notingWrites } from './kvWrites';
import { namespaceKv } from './namespaceKv';
import { visitorOf } from '../configSeam';
import { laterFor } from '../jobs/later';

import type { createEmailSender } from './email';
import type { createRedactor } from './scope';
import type { createSigning } from './signing';
import type { FunctionJobsService } from '../../functions/jobs';
import type { LaterDeps } from '../jobs/later';
import type {
  ActionCredential,
  ActionLookups,
  ActionRunRequest,
  ActionsConfig,
  ActionTaskContext,
  ActionTenants,
  ActionTenantStore,
  ResolvedActionLimits,
  SpaceRevision
} from '../types';
import type { Environment, RunTenant, RunUser } from '@plitzi/sdk-shared';
import type { ActionKvStore, LaterRequest } from '@plitzi/sdk-shared/functions';

/**
 * Counts outbound calls, refuses past the budget, caps what one answer — and all of the run's answers together — may
 * carry back, and stamps the run's lineage on every one of them.
 *
 * The budget stops a loop from turning one run into a hundred requests. The lineage header is what makes the
 * OTHER loop detectable: an action whose HTTP step reaches its own space's webhook arrives carrying the chain
 * that led there, and the run it would start refuses itself. It names the space's own actions to a backend that
 * space configured, which is the cost of catching a cycle nothing else can see.
 *
 * Every ceiling lives HERE rather than in each task, because this is the only door a task has to the outside
 * world — a task that had to remember to count its own bytes is a task that will forget.
 */
export const createRunFetch = (
  base: typeof fetch,
  signal: AbortSignal,
  limits: ResolvedActionLimits,
  lineage: string[],
  /**
   * Told once per budget, the first time a request or an answer is refused for it. A task reading many sources usually
   * catches a failed fetch and goes on with the rest, which made the budget invisible: twenty sources answered, the
   * rest "failed" like a network error, and nothing anywhere named the limit.
   */
  onBudgetSpent?: (message: string) => void
): typeof fetch => {
  let issued = 0;
  let received = 0;
  let bytesToldOnce = false;
  const countRunBytes = (bytes: number): string | undefined => {
    received += bytes;
    if (received <= limits.maxRunBytes) {
      return undefined;
    }

    const message =
      `Action read more than its ${limits.maxRunBytes} byte budget across its requests' answers — the answer that went ` +
      'over and every one after it were refused. A deployment that needs more raises it: ' +
      '`createServer({ action: { limits: { maxRunBytes } } })`.';
    if (!bytesToldOnce) {
      bytesToldOnce = true;
      onBudgetSpent?.(message);
    }

    return message;
  };

  return async (input, init) => {
    issued += 1;
    if (issued > limits.maxRequests) {
      const message =
        `Action exceeded its ${limits.maxRequests} outbound request budget — request ${issued} and every one after ` +
        'it were refused. A deployment that needs more raises it: `createServer({ action: { limits: { maxRequests } } })`.';
      if (issued === limits.maxRequests + 1) {
        onBudgetSpent?.(message);
      }

      throw new ActionRunError('over_capacity', message, 'requests');
    }

    const headers = new Headers(init?.headers);
    headers.set('X-Plitzi-Action-Lineage', lineage.join(','));

    return cappedResponse(
      await base(input, { ...init, headers, signal: init?.signal ?? signal }),
      limits.maxResponseBytes,
      message => new ActionRunError('over_capacity', message, 'response'),
      countRunBytes
    );
  };
};

/** A task's refusal for a group of the store this deployment does not keep: said to whoever asked, naming it. */
const keepsNo = (group: string, what: string): ActionRefusal =>
  new ActionRefusal(
    `This server keeps no ${what} of a tenant: its tenant store has no \`${group}\` (adapters.tenants.store.${group})`,
    { code: 'not-kept' }
  );

/**
 * The deployment's tenant store, bound to the run's space, revision and environment: a run reads and writes the tenants
 * of the environment it was asked from, never another's. A group the store keeps none of refuses the task that needs
 * it (`keepsNo`), naming the group; a read of what it keeps none of is none — no secrets, nobody to write to.
 */
const tenantsFor = (
  store: ActionTenantStore | undefined,
  spaceId: number,
  environment: Environment,
  at: SpaceRevision | undefined,
  lookups: Pick<ActionLookups, 'revisionOf' | 'getTenantsContract' | 'getRouteSegments'>,
  accountChanged: ((accountId: number) => Promise<void>) | undefined
): ActionTenants | undefined => {
  if (!store) {
    return undefined;
  }

  const scope = { spaceId, environment };
  const { brand, plans, secrets, people, invites, domains, embedding } = store;

  // At the revision every read of the space is (`revisionOf`): none published there, and nothing of it to read.
  const revisionAsked = async (): Promise<SpaceRevision | undefined> => {
    const asked = at ?? DRAFT_REVISION;

    return lookups.revisionOf ? lookups.revisionOf(spaceId, asked) : asked;
  };

  return {
    contract: async () => {
      if (!lookups.getTenantsContract) {
        throw new Error(
          "The tenants' contract is read off the space's document, and this server reads none (adapters.space.document)"
        );
      }

      const revision = await revisionAsked();

      return revision ? lookups.getTenantsContract(spaceId, revision) : undefined;
    },
    // An address the space or the server answers itself is taken, whichever store keeps the tenants: one named so would
    // hide that route behind its path. Its owner holds it from then on: their sessions are told so.
    create: async (tenant, owner) => {
      const revision = lookups.getRouteSegments ? await revisionAsked() : undefined;
      if (
        revision &&
        lookups.getRouteSegments &&
        (await lookups.getRouteSegments(spaceId, revision)).has(tenant.slug)
      ) {
        return 'taken';
      }

      const created = await store.create(scope, tenant, owner);
      const accountId = Number(owner.accountId);
      if (created !== 'taken' && accountChanged && Number.isInteger(accountId)) {
        await accountChanged(accountId);
      }

      return created;
    },
    get: tenantId => store.get(scope, tenantId),
    find: slug => store.find(scope, slug),
    list: page => store.list(scope, page),
    setStatus: (slug, status, suspension) => store.setStatus(scope, slug, status, suspension),
    setBrand: (tenantId, change, personal) =>
      brand ? brand.setBrand(scope, tenantId, change, personal) : Promise.reject(keepsNo('brand', 'brand')),
    setPlan: (slug, plan) => (plans ? plans.setPlan(scope, slug, plan) : Promise.reject(keepsNo('plans', 'plan'))),
    setSubscription: (tenantId, plan, billing) =>
      plans ? plans.setSubscription(scope, tenantId, plan, billing) : Promise.reject(keepsNo('plans', 'plan')),
    setSecrets: (tenantId, change) =>
      secrets ? secrets.setSecrets(scope, tenantId, change) : Promise.reject(keepsNo('secrets', 'secrets')),
    secrets: tenantId => (secrets ? secrets.secrets(scope, tenantId) : Promise.resolve({})),
    invite: (tenantId, email, role) =>
      invites ? invites.invite(scope, tenantId, email, role) : Promise.reject(keepsNo('invites', 'invitations')),
    addDomain: (tenantId, domain) =>
      domains ? domains.addDomain(scope, tenantId, domain) : Promise.reject(keepsNo('domains', 'domains')),
    setEmbedSites: (tenantId, sites) =>
      embedding
        ? embedding.setEmbedSites(scope, tenantId, sites)
        : Promise.reject(keepsNo('embedding', 'sites that frame the pages')),
    people: tenantId => (people ? people.list(scope, tenantId) : Promise.resolve(undefined))
  };
};

/**
 * The credential a step names to reach the secrets of the tenant whose page asked (`credential: 'tenant'`,
 * `{{ credential.stripeKey }}`): never a space's credential's name, which cannot be `tenant`.
 */
export const TENANT_CREDENTIAL = 'tenant';

/**
 * The request's tenant's secrets, those its plan includes: none outside a tenant's request — a space's own page has
 * no tenant whose account to reach — and none its plan holds back, however long ago it saved them.
 */
const tenantCredential = async (
  tenants: ActionTenants | undefined,
  tenantId: string | undefined
): Promise<ActionCredential | undefined> => {
  if (!tenants || !tenantId) {
    return undefined;
  }

  const [contract, record, secrets] = await Promise.all([
    tenants.contract(),
    tenants.get(tenantId),
    tenants.secrets(tenantId)
  ]);
  if (!contract || !record) {
    return undefined;
  }

  const features = tenantFeaturesOf(contract, record.plan);
  const declared = contract.secrets ?? {};
  const held = Object.entries(secrets).filter(
    ([key]) => Object.hasOwn(declared, key) && featureIncluded(declared[key], features)
  );

  return held.length > 0 ? Object.fromEntries(held) : undefined;
};

/** What a task's context is made of that outlives one run: the server's stores and the run's redactor. */
export type TaskContextDeps = {
  kv: ActionKvStore;
  email: ReturnType<typeof createEmailSender>;
  redactor: ReturnType<typeof createRedactor>;
  /** Absent when the deployment gave no `signingSecret`: its spaces then sign nothing. */
  signing?: ReturnType<typeof createSigning>;
  /** What runs set for later go through: the module's queue, read when asked. */
  later: LaterDeps;
  /** The space's jobs, for a function's `ctx.jobs`. */
  jobs?: FunctionJobsService;
  /** The run's time limit moved by what it waited for the platform's capacity (`ActionTaskContext.waited`). */
  waited?: (ms: number) => void;
};

/**
 * Who and what the context is for — a run's request, or anything shaped like one (a function's route, a job's slice,
 * whose user is who started it and holds no session).
 */
export type TaskContextRequest = Pick<
  ActionRunRequest,
  'runId' | 'spaceId' | 'environment' | 'trigger' | 'callerId' | 'at' | 'emit' | 'origin' | 'tenant'
> & { user?: RunUser };

/**
 * What a task runs with — the one place it is made, for a step of a run and for a function answering a route alike:
 * every secret it resolves registered with the redactor, the space's `kv` namespace, the run's outbound budget, the
 * space's channels. Everything but `log`, which is the STEP's: each step keeps what it logged.
 */
export const taskContextFor = (
  config: ActionsConfig,
  { kv, email, redactor, signing, later, jobs, waited }: TaskContextDeps,
  request: TaskContextRequest,
  signal: AbortSignal,
  runFetch: typeof fetch
): ((scope: Record<string, unknown>) => Omit<ActionTaskContext, 'log'>) => {
  const { realtime } = config;
  const oauthCallbackOrigin = config.functions?.oauth?.callbackOrigin;
  /**
   * The run's store, telling what it wrote (`onDataChanged`) — of a tenant's keys, or the space's — save a render's: what
   * a page shows is what it read, and a page that counted its views would drop itself on every one.
   */
  const { onDataChanged } = config;
  const noted = (store: ActionKvStore, tenant?: string): ActionKvStore =>
    onDataChanged && request.trigger !== 'render'
      ? notingWrites(store, () => {
          try {
            onDataChanged({
              spaceId: request.spaceId,
              environment: request.environment,
              ...(tenant === undefined ? {} : { tenant })
            });
          } catch (error) {
            serverLog.error(
              'Actions',
              'a data change could not be told: the pages drawn from it are kept until their TTL',
              error
            );
          }
        })
      : store;
  // Made once for the run, not per step: every read of one run sees one version of the data, looked up once.
  const readData = projectDataReader(config.lookups.getData, request.spaceId, request.at);
  const visitors = config.adapters?.users?.visitors;
  const tenants = tenantsFor(
    config.adapters?.tenants?.store,
    request.spaceId,
    request.environment,
    request.at,
    config.lookups,
    config.adapters?.users?.accountChanged
  );
  // The run's realtime topics are its tenant's, where it has one: a page of another tenant never hears them.
  const realtimeSpace = {
    spaceId: request.spaceId,
    environment: request.environment,
    ...(request.tenant ? { tenant: request.tenant.id } : {})
  };

  return scope => ({
    runId: request.runId,
    ...(request.origin ? { origin: request.origin } : {}),
    ...(oauthCallbackOrigin ? { oauthCallbackOrigin } : {}),
    spaceId: request.spaceId,
    environment: request.environment,
    trigger: request.trigger,
    user: request.user,
    callerId: request.callerId,
    signal,
    ...(waited ? { waited } : {}),
    scope,
    /**
     * The secret a STEP asked for, resolved inside that step and never in the flow scope.
     *
     * There is no allow-list to check it against, deliberately: an action is authored by someone who may edit
     * every action in the space, so a list they can edit is not a boundary — it only ever told the redactor what
     * to look for, and the redactor now learns from what was actually resolved. What IS a boundary is that a
     * credential reaches only the params of the step that named it, which is `renderTaskParams`' whole job.
     */
    credential: async identifier => {
      const credential =
        identifier === TENANT_CREDENTIAL
          ? await tenantCredential(tenants, request.tenant?.id)
          : await config.lookups.getCredential?.(request.spaceId, identifier);
      if (credential) {
        redactor.add(credential);
      }

      return credential;
    },
    connector: async connectorId => {
      const manifest = await config.lookups.getConnector?.(request.spaceId, connectorId, request.at);
      if (!manifest) {
        return undefined;
      }

      // The connector's own credential: naming the connector is what reaches the secret it declares, exactly as
      // the element-addressed write endpoint has always done.
      const credential = manifest.credential
        ? await config.lookups.getConnectorCredential?.(request.spaceId, manifest.credential)
        : undefined;
      if (credential) {
        redactor.add(credential);
      }

      return { manifest, credential };
    },
    fetch: runFetch,
    ...(config.outbound ? { outbound: config.outbound } : {}),
    kv: noted(namespaceKv(kv, request.spaceId, request.environment, request.tenant?.id), request.tenant?.slug),
    // The space's keys, every tenant's: a write there is every tenant's page.
    spaceKv: noted(namespaceKv(kv, request.spaceId, request.environment)),
    ...(tenants ? { tenants } : {}),
    ...(request.tenant ? { tenant: request.tenant } : {}),
    dbDrivers: config.dbDrivers ?? [],
    email,
    emit: chunk => request.emit?.(redactor.redact(chunk)),
    data: readData,
    ...(visitors
      ? { visitor: async who => visitorOf(await visitors.find(request.spaceId, request.environment, who)) }
      : {}),
    ...signing?.({ spaceId: request.spaceId, environment: request.environment }),
    ...(later.queue()
      ? {
          ...laterFor(later, {
            spaceId: request.spaceId,
            environment: request.environment,
            ...(request.at ? { at: request.at } : {}),
            ...(request.tenant ? { tenant: request.tenant } : {})
          }),
          laterIn: (tenant: RunTenant, asked: LaterRequest) =>
            laterFor(later, {
              spaceId: request.spaceId,
              environment: request.environment,
              ...(request.at ? { at: request.at } : {}),
              tenant
            }).later(asked)
        }
      : {}),
    ...(jobs
      ? {
          jobs: declared =>
            jobs.forRun(
              {
                spaceId: request.spaceId,
                environment: request.environment,
                ...(request.at ? { at: request.at } : {}),
                ...(request.user ? { user: request.user } : {}),
                ...(request.tenant ? { tenant: request.tenant } : {})
              },
              declared
            )
        }
      : {}),
    ...(realtime
      ? {
          publish: (topic: string, type: string, data: unknown) => realtime.publish(realtimeSpace, topic, type, data),
          grant: (topic: string, ttlSeconds?: number) => realtime.grant(realtimeSpace, topic, ttlSeconds),
          revoke: (topic: string, grant?: string) => realtime.revoke(realtimeSpace, topic, grant),
          ...(realtime.presence
            ? {
                presence: (topic: string) =>
                  realtime.presence?.(realtimeSpace, topic) ??
                  Promise.reject(new Error('This server counts nobody on its channels'))
              }
            : {})
        }
      : {})
  });
};

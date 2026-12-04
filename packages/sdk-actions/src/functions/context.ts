import { fetchOutbound } from '@plitzi/sdk-kernel/outbound';
import { tenantFeaturesOf, tenantPlanOf } from '@plitzi/sdk-shared/tenants';
import { tenantSeatsOf } from '@plitzi/sdk-shared/tenants/billing';

import { oldCredentialMessage, withFormFields, withValues } from './credential';
import { noOAuth, oauthFor } from './oauth';
import { pluginKvPrefix, pluginSigned } from './scope';
import { prefixKv } from '../engine/runtime/namespaceKv';
import { countRate, refusedOver } from '../engine/runtime/rateLimit';
import { NO_REALTIME } from '../engine/tasks/realtime';

import type { FunctionScope } from './scope';
import type { ActionTaskContext } from '../engine/types';
import type { FunctionJobManifest, FunctionOAuthConnection, RunUser } from '@plitzi/sdk-shared';
import type {
  FunctionContext,
  FunctionFetch,
  FunctionJobs,
  FunctionTenant,
  FunctionUser
} from '@plitzi/sdk-shared/functions';

/**
 * Whether `hostname` is one the space declared: exactly, or under a `*.` wildcard (`*.example.com` is every subdomain of
 * it, and not `example.com` itself).
 */
const hostAllowed = (hostname: string, hosts: readonly string[]): boolean => {
  const host = hostname.toLowerCase();

  return hosts.some(entry => {
    const allowed = entry.toLowerCase();

    return allowed.startsWith('*.') ? host.endsWith(allowed.slice(1)) : host === allowed;
  });
};

const userOf = ({ id, username, email, verified, permissions, roles }: RunUser): FunctionUser => ({
  id,
  username,
  email,
  verified,
  permissions,
  roles
});

/**
 * A function's `fetch`: only to the hosts the space declared, through the platform's outbound guard (the same rule and
 * the same run budget `http.request` goes through), and — with `credential` — its values written into the headers and
 * query parameters it names. The value is resolved here and never handed to the code. Nothing else of the request is a
 * template: a visitor's text is in it, and must reach the host as they typed it.
 */
const functionFetch =
  (ctx: ActionTaskContext, hosts: readonly string[], scope?: FunctionScope): FunctionFetch =>
  async (input, init = {}) => {
    const placement: unknown = init.credential;
    if (typeof placement === 'string') {
      throw new Error(oldCredentialMessage(placement, init.headers));
    }

    // The space's credentials are the space's: a plugin it uses was trusted to draw, not to spend them.
    if (init.credential && scope) {
      throw new Error(`A plugin's functions name no credential of the space's ("${init.credential.name}")`);
    }

    const credential = init.credential ? await ctx.credential(init.credential.name) : undefined;
    if (init.credential && !credential) {
      throw new Error(`Credential "${init.credential.name}" is not available for this space`);
    }

    let url: URL;
    try {
      url = new URL(typeof input === 'string' ? input : input.href);
    } catch {
      throw new Error('A function fetches an absolute URL');
    }

    if (!hostAllowed(url.hostname, hosts)) {
      throw new Error(`"${url.hostname}" is not among the hosts this space's functions may reach (allow.hosts)`);
    }

    const headers: Record<string, string> = { ...init.headers };
    let body = init.body;
    if (init.credential && credential) {
      const { name } = init.credential;
      const written = new Set(Object.keys(headers).map(header => header.toLowerCase()));
      for (const [header, template] of Object.entries(init.credential.headers ?? {})) {
        if (written.has(header.toLowerCase())) {
          throw new Error(`The header "${header}" is written by the request and by credential "${name}": keep one`);
        }

        headers[header] = withValues(template, name, credential);
      }

      for (const [parameter, template] of Object.entries(init.credential.query ?? {})) {
        if (url.searchParams.has(parameter)) {
          throw new Error(`The query parameter "${parameter}" is in the URL and in credential "${name}": keep one`);
        }

        url.searchParams.set(parameter, withValues(template, name, credential));
      }

      if (init.credential.form) {
        body = withFormFields(body, headers, init.credential.form, name, credential);
      }
    }

    return fetchOutbound(
      ctx.fetch,
      url,
      {
        method: init.method ?? 'GET',
        headers,
        body,
        signal: init.signal ? AbortSignal.any([ctx.signal, init.signal]) : ctx.signal
      },
      ctx.outbound
    );
  };

/**
 * How the values a function logs read as one line — the one formatting of it, for native functions and for the
 * sandbox's, whose guest only makes each value safe to send.
 */
export const lineOf = (values: readonly unknown[]): string =>
  values
    .map(value => {
      if (typeof value === 'string') {
        return value;
      }

      if (value instanceof Error) {
        return `${value.name}: ${value.message}`;
      }

      if (value === undefined || typeof value === 'function' || typeof value === 'symbol') {
        return typeof value;
      }

      try {
        return JSON.stringify(value);
      } catch {
        return Object.prototype.toString.call(value);
      }
    })
    .join(' ');

const unavailable = (what: string) => () => Promise.reject(new Error(`${NO_REALTIME} (${what})`));

const unsigned = () => Promise.reject(new Error('This server signs nothing: its actions were given no signingSecret'));

const noJobs = () => Promise.reject(new Error('This server runs no jobs: nothing can be set to run later'));

/** `ctx.jobs` where there is none to give: a server with no queue, or a plugin's code — the space's jobs are the space's. */
const noFunctionJobs = (why: string): FunctionJobs => {
  const refused = () => Promise.reject(new Error(why));

  return { start: refused, get: refused, pause: refused, resume: refused, cancel: refused };
};

/**
 * A plugin reads none of its space's data. The space keeps there what its pages must not carry, and a plugin was trusted
 * to draw, not with what the space keeps — the same line as its credentials: handed the data, its `fetch` could send
 * it to any host the plugin declared.
 */
const noData = (file: string) =>
  Promise.reject(new Error(`The functions of a plugin read none of the data of its space ("${file}")`));

/**
 * The run's tenant with what its plan holds now: read off the store as the code starts, never carried with the run — a
 * job set from a page runs days later under the plan of that day. A tenant gone, or a store that keeps none, holds no
 * feature.
 */
const functionTenantOf = async (ctx: ActionTaskContext): Promise<FunctionTenant | undefined> => {
  if (!ctx.tenant) {
    return undefined;
  }

  const { id, slug } = ctx.tenant;
  const [contract, record] = ctx.tenants ? await Promise.all([ctx.tenants.contract(), ctx.tenants.get(id)]) : [];
  if (!contract || !record) {
    return { id, slug, features: [] };
  }

  const plan = tenantPlanOf(contract, record.plan);
  const seats = tenantSeatsOf(contract, record.plan, record.billing);

  return {
    id,
    slug,
    ...(plan === undefined ? {} : { plan }),
    features: tenantFeaturesOf(contract, record.plan),
    ...(seats === undefined ? {} : { seats })
  };
};

/**
 * What a space's code is handed, built from the run's own context: the one place a {@link FunctionContext} is made.
 * A self-hosted server hands it to the code directly; the platform answers the sandbox's calls with it. With a `scope`,
 * it is a plugin's code, and gets the plugin's corner of the space (`./scope`).
 */
export const functionContextFor = async (
  ctx: ActionTaskContext,
  hosts: readonly string[],
  scope?: FunctionScope,
  oauth: Readonly<Record<string, FunctionOAuthConnection>> = {},
  jobs: Readonly<Record<string, FunctionJobManifest>> = {}
): Promise<FunctionContext> => {
  const tenant = await functionTenantOf(ctx);
  const shared = {
    spaceId: ctx.spaceId,
    environment: ctx.environment,
    runId: ctx.runId,
    trigger: ctx.trigger,
    callerId: ctx.callerId,
    ...(ctx.user ? { user: userOf(ctx.user) } : {}),
    // The tenant the run is for: `ctx.kv` and the realtime topics are its already; this is for the code's own reads.
    ...(tenant ? { tenant } : {}),
    fetch: functionFetch(ctx, hosts, scope),
    log: (...values: unknown[]) => ctx.log(lineOf(values)),
    emit: ctx.emit,
    signal: ctx.signal
  };

  if (!scope) {
    return {
      ...shared,
      kv: ctx.kv,
      rateLimit: async (bucket, limit) => refusedOver(await countRate(ctx.kv, ctx.callerId, bucket, limit), limit),
      sign: ctx.sign ?? unsigned,
      verify: ctx.verify ?? unsigned,
      publish: ctx.publish ?? unavailable('publish'),
      presence: ctx.presence ?? unavailable('presence'),
      visitors: {
        get:
          ctx.visitor ??
          (() =>
            Promise.reject(new Error('This server tells no visitor apart: it was given no adapters.users.visitors')))
      },
      grant: ctx.grant ?? unavailable('grant'),
      revoke: ctx.revoke ?? unavailable('revoke'),
      later: ctx.later ?? noJobs,
      cancelLater: ctx.cancelLater ?? noJobs,
      data: ctx.data,
      jobs: ctx.jobs ? ctx.jobs(jobs) : noFunctionJobs('This server runs no jobs: its actions have no queue'),
      oauth: oauthFor(ctx, oauth, url => {
        if (!hostAllowed(url.hostname, hosts)) {
          throw new Error(`"${url.hostname}" is not among the hosts this space's functions may reach (allow.hosts)`);
        }
      })
    };
  }

  // A plugin's corner of the space: its own keys and counters, signatures only it verifies, no channel of the space's and
  // none of its data.
  const kv = prefixKv(ctx.kv, pluginKvPrefix(scope.plugin));
  const { sign, verify } = ctx;
  const noChannel = () =>
    Promise.reject(new Error('The functions of a plugin reach none of the realtime channels of its space'));
  // The space's actions are the space's: a plugin starts none of them, now or later.
  const noLater = () =>
    Promise.reject(new Error('The functions of a plugin set none of the actions of its space to run'));

  return {
    ...shared,
    kv,
    rateLimit: async (bucket, limit) => refusedOver(await countRate(kv, ctx.callerId, bucket, limit), limit),
    sign: sign ? value => sign(pluginSigned(scope.plugin, value)) : unsigned,
    verify: verify ? (value, signature) => verify(pluginSigned(scope.plugin, value), signature) : unsigned,
    publish: noChannel,
    presence: noChannel,
    // The space's people are the space's: a plugin draws what its page hands it, and reads none of them.
    visitors: {
      get: () => Promise.reject(new Error('The functions of a plugin read none of the people of its space'))
    },
    grant: noChannel,
    revoke: noChannel,
    later: noLater,
    cancelLater: noLater,
    data: noData,
    jobs: noFunctionJobs('The functions of a plugin start none of the jobs of its space'),
    // The space's OAuth connections act for its visitors with its app: a plugin was trusted to draw, not to act for them.
    oauth: noOAuth('The functions of a plugin make none of the OAuth connections of its space')
  };
};

import { placeServed } from '@plitzi/sdk-kernel/deployment';
import { revisionResolverOf } from '@plitzi/sdk-kernel/deployment';
import { requestOrigin, requestAuthority } from '@plitzi/sdk-kernel/http';
import { onAbort } from '@plitzi/sdk-kernel/http';
import { resolveDebugAuthorization } from '@plitzi/sdk-kernel/identity';
import { serverLog } from '@plitzi/sdk-kernel/log';
import { triggerAccess } from '@plitzi/sdk-shared/actions';
import { forcedFlagsFor, keptRollout } from '@plitzi/sdk-shared/flags';

import { openStream, wantsStream } from './stream';
import { keepCall } from '../jobs/calls';
import { ActionRunError } from '../runtime/errors';
import { precheckRun } from '../runtime/precheck';
import { reportReject } from '../runtime/report';
import { runTenantOf } from '../runtime/tenant';
import { triggerParams } from '../runtime/triggers';

import type { EngineServerConfig } from '../../types';
import type { ActionsModule } from '../module';
import type { ActionRunResult } from '../types';
import type { RawResponse } from '@plitzi/sdk-kernel/http';
import type { SSRRequest, SSRResponseHelpers } from '@plitzi/sdk-kernel/types';
import type {
  ActionCallRequest,
  ActionEntry,
  ActionErrorReason,
  ActionRejectReason,
  ElementInteraction,
  SSRUser
} from '@plitzi/sdk-shared';

export type ActionCallDeps = {
  req: SSRRequest;
  res: SSRResponseHelpers;
  /** The raw response, for the streaming path alone: SSE cannot go through the one-shot helpers. */
  raw: RawResponse;
  config: EngineServerConfig;
  module: ActionsModule;
  /** The request's own signal: a caller that hangs up stops the run rather than paying for it to finish. */
  signal: AbortSignal;
  /** Who is asking, for the single-flight key and for cancellation ownership. */
  callerId: string;
  lineage: string[];
};

/**
 * How a refusal reaches the caller.
 *
 * Every reason maps to a status the client can act on without parsing prose — a 409 means "your other run is still
 * going", a 429 means "come back", a 508 means "you built a loop". `recursion` is the one worth the unusual code:
 * 508 Loop Detected says exactly what happened, and anything else would read as a server fault.
 */
export const STATUS_BY_REASON: Record<ActionErrorReason, number> = {
  not_found: 404,
  disabled: 409,
  unauthenticated: 401,
  unverified: 403,
  forbidden: 403,
  invalid_input: 422,
  duplicate: 409,
  over_capacity: 429,
  // Payment Required: the plan's allowance for the period is spent — the refusal names the plan that has more.
  quota: 402,
  maintenance: 503,
  recursion: 508,
  timeout: 504,
  aborted: 499,
  failed: 500
};

const parseBody = (body: string | undefined): ActionCallRequest | undefined => {
  if (!body) {
    return undefined;
  }

  try {
    const parsed: unknown = JSON.parse(body);

    return parsed !== null && typeof parsed === 'object' ? (parsed as ActionCallRequest) : undefined;
  } catch {
    return undefined;
  }
};

const send = (res: SSRResponseHelpers, status: number, payload: Record<string, unknown>, runId?: string) => {
  res.setStatus(status);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  // A run reflects a mutation the caller just asked for, and its id is how they cancel or correlate it.
  res.setHeader('Cache-Control', 'no-store');
  if (runId) {
    res.setHeader('X-Plitzi-Run-Id', runId);
  }

  res.send(JSON.stringify(payload));
};

const fail = (res: SSRResponseHelpers, reason: ActionErrorReason, error: string, runId?: string) =>
  send(res, STATUS_BY_REASON[reason], { error, reason }, runId);

/**
 * Whether the caller may be told what the flow DID, as opposed to what it answered.
 *
 * The dev-tools Actions tab reads the trace, so this is the rule that decides what it can show — and it is the
 * action's own access rule, not the server's mode. An action open to everybody has already decided that starting
 * it is anybody's business, so its steps are too; one that asks for a session owes its steps to a session and to
 * nobody else. `devMode` on its own is not an answer to that question: it says this deployment is being built,
 * not that whoever just posted to the endpoint is the person building it.
 *
 * It is deliberately a second lock on a door `precheckRun` already shut — an anonymous call to a `session` action
 * never becomes a run. That is the point: the trace is the one part of the answer that carries the author's own
 * data, and the day a deployment mounts a trigger of its own is the day it stops being covered by the first lock.
 */
const mayReadTrace = (trigger: ElementInteraction, user?: SSRUser): boolean =>
  triggerAccess(triggerParams(trigger))?.mode === 'public' || user !== undefined;

/**
 * Handles an action-addressed call.
 *
 * The browser names an action and hands it inputs. Everything that decides whether the run may happen — the
 * document, the access rule, the input contract, the lineage — is the runner's, so a deployment mounting its own
 * trigger cannot end up with a weaker set of checks than this endpoint applies.
 */
export const handleActionCall = async (deps: ActionCallDeps): Promise<void> => {
  const { req, res, raw, config, module, signal, callerId, lineage } = deps;
  const { environment = 'main', spaceId, revision = 0, authoring } = req.ctx.spaceDeployment ?? {};
  if (typeof spaceId !== 'number') {
    fail(res, 'not_found', 'Invalid space deployment');

    return;
  }

  const tenant = runTenantOf(req);

  const body = parseBody(req.body);
  if (typeof body?.actionId !== 'string' || body.actionId === '') {
    fail(res, 'invalid_input', 'Expected { actionId, input }');

    return;
  }

  // Run the way a page's render runs it, asked of a development server alone: a render action no page uses yet tried
  // with its real fetch, hosts and limits — a run's tester imported the function into a probe of its own instead.
  if (body.trigger === 'render' && config.devMode !== true) {
    fail(res, 'forbidden', 'A render is run from the command line on a development server alone (devMode)');

    return;
  }

  const trigger = body.trigger === 'render' ? 'render' : 'call';

  /**
   * A call that never became a run, told to whoever keeps the deployment's records.
   *
   * The caller already learns the reason from the status and the payload — that is what makes a refusal
   * actionable for them. This is the other half: an author watching their own space see that calls are arriving
   * and being turned away, which is otherwise a thing only the browser's network tab knows.
   */
  const reject = (reason: ActionRejectReason, detail?: string) =>
    reportReject(config, {
      actionId: body.actionId,
      spaceId,
      environment,
      trigger,
      reason,
      callerId,
      ...(detail === undefined ? {} : { detail })
    });

  /**
   * As of the revision this page was published at. A page and the flows it calls ship together, or a page shipped
   * yesterday runs whatever the action says today. Worked out once, as the call arrives (`revisionResolverOf`): a
   * domain that follows its environment reads its latest NOW, and the action read, the run and a call kept for later
   * are that revision — a publish landing meanwhile is the next call's. Nothing published: none, and no action.
   */
  const asked = { environment, revision };
  const at = (await revisionResolverOf(config.adapters.space)(spaceId, asked)) ?? asked;
  // As the space answers it: what is wrong with a document is this handler's to refuse in its own words.
  const entry = (await config.adapters.space.action?.(spaceId, body.actionId, at)) as ActionEntry | undefined;
  if (!entry) {
    await reject('not_found', 'No action with this identifier at the revision being served');
    fail(res, 'not_found', 'Unknown action');

    return;
  }

  const limits = await module.limitsFor(spaceId, entry.document);
  const origin = requestOrigin(req);
  const input = body.input ?? {};
  const begin = {
    spaceId,
    environment,
    actionId: entry.id,
    callerId,
    input,
    ...(body.idempotencyKey ? { idempotencyKey: body.idempotencyKey } : {}),
    ttlMs: limits.timeoutMs
  };

  /**
   * The answer this key already produced, for a caller repeating itself after the first run finished.
   *
   * Only ever a key the caller NAMED: they told us which request this is, so answering the retry with what it
   * answered the first time is what they asked for. Not metered and not counted — nothing ran.
   */
  const replayed = await module.guards.replay(begin);
  if (replayed) {
    res.setHeader('X-Plitzi-Replayed', 'true');
    send(res, 200, { ...replayed, replayed: true }, replayed.runId);

    return;
  }

  // A call that may wait in the queue: one a page made and awaits as an answer — a stream has nothing to wait in.
  const keepable = trigger === 'call' && module.jobs !== undefined && !wantsStream(req.headers.accept);
  /**
   * Keeps the call, to run as the caller's the moment its code has a runner again, answering 202 with what reads it
   * back — rather than started and failed half-way.
   */
  const keep = async (): Promise<void> => {
    if (!module.jobs) {
      return;
    }

    const kept = await keepCall(module.jobs.queue, {
      spaceId,
      environment,
      actionId: entry.id,
      input,
      ...(req.ctx.user ? { user: req.ctx.user } : {}),
      callerId,
      ...(body.idempotencyKey ? { idempotencyKey: body.idempotencyKey } : {}),
      ...(origin ? { origin } : {}),
      ...(tenant ? { tenant } : {}),
      at
    });
    if ('refused' in kept) {
      await reject('over_capacity', kept.refused);
      fail(res, 'over_capacity', kept.refused);

      return;
    }

    serverLog.info('Action', `${entry.id} kept in the queue for space=${String(spaceId)}: no functions runner answers`);
    send(res, 202, { status: 'queued', jobId: kept.jobId, ticket: kept.ticket, runId: '', output: {} });
  };

  let run;
  let entryPoint;
  try {
    // Before anything is spent: a refusal here has taken no slot and no metering event.
    entryPoint = precheckRun(entry, { trigger, input, user: req.ctx.user, lineage }).trigger;
    // Its code has no runner to run on now: kept, to run as the caller's the moment one answers, rather than started
    // and failed half-way. A stream has nothing to wait in — it runs, and says how it went, as before.
    if (keepable && (await module.codeAway(spaceId, entry.document, at))) {
      await keep();

      return;
    }

    run = await module.guards.begin(begin);
  } catch (error) {
    const reason = error instanceof ActionRunError ? error.reason : 'failed';
    // The same call already running here: answered by that run, as it answers its own caller — nothing runs twice and
    // nothing is refused. Not metered, as nothing ran for it. One running on another replica is still a duplicate.
    const joined = reason === 'duplicate' ? module.guards.join(begin) : undefined;
    if (joined) {
      const answer = await joined;
      res.setHeader('X-Plitzi-Joined', 'true');
      if (answer) {
        send(
          res,
          200,
          {
            runId: answer.runId,
            status: answer.status,
            output: answer.output,
            ...(answer.error === undefined ? {} : { error: answer.error }),
            joined: true
          },
          answer.runId
        );
      } else {
        fail(res, 'failed', 'The same call was already running, and it ended with no answer');
      }

      return;
    }

    await reject(reason, error instanceof Error ? error.message : undefined);
    fail(res, reason, error instanceof Error ? error.message : 'Action refused');

    return;
  }

  // Metered before it runs and regardless of the outcome, because the work is spent either way. A run refused
  // above never reaches here: billing a 409 would only teach callers to retry harder.
  await config.adapters.metering?.meter?.({
    kind: 'server_action',
    cached: false,
    req,
    spaceId,
    environment,
    revision
  });

  const abortRun = () => run.controller.abort();
  const releaseAbort = onAbort(signal, abortRun);

  // Negotiated by the caller, and only for a run that is already allowed to start: everything above answers with a
  // status code, which a stream has already spent by the time it could say anything.
  const stream = wantsStream(req.headers.accept) ? openStream(raw, abortRun, run.runId) : undefined;

  /**
   * What a debugger may be told about this run, beside its answer.
   *
   * The OUTLINE — which steps ran, how each ended, where the flow broke — goes to a page whose debugging the
   * deployment authorized: a dev server, or a space that switched dev tools on for its own site. Nothing else gets
   * it, and it carries nothing a step was given or returned.
   *
   * The full TRACE, with every step's results, only to an authoring request or a development server: those results
   * can hold another visitor's data, and sending them to an authoring request is what puts a SERVER run in the same
   * Workflow debugger as a client one. Both are gated on the ACTION too — one behind a session tells an anonymous
   * caller nothing about its flow.
   *
   * Answered once the run is over, for the answer and for the failure alike: a run that died on its deadline is
   * exactly the one somebody is debugging.
   */
  const readsRun = mayReadTrace(entryPoint, req.ctx.user);
  const fullTrace = readsRun && (authoring === true || config.devMode === true);
  const showsOutline = async (): Promise<boolean> =>
    readsRun &&
    (fullTrace ||
      (await resolveDebugAuthorization(
        config,
        async () =>
          (await config.adapters.space.document(spaceId, placeServed(req.ctx.spaceDeployment), revision))?.schema
            .settings
      )));

  /**
   * The flags a tester forced on the page this call came from, so the flow sees the feature the page was drawn with.
   * Only for a page allowed to debug — the cookie is the visitor's own, and anywhere else it would let any of them
   * switch a feature on for the server too. The authorization is asked only when there is a cookie to honour.
   */
  const forcedFlags = await forcedFlagsFor({ cookie: req.headers.cookie, authority: requestAuthority(req) }, () =>
    resolveDebugAuthorization(
      config,
      async () =>
        (await config.adapters.space.document(spaceId, placeServed(req.ctx.spaceDeployment), revision))?.schema.settings
    )
  );

  let outcome;
  try {
    const result: ActionRunResult = await module.runAction({
      entry,
      input,
      spaceId,
      environment,
      trigger,
      user: req.ctx.user,
      ...(tenant ? { tenant } : {}),
      callerId,
      ...(origin ? { origin } : {}),
      runId: run.runId,
      lineage,
      at,
      ...(forcedFlags ? { forcedFlags } : {}),
      rolloutBuckets: keptRollout(req.headers.cookie, requestAuthority(req)),
      signal: run.controller.signal,
      ...(stream
        ? {
            emit: chunk => stream.send({ event: 'data', data: { chunk } }),
            onNode: (id, status) => stream.send({ event: 'node', data: { id, status } })
          }
        : {})
    });

    outcome = result;
    const outline = await showsOutline();

    if (stream) {
      stream.send({
        event: 'done',
        data: {
          runId: result.runId,
          status: result.status,
          output: result.output,
          ...(result.error === undefined ? {} : { error: result.error }),
          ...(result.code === undefined ? {} : { code: result.code }),
          ...(outline ? { steps: result.steps } : {})
        }
      });
      stream.close();

      return;
    }

    const payload: Record<string, unknown> = {
      runId: result.runId,
      status: result.status,
      output: result.output,
      // The reason a step wrote for the caller (`ActionRefusal`), and its code; no other failure's leaves the server.
      ...(result.error === undefined ? {} : { error: result.error }),
      ...(result.code === undefined ? {} : { code: result.code })
    };
    if (outline) {
      payload.steps = result.steps;
    }

    if (fullTrace) {
      payload.trace = result.trace;
    }

    send(res, 200, payload, result.runId);
  } catch (error) {
    const reason = error instanceof ActionRunError ? error.reason : 'failed';
    const message = error instanceof ActionRunError ? error.message : 'Action failed';
    if (!(error instanceof ActionRunError)) {
      // A provider's own message can carry its URL or internal details, so the caller gets a flat failure and the
      // detail stays in the server's log.
      serverLog.error('Actions', 'run failed', error);
    }

    // A run that STARTED and then hit a ceiling took steps on the way there, and they are the only account of what it
    // managed to do before it died. Carried by the error itself; a refusal that never became a run has none.
    const steps = error instanceof ActionRunError && error.steps && (await showsOutline()) ? error.steps : undefined;

    // Its runner went away as it started — the first call to find it so — and no step of it had done anything yet: it
    // is kept like the calls after it, rather than answered as a failure the page can do nothing about.
    const untouched =
      error instanceof ActionRunError && !error.steps?.some(step => step.phase === 'flow' && step.status === 'success');
    if (keepable && reason === 'over_capacity' && untouched && (await module.codeAway(spaceId, entry.document, at))) {
      await keep();

      return;
    }

    if (stream) {
      // The status line is long gone by the time a stream fails, so the failure travels as a frame. Same reason
      // vocabulary either way, so a client reads one shape.
      stream.send({
        event: 'error',
        data: { runId: run.runId, error: message, reason, ...(steps ? { steps } : {}) }
      });
      stream.close();

      return;
    }

    send(res, STATUS_BY_REASON[reason], { error: message, reason, ...(steps ? { steps } : {}) }, run.runId);
  } finally {
    releaseAbort();
    // With the answer, so a caller that named its own key and asks again gets what it already got rather than a
    // second run of the same intent.
    await module.guards.end(run, outcome);
  }
};

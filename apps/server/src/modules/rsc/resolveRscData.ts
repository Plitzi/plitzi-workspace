import { requestAuthority, requestOrigin } from '@plitzi/sdk-kernel/http';
import { onAbort } from '@plitzi/sdk-kernel/http';
import { serverLog } from '@plitzi/sdk-kernel/log';
import { evaluateRuleGroup } from '@plitzi/sdk-shared/conditions';
import { getSourceName } from '@plitzi/sdk-shared/dataSource/helpers';
import { resolveVariables } from '@plitzi/sdk-shared/dataSource/variables';
import { flagUserFromSSR, flagValues, keptRollout, resolveFlags } from '@plitzi/sdk-shared/flags';
import {
  collectServerElements,
  DEFAULT_DEFER_AFTER_MS,
  DEFAULT_ELEMENT_TIMEOUT_MS,
  headServerElements,
  inputProviders,
  inputReadings,
  isDeferred,
  isEssentialServerElement,
  isServerDataOn,
  pageAccessOf,
  pageAccessRefusal,
  RSC_DEFERRED,
  RSC_FAILED_STATUS,
  RSC_FAILURE,
  serverInputOf,
  serverProviderSource,
  serverWhenValues,
  whenOf,
  whenProviders,
  whenUnknownToServer,
  withholdPages
} from '@plitzi/sdk-shared/schema';

import { ExternalAnswerError } from './externalQueryReader';
import { matchRscPage } from './matchRscPage';
import { requestPaintedStateWithDefaults } from '../../helpers/paintedCookie';

import type { SSRPaintedDefaults } from '../../types/config';
import type { RscElementResolver } from '@plitzi/sdk-kernel/engine';
import type { SSRRequest } from '@plitzi/sdk-kernel/types';
import type { Element, Environment, Schema, SSRRscData, SSRUser } from '@plitzi/sdk-shared';
import type { FlagOverrides } from '@plitzi/sdk-shared/flags';
import type { ServerTemplateData } from '@plitzi/sdk-shared/schema';

export type ResolveRscDataOptions = {
  schema: Schema;
  req: SSRRequest;
  spaceId: number;
  environment: Environment;
  user: SSRUser | undefined;
  /**
   * Restricts resolution to these element ids (partial refresh), deferred ones included. Undefined resolves what the
   * page waits for: every server element but the deferred (`definition.defer`), which the browser asks for by id.
   */
  ids?: string[];
  resolveElement: RscElementResolver;
  /** The layers above the space that decide its flags for this request — see `SSRRscContext.flagOverrides`. */
  flagOverrides?: FlagOverrides;
  /**
   * Per-element budget: one slow provider must not hold the whole payload, and must not go on working once it
   * has. It is the PAGE's ceiling and it wins over the producer's own — an action allowed ten seconds of its own
   * is still cut off here, because a section is worth waiting for only as long as the visitor is. Configurable
   * per deployment as `rsc.elementTimeoutMs`.
   */
  timeoutMs?: number;
  /**
   * How long what the page waits for is waited for (no `ids`): an element with no `defer` of its own still resolving
   * then is sent as deferred (`RSC_DEFERRED`) — the browser asks for it — and goes on resolving to its budget, so the
   * browser's ask can join the same run. `false` waits each to its budget, and one past it is deferred all the same.
   * Never what the page's head or status reads (`headServerElements`), nor an element with `defer: false`.
   */
  deferAfterMs?: number | false;
  /** Whoever asked stopped waiting: every element still resolving is cancelled, as when its budget runs out. */
  signal?: AbortSignal;
  /** While developing: a failed element says why in its data (`RSC_FAILURE`), where its provider shows it. */
  sayFailures?: boolean;
  /** What a painted key starts as for an account the cookie holds none of (`paintedDefaults`). */
  paintedDefaults?: SSRPaintedDefaults;
};

/**
 * Whether a provider's failure is its service answering the request — the record not there (404), the visitor not let in
 * (401, 403), the question malformed — rather than the service failing: down, erroring (5xx), timing out (408) or
 * turning requests away under load (429). The first is an answer about this page, which draws the space's unavailable
 * page for nobody; the second is what an essential provider failing means.
 */
const answeredTheRequest = (reason: unknown): boolean => {
  const status = reason instanceof Error && 'status' in reason ? reason.status : undefined;

  return typeof status === 'number' && status >= 400 && status < 500 && status !== 408 && status !== 429;
};

/** An element that ran out of its budget — what the page waits for defers it, where one asked by id fails. */
class ElementBudgetExceeded extends Error {}

/** What an element resolved to when the page went without it. */
const DEFERRED = Symbol('deferred');

/**
 * Runs one element's resolution against its budget, and CANCELS it when the budget is gone.
 *
 * The race decides what the payload waits for; the abort decides what the server keeps doing. Racing alone left
 * the loser running to its own timeout — for actions, five more seconds of a held slot and an in-flight request
 * per element, for a page that was answered without it.
 */
const withBudget = async <T>(
  run: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number,
  label: string,
  asked?: AbortSignal
): Promise<T> => {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const releaseAsked = asked ? onAbort(asked, () => controller.abort()) : undefined;
  try {
    return await Promise.race([
      run(controller.signal),
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          // A cold start reading many sources is the usual reason. The space's author reads this as often as whoever
          // runs the server, and only the second may raise the knob — on a hosted platform nobody the author can ask
          // — so it says the fix both have: read what a schedule keeps, and the page waits for nothing.
          reject(
            new ElementBudgetExceeded(
              `RSC resolution timed out after ${timeoutMs}ms for ${label} — its section arrives empty. ` +
                `This server gives a section ${timeoutMs} ms (its \`rsc.elementTimeoutMs\`): a producer slower than ` +
                'that is better read from what a schedule keeps (`kv`, warmed by a `trigger: schedule` action), so the page waits for nothing.'
            )
          );
        }, timeoutMs);
      })
    ]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }

    releaseAsked?.();
  }
};

/**
 * Resolves the server-side data slices for the page addressed by `req`.
 *
 * The URL is matched against the schema's pages with the same matcher the client router uses, so the element set
 * and the route params are what the browser will see. Each `runtime: 'server'` element resolves independently:
 * a provider that fails or hangs costs its own slice and nothing else.
 */
export const resolveRscData = async ({
  schema,
  req,
  spaceId,
  environment,
  user,
  ids,
  resolveElement,
  flagOverrides,
  timeoutMs = DEFAULT_ELEMENT_TIMEOUT_MS,
  deferAfterMs = DEFAULT_DEFER_AFTER_MS,
  signal,
  sayFailures = false,
  paintedDefaults
}: ResolveRscDataOptions): Promise<SSRRscData> => {
  if (!isServerDataOn(schema)) {
    return {};
  }

  const match = matchRscPage(schema, req.path, user, req.ctx.spaceDeployment?.tenant !== undefined);
  if (!match) {
    return { serverData: {} };
  }

  const { pageId, routeParams } = match;
  // The data of a page this visitor may not see is theirs no more than its content is — but the layout around its
  // refusal is the site's, drawn for them as on every page: its providers are read (a run's withheld page drew its
  // header with a blank avatar and no inbox, every layout source "could not be reached").
  const withheld = pageAccessRefusal(pageAccessOf(schema.flat[pageId].attributes), user) !== undefined;
  // As the browser is sent it: the withheld page's own elements out, and the page the space draws in its place in.
  const drawn = withheld ? withholdPages(schema, user).schema : schema;

  // Against the page just matched, as the browser resolves them for it: an element a flag switched off is not drawn,
  // and its data must not travel in the payload regardless.
  const flags = flagValues(
    resolveFlags(
      schema.flags,
      {
        environment,
        hostname: req.hostname,
        routeParams,
        queryParams: req.query,
        user: flagUserFromSSR(user),
        // As the page render answered them — places it drew just now are not in the cookie yet — or as the cookie keeps
        // them, for a refresh of its own.
        rollout: req.ctx.rolloutBuckets ?? keptRollout(req.headers.cookie, requestAuthority(req))
      },
      flagOverrides
    )
  );
  // Every server element of the page, though only some are asked: a `when` reads the answer of another, asked or not.
  const all = collectServerElements(drawn, pageId, undefined, flags);
  const asked = ids ? new Set(ids) : undefined;
  const targets = asked ? all.filter(element => asked.has(element.id)) : all.filter(element => !isDeferred(element));
  if (targets.length === 0) {
    return { serverData: {} };
  }

  const painted = await requestPaintedStateWithDefaults(
    req,
    schema.settings,
    { spaceId, environment, account: user?.id },
    paintedDefaults
  );
  // Resolved once for the page, as the browser resolves them for it: the variables for this host and this address.
  const templateData: ServerTemplateData = {
    variables: resolveVariables(schema.variables, {
      routeParams,
      queryParams: req.query,
      hostname: req.hostname,
      environment
    }),
    routeParams,
    queryParams: req.query,
    origin: requestOrigin(req) || `${req.protocol}://${req.hostname}`,
    // The state the page starts from, as the render reads it: a provider asks with what the page is drawn with.
    paintedKeys: painted.keys,
    state: painted.state ?? {}
  };
  const byId = new Map(all.map(element => [element.id, element] as const));
  const serverIds = new Set(byId.keys());
  const resolving = new Map<string, Promise<unknown>>();
  // How each element's bound input was read, said beside its failure: a refused input named its field, not its source.
  const readingsOf = new Map<string, string[]>();
  const resolveOne = (element: Element, chain: readonly string[]): Promise<unknown> => {
    const started = resolving.get(element.id);
    if (started) {
      return started;
    }

    const run = async (): Promise<unknown> => {
      // The answers of the server providers it reads, each resolved first — the one it is waiting in the chain of
      // left out: two that read each other are read in the order they come, the later seeing nothing of the other.
      const answersOf = async (ids: readonly string[], what: string) =>
        Object.fromEntries(
          await Promise.all(
            ids
              .filter(id => id !== element.id && !chain.includes(id))
              .map(async id => {
                const other = byId.get(id);
                const answer = other
                  ? await resolveOne(other, [...chain, element.id]).catch((reason: unknown) => {
                      // An asked one's failure is said with the rest; one read only for this element, here.
                      if (asked && !asked.has(id)) {
                        serverLog.warn(
                          'RSC',
                          `element ${element.id}'s ${what} reads ${id}, which failed to resolve`,
                          reason
                        );
                      }

                      return undefined;
                    })
                  : undefined;

                return [id, { answer, singleRecord: other?.attributes.singleRecord === true }] as const;
              })
          )
        );

      // A `when` read in the browser alone — a state, a variable — is not the page server's to decide: resolved, as
      // authoring warns (`server-when-unknown`). One it knows all of waits for the providers it reads, in turn.
      const gate = whenOf(element);
      if (gate && whenUnknownToServer(gate, schema.flat, serverIds).length === 0) {
        const values = serverWhenValues({
          routeParams,
          queryParams: req.query,
          pageId,
          user,
          answers: await answersOf(whenProviders(gate, serverIds), '`when`')
        });
        if (!evaluateRuleGroup(gate, values)) {
          return undefined;
        }
      }

      // Its bound input, as the browser resolves it: the address, and the answers of the server providers it reads.
      const reads = await answersOf(inputProviders(element, serverIds), 'input');
      const address = { routeParams, queryParams: req.query };
      const providers = Object.fromEntries(
        Object.entries(reads).map(([id, { answer, singleRecord }]) => [
          getSourceName('apiContainer', id),
          serverProviderSource(answer, singleRecord)
        ])
      );
      const input = serverInputOf(element, address, providers);
      readingsOf.set(element.id, inputReadings(element, address, providers));

      return withBudget(
        elementSignal =>
          resolveElement({
            element,
            input,
            flat: schema.flat,
            routeParams,
            queryParams: req.query,
            templateData,
            req,
            spaceId,
            environment,
            user,
            signal: elementSignal
          }),
        timeoutMs,
        `element ${element.id}`,
        signal
      );
    };
    const promise = run();
    resolving.set(element.id, promise);

    return promise;
  };

  // What the page waits for may go without what is slow — never what its head or status reads.
  const heads = asked ? undefined : headServerElements(schema.flat[pageId], all);
  // An essential one is waited for whole: the page cannot go without it (`isEssentialServerElement`).
  const autoDefers = (element: Element): boolean =>
    heads !== undefined &&
    !heads.has(element.id) &&
    element.definition.defer !== false &&
    !isEssentialServerElement(element);
  /** What each element resolved to, once it did: one the page went without, but waited for anyway, is in it. */
  const resolved = new Map<string, unknown>();
  const settle = async (element: Element): Promise<unknown> => {
    const running = resolveOne(element, []).then(data => {
      resolved.set(element.id, data);

      return data;
    });
    if (!autoDefers(element)) {
      return running;
    }

    const pastBudget = running.catch((reason: unknown) => {
      if (reason instanceof ElementBudgetExceeded) {
        serverLog.warn(
          'RSC',
          `element ${element.id} took longer than its ${String(timeoutMs)} ms: the page went without it, and the browser asks for it`
        );

        return DEFERRED;
      }

      throw reason;
    });
    if (deferAfterMs === false || deferAfterMs >= timeoutMs) {
      return pastBudget;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    const waited = new Promise<typeof DEFERRED>(resolve => {
      timer = setTimeout(() => resolve(DEFERRED), deferAfterMs);
    });
    try {
      return await Promise.race([pastBudget, waited]);
    } finally {
      clearTimeout(timer);
    }
  };

  const settled = await Promise.allSettled(
    targets.map(async element => ({ id: element.id, data: await settle(element) }))
  );

  /** What failed for this page — never a refusal of its visitor — for the page server to know (`SSRRscData.failed`). */
  const failed: { id: string; slow: boolean }[] = [];
  const serverData = settled.reduce<Record<string, unknown>>((acum, result, index) => {
    if (result.status === 'rejected') {
      // Nobody is waiting for it any more: not a failure of the element.
      if (!signal?.aborted) {
        const reason: unknown = result.reason;
        if (
          !(reason instanceof Error && 'refused' in reason && reason.refused === true) &&
          !answeredTheRequest(reason)
        ) {
          failed.push({ id: targets[index].id, slow: reason instanceof ElementBudgetExceeded });
        }

        const readings = readingsOf.get(targets[index].id) ?? [];
        const itsInput = readings.length > 0 ? ` — its input: ${readings.join('; ')}` : '';
        // An action that refused this visitor did its job: one line of why, no stack; anything else is an error.
        if (reason instanceof Error && 'refused' in reason && reason.refused === true) {
          serverLog.warn('RSC', `element ${targets[index].id}: ${reason.message}${itsInput}`);
        } else {
          serverLog.error('RSC', `element ${targets[index].id} failed to resolve${itsInput}`, reason);
        }

        // A refusal's words are the visitor's, as `/_action` answers them: said where the page reads them, everywhere.
        // Anything else only while developing — the provider shows why, not "could not be reached".
        const said =
          reason instanceof Error && 'said' in reason && typeof reason.said === 'string' ? reason.said : undefined;
        const why =
          said ?? (sayFailures ? `${reason instanceof Error ? reason.message : String(reason)}${itsInput}` : undefined);
        // The status an address answered is said everywhere, as the browser's request says it: never its body.
        const status = reason instanceof ExternalAnswerError ? reason.status : undefined;
        if (why !== undefined || status !== undefined) {
          acum[targets[index].id] = {
            ...(why !== undefined ? { [RSC_FAILURE]: why } : {}),
            ...(status !== undefined ? { [RSC_FAILED_STATUS]: status } : {})
          };
        }
      }

      return acum;
    }

    const { id } = result.value;
    // Gone without, but answered by the time the page goes — another element read it, and the page waited for that one.
    const data = result.value.data === DEFERRED && resolved.has(id) ? resolved.get(id) : result.value.data;
    if (data === DEFERRED) {
      acum[id] = { [RSC_DEFERRED]: true };
    } else if (data !== undefined) {
      acum[id] = data;
    }

    return acum;
  }, {});

  return { serverData, ...(failed.length > 0 ? { failed } : {}) };
};

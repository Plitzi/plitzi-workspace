import { authFailureFromResponse, reportAuthFailure } from '@plitzi/sdk-shared/auth';
import { toInteractionCallback } from '@plitzi/sdk-shared/authoring';
import { csrfFetch } from '@plitzi/sdk-shared/csrf';
import { isPageHost, maintenanceAnswered, reportSpaceMaintenance } from '@plitzi/sdk-shared/maintenance';
import { invalidateAfterWrite, queryCache, requestKey } from '@plitzi/sdk-shared/queries';

import { webHookSpec } from './webHookSpec';

import type { InteractionCallback } from '@plitzi/sdk-shared';

type WebHookParams = {
  url: string;
  method: string;
  /** The fields to send — or, left as the step's default, the empty text. */
  body: Record<string, string | Blob> | string;
  authorizationToken: string;
  /** Extra headers, by name — or, left as the step's default, the empty text. Values are what the templates resolved to. */
  headers?: Record<string, unknown> | string | null;
  credentials: RequestCredentials;
  cache?: boolean | string;
  staleTime?: number | string;
  invalidateQueries?: string;
  invalidateElements?: string[];
};

/** What the endpoint answered: its status, and its body read as JSON (empty when it is not JSON). */
type WebHookResponse = { status: number; data: unknown };

/** The methods that only read: a webhook sent with any other one may have changed what the page's requests answer. */
const READ_METHODS = new Set(['GET', 'HEAD']);

/** Neither carries a body; `fetch` refuses one on a GET or a HEAD, and a DELETE is sent without one by convention. */
const BODILESS_METHODS = new Set(['GET', 'HEAD', 'DELETE']);

/** Seconds as the editor stores them; anything unreadable is the default the step declares. */
const toMilliseconds = (seconds: unknown): number => {
  const value = Number(seconds);

  return (Number.isFinite(value) && value >= 0 ? value : Number(webHookSpec.params.staleTime.default)) * 1000;
};

const authorizationOf = (token: string): Record<string, string> => (token ? { Authorization: `Bearer ${token}` } : {});

/**
 * The fields a write sends. A body left empty is the step's default, the empty text — and sent as JSON that was the
 * text `""`, which an endpoint reading JSON refuses with a 400: a button that looked like it did nothing. Nothing to
 * send has one reading, the empty object.
 */
const fieldsOf = (body: WebHookParams['body'] | null | undefined): Record<string, string | Blob> =>
  typeof body === 'object' && body !== null ? body : {};

/**
 * The headers the author asked for, by name — and never the two the step owns.
 *
 * `Authorization` is `authorizationToken`'s, and the content type follows the body: JSON, or a multipart form whose
 * boundary only `fetch` can write. A header named here for either would be one of two answers to the same question.
 */
const OWNED_HEADERS = new Set(['authorization', 'content-type']);

const headersOf = (given: WebHookParams['headers']): Record<string, string> =>
  typeof given === 'object' && given !== null
    ? Object.fromEntries(
        Object.entries(given).flatMap(([name, value]) =>
          (typeof value === 'string' || typeof value === 'number') &&
          value !== '' &&
          !OWNED_HEADERS.has(name.toLowerCase())
            ? [[name, String(value)]]
            : []
        )
      )
    : {};

const send = async (
  params: WebHookParams,
  method: string,
  /** The flow's: a run superseded by a newer one (`whileRunning: 'latest'`) stops waiting for the answer. */
  signal?: AbortSignal,
  retried = false
): Promise<WebHookResponse> => {
  const { url, authorizationToken, headers: extra, body: given, credentials } = params;
  const body = fieldsOf(given);
  const multipart = Object.values(body).some(value => value instanceof Blob);
  const headers: Record<string, string> = {
    ...headersOf(extra),
    // A form with a file carries no content type of ours: `fetch` writes `multipart/form-data` WITH the boundary the
    // parts are split by. Setting it by hand sent the type without one, and no server could read the upload.
    ...(multipart ? {} : { 'Content-Type': 'application/json' }),
    ...authorizationOf(authorizationToken)
  };

  const fetchOptions: RequestInit = { method, headers, credentials, ...(signal ? { signal } : {}) };
  if (!BODILESS_METHODS.has(method)) {
    if (!multipart) {
      fetchOptions.body = JSON.stringify(body);
    } else {
      const formData = new FormData();
      Object.entries(body).forEach(([key, value]) => {
        formData.append(key, value);
      });

      fetchOptions.body = formData;
    }
  }

  // Any answer is one — a 404 or a 401 is what the next step reads (`{{ login.response.status }}`). No answer at all
  // (offline, refused, blocked by CORS) is the step failing: it used to report success with nothing in it, and the
  // flow carried on as if the request had been made.
  // A write to the deployment's own API echoes the CSRF token it asks for, renewed when it ran out (`csrfFetch`).
  const res = await csrfFetch(url, fetchOptions).catch((error: unknown) => {
    throw new Error(`${method} ${url} got no answer: ${error instanceof Error ? error.message : String(error)}`);
  });

  let data: unknown = '';
  try {
    data = await res.json();
  } catch {
    // A body that is not JSON — or no body — answers with an empty `data`, and the status still says what happened.
  }

  // A refused credential is said to auth, which renews the session or ends it now rather than at its next check — a
  // tab back after its token's life clicked a button and was answered "Authentication required" by a session that one
  // renewal later was good. Renewed because of it, a request whose credential is the session's cookie is asked again,
  // once, with the cookie the renewal set; one that carries its own token (`authorizationToken`) carries the same one
  // again, so it is answered as it was. A refused request never ran: asking it again repeats nothing.
  // A route of the space's own, refused for its maintenance since the page was drawn: the page loads that page.
  if (maintenanceAnswered(res.status, data) && isPageHost(url)) {
    reportSpaceMaintenance({ url });
  }

  const reason = authFailureFromResponse(res.status, data);
  if (reason && (await reportAuthFailure({ reason, url })) && !retried && !authorizationToken && !signal?.aborted) {
    return send(params, method, signal, true);
  }

  return { status: res.status, data };
};

const webHook: InteractionCallback<WebHookParams> = toInteractionCallback<WebHookParams>(
  'webHook',
  webHookSpec,
  async (params, context) => {
    const method = (params.method || 'get').toUpperCase();

    if (READ_METHODS.has(method)) {
      if (params.cache !== true && params.cache !== 'true') {
        return { response: await send(params, method, context?.signal) };
      }

      // A cached read is shared with whoever else asks the same thing, so one flow stopping does not stop it.
      const key = requestKey({
        method,
        url: params.url,
        credentials: params.credentials,
        // Every header that can change the answer, or two reads with different keys would share one.
        headers: { ...headersOf(params.headers), ...authorizationOf(params.authorizationToken) }
      });
      const response = await queryCache.fetchQuery<WebHookResponse>(key, {
        meta: { url: params.url },
        fetcher: () => send(params, method),
        staleTime: toMilliseconds(params.staleTime),
        isCacheable: answer => answer.status < 400
      });

      return { response };
    }

    const response = await send(params, method, context?.signal);
    if (response.status >= 200 && response.status < 300) {
      void invalidateAfterWrite({
        mode: params.invalidateQueries,
        fallback: 'origin',
        elements: params.invalidateElements,
        url: params.url
      });
    }

    return { response };
  }
);

export default webHook;

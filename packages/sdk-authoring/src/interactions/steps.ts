import { BUILTIN_GLOBAL_CALLBACKS } from './globalCallbacks';
import { AuthoringError } from '../schema/codes';
import { named, whenFailed } from '../schema/flows';

import type { StepSpec } from '../schema/types';
import type { BuiltinGlobalCallback } from '@plitzi/sdk-shared/authoring';

/**
 * The steps a flow is made of, as functions.
 *
 * Three things go wrong when a step is written as a literal, and all three are silent. The `type` and the `on`
 * have to agree — a global callback registers under its SOURCE MODULE (`state`, `auth`, `actions`), an element
 * callback under an element's id, and a utility under nothing at all — so a step that names the wrong one
 * resolves to no function and the flow simply stops doing anything. There are two different `setState`s, one
 * global and one per element, with different params. And an invented param name is dropped on the way in.
 *
 * A builder answers all three from the declaration the source already published: the source module is looked up,
 * the type is fixed, and the params are typed.
 */

const globalStep = (action: string, params: Record<string, unknown> = {}): StepSpec => {
  const declared = BUILTIN_GLOBAL_CALLBACKS[action] as BuiltinGlobalCallback | undefined;
  // A builder naming an action no source declares would otherwise write a step that resolves to nothing at run
  // time, which is the exact failure this module exists to remove — so it is refused where it is written.
  if (!declared) {
    throw new AuthoringError(
      'global-callback-undeclared',
      `No source declares the global callback "${action}". Declared: ${Object.keys(BUILTIN_GLOBAL_CALLBACKS).sort().join(', ')}.`
    );
  }

  return {
    type: 'globalCallback',
    action,
    title: declared.title,
    // Where the runtime looks the callback up: the module that registered it, never the element the flow sits on.
    on: declared.source,
    params
  };
};

/**
 * What `setState` can store a value as — the state source's own `type` options, spelled once for the type system. A
 * test holds the two to the same list: this one had lost `json`, so storing a row or an object was a compile error in
 * exactly the place the runtime and the docs said to do it.
 */
export const SET_STATE_TYPES = ['boolean', 'number', 'text', 'json'] as const;

/**
 * Writes `runtime.state.<key>`. NOT the element `setState`, which changes one element's own attribute.
 *
 * `json` stores an object or a list: `value: '{{ list_rows.item }}'` keeps the row itself, not its text.
 */
export const setState = (params: { key: string; type: (typeof SET_STATE_TYPES)[number]; value: unknown }): StepSpec =>
  globalStep('setState', params);

/** A number a step adds or ends at: written as is, or a template expression (`'apiContainer_site.data.products|length'`). */
type StepNumber = number | string;

const operand = (value: StepNumber): string => (typeof value === 'number' ? String(value) : `(${value})`);

/** A state key's name as a template reads it — a key with a dash or a dot in it is read by index. */
const stateRead = (key: string): string =>
  /^[A-Za-z_]\w*$/.test(key) ? `state.${key}` : `state[${JSON.stringify(key)}]`;

/**
 * Moves a number in state round a cycle of `length` — the slide after the last is the first, the one before the first
 * the last: `cycleState({ key: 'slide', length: 3 })` is "next", `by: -1` "previous". `length` is a number, or an
 * expression for one (`'apiContainer_site.data.slides|length'`). The same `setState` written out, without the
 * arithmetic in a template.
 */
export const cycleState = (params: { key: string; length: StepNumber; by?: StepNumber }): StepSpec => {
  const length = operand(params.length);

  return setState({
    key: params.key,
    type: 'number',
    value: `{{ (((${stateRead(params.key)} ?? 0) + ${operand(params.by ?? 1)}) % ${length} + ${length}) % ${length} }}`
  });
};

/**
 * Moves a number in state by `by`, stopping at `min` and `max` rather than going round — "show 40 more" up to the
 * total. Each bound a number or an expression for one, as in {@link cycleState}.
 */
export const stepState = (params: { key: string; by: StepNumber; min?: StepNumber; max?: StepNumber }): StepSpec => {
  const moved = `(${stateRead(params.key)} ?? 0) + ${operand(params.by)}`;
  const floored = params.min === undefined ? moved : `max(${operand(params.min)}, ${moved})`;
  const bounded = params.max === undefined ? floored : `min(${operand(params.max)}, ${floored})`;

  return setState({ key: params.key, type: 'number', value: `{{ ${bounded} }}` });
};

/**
 * Flips `runtime.state.<key>` — expand and collapse, open and close, from ONE step on ONE trigger.
 *
 * The alternative — two `setState` steps under `when` conditions that are complements of each other — undoes itself:
 * each step reads the state as it is when it runs, so the second sees what the first just wrote and writes it back.
 * Anything not already `true` counts as false, so a key nobody has set yet flips ON first: for something shown by
 * default, name the key for hiding it (`sidebarCollapsed`), so its absence means shown.
 */
export const toggleState = (params: { key: string }): StepSpec => globalStep('toggleState', params);

/**
 * Adds to the list at `runtime.state.<key>`, creating it if it is not there.
 *
 * The operation that makes a list belong to whoever is USING a space rather than to whoever authored it: `setState`
 * stores a scalar at a path, so before this the only lists a space could hold were the ones written into it.
 */
export const appendState = (params: {
  key: string;
  value: unknown;
  /** Skip the append when the list already holds this value — for a list whose entries ARE their own identity. */
  unique?: boolean;
  /**
   * Store the entry as `{ id, value }`, with an id of its own.
   *
   * The answer whenever two entries may legitimately read the same: without one, everything referring to an entry
   * refers to it by value, so a checkbox over the list ticks both copies. Read the text back as `.value` and refer
   * to the entry as `.id`.
   */
  withId?: boolean;
}): StepSpec => globalStep('appendState', params);

/**
 * Drops entries from the list at `runtime.state.<key>` — by VALUE, or by position when there is nothing else to go on.
 *
 * Prefer the value wherever the list can change under the person: a position is only true until something before it
 * moves, and a row's position is captured when the row renders — so pressing a row's button twice acted on whatever
 * had shifted into that slot. Inside a controlled `list` the row's own value is `{{ <listSource>.item }}` and its
 * position `{{ <listSource>.index }}`; either token resolving to nothing removes nothing.
 */
export const removeState = (
  params: { key: string; value: unknown; by?: string } | { key: string; index: string | number }
): StepSpec => globalStep('removeState', params);

/**
 * Moves one entry between two lists, and does nothing if it is not in the first.
 *
 * What a checkbox is: written as an append beside a remove it was not idempotent, and pressing the box twice put the
 * entry in BOTH lists — the task listed as done and still sitting in the list above it.
 */
export const moveState = (params: { from: string; to: string; value: unknown }): StepSpec =>
  globalStep('moveState', params);

/**
 * A checkbox, as one step: in the list at `runtime.state.<key>` if it was not, out of it if it was.
 *
 * The list is a SET, which is what makes pressing the box twice safe — an append guarded by a check reads the list
 * before the other press's write lands, so two presses in the same tick both add.
 */
export const toggleInState = (params: { key: string; value: unknown }): StepSpec => globalStep('toggleInState', params);

/**
 * Empties the list at `runtime.state.<key>`, or the whole of `runtime.state` when no key is named.
 *
 * Name the key unless you mean everything: a page that keeps notes beside a list would otherwise have to lose the
 * notes to clear the list.
 */
export const clearState = (params: { key?: string } = {}): StepSpec => globalStep('clearState', params);

/**
 * Asks the application AROUND this space to do something — open one of its screens, sign out, quit.
 *
 * The only step that reaches outside the space, and it exists so an application SHELL can be authored rather than
 * written in the host's own code: a sidebar, a switcher, an account menu. `action` names a handler the host
 * registered; one it did not register does nothing, the same as any other callback that resolves to nothing. A page
 * embedded in another site's iframe tells that site instead — `hostAction({ action: 'booking.completed', value })` —
 * only a site the server lets frame it; a page that is not framed tells nobody.
 */
export const hostAction = (params: { action: string; value?: unknown }): StepSpec => globalStep('hostAction', params);

/**
 * Goes to a page, a path of the space or a whole address. `replace: true` takes the place of the address the visitor is
 * on, so Back skips it: a sheet a query opened (`?stats=1`) and closed is not reopened by Back.
 */
export const navigate = (params: {
  urlType: 'page' | 'internal' | 'external';
  url: string;
  replace?: boolean;
}): StepSpec => globalStep('navigate', params);

export const addNotification = (params: {
  content: string;
  placement?: 'top-right' | 'top-center' | 'top-left' | 'bottom-right' | 'bottom-center' | 'bottom-left';
  appearance?: 'success' | 'danger' | 'warning' | 'info';
  autoDismiss?: boolean;
  autoDismissTimeout?: number;
}): StepSpec => globalStep('addNotification', params);

/**
 * A goal reached — `reachGoal('signup')` — counted in the space's analytics as a conversion of each A/B variant the
 * visitor is shown. Letters, digits, `-` and `_`.
 */
export const reachGoal = (goal: string): StepSpec => globalStep('reachGoal', { goal });

/**
 * Signs in through whatever provider the space declared — `auth.login`, with no provider in the name.
 *
 * The action is `login` and not `authLogin`: the module is already `auth`, and the runtime registers these three
 * under the bare names. The function keeps its prefix only because this surface is exported flat, where a `login`
 * would be too vague to read at an import.
 *
 * What it answered is `ok` and `reason`, not a server action's `status`: named, a later step asks
 * `when({ field: 'signedIn.ok', operator: '=', value: true }, …)` — `whenSucceeded` / `whenFailed` never hold for it.
 */
export const authLogin = (
  params:
    | { mode?: 'normal'; username: string; password: string }
    | { mode: 'token'; token: string }
    | { mode: 'mfa'; mfaToken: string; code: string }
): StepSpec => globalStep('login', { mode: 'normal', ...params });

export const authLogout = (): StepSpec => globalStep('logout');

/**
 * Signs the person out on every device, and here: `'site'` ends this space's sessions — a visitor's own, wherever they
 * signed in to it; `'all'`, every session of their account. Said, never assumed. The step fails when it did not happen.
 */
export const authLogoutEverywhere = (scope: 'site' | 'all'): StepSpec => globalStep('logoutEverywhere', { scope });

export const authRefreshDetails = (): StepSpec => globalStep('refreshDetails');

/**
 * Runs one of the space's server actions.
 *
 * `mode` is the whole difference between a step whose result can be read and one whose cannot: only `await` puts
 * the answer in the flow scope, so a later step interpolating `{{ <id>.output.… }}` after a `detached` run reads
 * nothing. Give the step an `id` when something downstream reads it — that id IS the name the scope is keyed by.
 */
export const runServerAction = (params: {
  actionId: string;
  /**
   * The values the action is given. **Write an object.**
   *
   * A string is accepted because the builder's editor is a JSON box, and it is the form that quietly breaks: the
   * moment an interpolated value carries a quotation mark or a newline — a post body, a comment, an address — the
   * text stops being JSON, and a run whose input will not parse posts `{}` rather than refusing. As an object each
   * value is its own string and nothing has to be escaped by hand.
   */
  input?: string | Record<string, unknown>;
  mode?: 'await' | 'detached' | 'stream';
  idempotencyKey?: string;
  /**
   * What a completed run refreshes among the page's providers, browser and server-driven alike: `all` (the default —
   * only the server knows what an action wrote), the containers named in `invalidateElements`, or `none` for an
   * action that only reads.
   */
  invalidateQueries?: 'all' | 'elements' | 'none';
  /** Api container ids — with `invalidateQueries: 'elements'`. */
  invalidateElements?: string[];
}): StepSpec => globalStep('runServerAction', { mode: 'await', input: {}, ...params });

/** A text as a Twig string literal: in the quotes it holds fewer of, the other kind escaped. */
const twigString = (text: string): string => {
  // \x22 and \x27 are the two quotes: spelled so, neither needs a quote of the other kind around it.
  const quote = text.includes('\x27') && !text.includes('\x22') ? '\x22' : '\x27';

  return `${quote}${text.replace(/\\/g, '\\\\').replaceAll(quote, `\\${quote}`)}${quote}`;
};

/**
 * A server action run under `id`, and the notice the visitor reads when it fails: the action's own refusal — the words a
 * task's `ActionRefusal` or a broken param rule gave — or `fallback` when it gave none. Two steps, to spread into a
 * flow; later steps read the run as `{{ <id>.output }}` and go on with `whenSucceeded(id, …)`.
 *
 * ```ts
 * [onClick(), ...runServerActionOrNotify('saved', { actionId: save.id, input: { title: '{{ state.title }}' } }, 'That did not save. Try again.')]
 * ```
 */
export const runServerActionOrNotify = (
  id: string,
  params: Parameters<typeof runServerAction>[0],
  fallback: string,
  notice: { appearance?: 'danger' | 'warning'; placement?: Parameters<typeof addNotification>[0]['placement'] } = {}
): StepSpec[] => [
  named(id, runServerAction(params)),
  whenFailed(
    id,
    addNotification({
      content: `{{ ${id}.error ? ${id}.error : ${twigString(fallback)} }}`,
      appearance: notice.appearance ?? 'danger',
      placement: notice.placement ?? 'bottom-center'
    })
  )
];

export const cancelServerAction = (params: { runId: string }): StepSpec => globalStep('cancelServerAction', params);

/**
 * Tells the page's providers the data behind them changed, so the api containers showing it ask again — a browser
 * request, or a server-driven provider (`runtime: 'server'`) asking the page server for its slice.
 *
 * `elements` names the containers by id — the way to reach one whose URL is a template, or a server provider fed by
 * a connector or an action — and `url` the requests whose URL starts with it; given both, a request must match both.
 * With neither, every provider on the page.
 */
export const invalidateQueries = (params: { elements?: string[]; url?: string } = {}): StepSpec =>
  globalStep('invalidateQueries', { url: '', elements: [], ...params });

/**
 * A utility runs on nothing: the runtime resolves it by action alone, so it carries no `on` at all — the one kind
 * of step where naming an element is the mistake.
 */
const utilityStep = (action: string, params: Record<string, unknown> = {}): StepSpec => ({
  type: 'utility',
  action,
  params
});

/** Milliseconds. The param is `time` — not `delay`, `duration` or `ms`, any of which waits zero. */
export const delay = (time: number): StepSpec => utilityStep('delayTime', { time });

/**
 * Copies `text` to the visitor's clipboard — a template like any param: `copyToClipboard('{{ navigation.href }}')` copies
 * the page's address. Where the browser offers no clipboard the step fails, so a flow's `onFailure` says so and its
 * "Copied" never shows for nothing.
 */
export const copyToClipboard = (text: string): StepSpec => utilityStep('copyToClipboard', { text });

/**
 * Shares an address — this page's when none is given — through the device's own sheet, or copies it where the browser
 * has none. Named, it answers `{{ <id>.copied }}` and `{{ <id>.shared }}`: `named('sent', share({ title: '{{ page.title
 * }}' }))`, then a toast on `sent.copied` says "Link copied" only when it was.
 */
export const share = (what: { url?: string; title?: string; text?: string } = {}): StepSpec =>
  utilityStep('share', { ...what });

/**
 * Calls a URL and puts the answer in the flow scope as `{{ <id>.response.status }}` and `{{ <id>.response.data }}`.
 *
 * `body` takes an object for the reason {@link runServerAction}'s `input` does, and this is the surface where it
 * bites hardest: a sign-up posts a PASSWORD, and the first person whose password contains a quotation mark turns
 * an authored line of JSON text into something that will not parse. As an object each value is its own string and
 * the runtime serialises it.
 *
 * `credentials` matters whenever the URL is not this page's own origin — an auth UI on its own sub-domain calling
 * the API is exactly that — because the default drops the cookies the answer is trying to set.
 */
export const webHook = (params: {
  url: string;
  method?: 'get' | 'post' | 'put' | 'delete' | 'patch' | 'head';
  body?: string | Record<string, unknown>;
  authorizationToken?: string;
  /**
   * Headers of the request by name, templates for the values: `{ 'x-api-key': '{{ apiKey }}' }`. Not `Authorization`
   * (that is `authorizationToken`) nor the content type (the body's own), which the step sets itself.
   */
  headers?: Record<string, string>;
  credentials?: 'include' | 'omit' | 'same-origin';
  /** A read only: serve it from the page's query cache for `staleTime` seconds, shared with api containers. */
  cache?: boolean;
  staleTime?: number;
  /**
   * A write only: what to refresh once it succeeded — the requests to the same site (the default), all of them,
   * the containers named in `invalidateElements`, or `none`.
   */
  invalidateQueries?: 'origin' | 'all' | 'elements' | 'none';
  /** Api container ids — with `invalidateQueries: 'elements'`. */
  invalidateElements?: string[];
}): StepSpec => utilityStep('webHook', params);

export const twigTemplate = (params: { template: string }): StepSpec => utilityStep('twigTemplate', params);

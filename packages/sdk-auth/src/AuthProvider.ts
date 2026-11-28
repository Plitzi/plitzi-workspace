import { onAuthFailure, sameRegistrableDomain } from '@plitzi/sdk-shared/auth';
import { readTenantBase } from '@plitzi/sdk-shared/tenants';

import { readSessionHint } from './helpers/sessionHint';
import SessionStore from './helpers/SessionStore';
import { nowInSeconds, toSeconds, tokenExpiresAt } from './helpers/tokenClaims';

import type { StoredSession } from './helpers/SessionStore';
import type {
  AuthFailureReason,
  AuthResult,
  AuthState,
  LoginResult,
  MfaChallenge,
  Schema,
  SessionScope,
  TokenResult
} from '@plitzi/sdk-shared';

/** Why a state changed. Not control flow — it is what makes an auth trace readable, and every transition below
 *  names one, because "it went to guest" is not a diagnosis and "the hint cookie was gone" is. */
export type AuthStateReason =
  | 'bootstrap'
  | 'restored'
  | 'granted'
  | 'renewed'
  | 'identity'
  | 'redirect'
  | 'exchanged'
  | 'no-provider'
  | 'skip-auth'
  | 'hint-missing'
  | 'server-found-nobody'
  | 'no-evidence'
  | 'signed-out'
  | 'another-tab'
  | 'settled'
  | 'authenticating';

export type AuthEvent =
  | { type: 'state'; state: AuthState; reason?: AuthStateReason }
  | { type: 'login'; token?: TokenResult }
  | { type: 'logout' }
  | { type: 'expired'; reason: AuthFailureReason }
  /**
   * The session changed under a state that did not: a renewal's new token, another tab's, an identity loaded again.
   * Whatever publishes the token — `auth.accessToken`, the builder's `userKey` — reads it again on this.
   */
  | { type: 'session' };

export type AuthEventListener = (event: AuthEvent) => void;

/** What the rendering server already knows about this visitor, handed over so the browser does not re-ask. */
export type AuthBootstrap<U> = {
  user?: U;
  accessToken?: string;
  expiresAt?: number;
  skipAuth?: boolean;
  /** The server rendered this page, resolved this very request's session, and found nobody (`server.authenticated`). */
  serverFoundNobody?: boolean;
};

export type AuthProviderProps = {
  /** The credential naming the space this SDK instance renders, forwarded on requests made on the space's behalf —
   *  the exchange is one, since only the space can say which identity provider its credentials may come from. */
  spaceKey?: string;
  tokenStorage?: Schema['settings']['tokenStorage'];
  sessionHintCookie?: Schema['settings']['sessionHintCookie'];
  sessionGate?: Schema['settings']['sessionGate'];
  sessionRevalidateSeconds?: Schema['settings']['sessionRevalidateSeconds'];
  storageKey?: string;
};

/** Renew this long before the token dies, so a request never leaves with a credential that expires in flight. */
const RENEWAL_SKEW_SECONDS = 60;

const DEFAULT_REVALIDATE_SECONDS = 300;

/** setTimeout truncates past this, firing immediately instead of in a month. */
const MAX_TIMEOUT_MS = 2_147_483_647;

/**
 * Everything about a session that does not depend on how a particular backend is spoken to: what is known, how long
 * it stays true, when to renew it, and what to do when it stops being true. A subclass supplies only the four
 * requests, so an auth backend is described rather than reimplemented.
 *
 * The design goal is that knowing whether someone is signed in should normally cost nothing. Three sources answer it
 * without a request — a server-rendered page's own answer, a stored session whose token has not lapsed, and the
 * session hint cookie — and the backend is asked only when none of them can, or when what they say has gone stale.
 */
abstract class AuthProvider<U = Record<string, unknown>> {
  abstract readonly name: string;

  protected state: AuthState = 'init';
  private session: { user?: U; token?: TokenResult; validatedAt: number } = { validatedAt: 0 };
  private readonly store: SessionStore<U>;
  private readonly gate: 'optimistic' | 'strict';
  private readonly hintCookie?: string;
  private readonly revalidateSeconds: number;
  private readonly listeners = new Set<AuthEventListener>();
  private renewal?: Promise<boolean>;
  /**
   * Which session an answer belongs to. Moved on by every change of WHO is signed in — a sign-out, a sign-in, another
   * tab's — and read around each request that can adopt or end a session.
   *
   * An identity asked for before a sign-out and answered after it carried the old cookie, so it came back `ok` and
   * signed the person straight back in: the router then read a session on the guest's own page and answered "Access
   * Denied". Under load that is not a corner case — the account screen asks who is there while its button is pressed.
   */
  private epoch = 0;
  private renewalTimer?: ReturnType<typeof setTimeout>;
  private detachListeners?: () => void;
  /** Set when a request failed to reach the backend, so the next `online` event retries instead of waiting. */
  private offline = false;

  protected readonly spaceKey: string;

  constructor({
    spaceKey = '',
    tokenStorage = 'localStorage',
    sessionHintCookie,
    sessionGate = 'optimistic',
    sessionRevalidateSeconds = DEFAULT_REVALIDATE_SECONDS,
    // Per business on a page drawn under its path: who the visitor is there — the roles they hold in it — is that
    // business's, and the next one's under the same host is another answer.
    storageKey = `plitzi_auth_session${readTenantBase() ?? ''}`
  }: AuthProviderProps = {}) {
    this.spaceKey = spaceKey;
    this.store = new SessionStore<U>(tokenStorage, storageKey);
    this.gate = sessionGate;
    this.hintCookie = sessionHintCookie;
    this.revalidateSeconds = sessionRevalidateSeconds;
  }

  // What a backend has to be able to do. Everything above adapts to what is actually declared: a space that names no
  // refresh endpoint simply never renews, and one that names no identity endpoint relies on its grants to say who
  // signed in.
  protected abstract get capabilities(): { renew: boolean; identity: boolean };

  /** The backend's endpoints. Refusals reported from elsewhere are matched against these, so a session only reacts
   *  to the API that issued it. Empty means "unknown", and then every refusal is taken as ours. */
  protected get endpoints(): string[] {
    return [];
  }

  /** A session, why there is none — or, for an account with a second factor, the challenge its code completes. */
  protected abstract requestLogin(params: Record<string, unknown>): Promise<AuthResult<U> | MfaChallenge>;
  protected abstract requestRenewal(refreshToken?: string): Promise<AuthResult<U>>;
  protected abstract requestIdentity(): Promise<AuthResult<U>>;
  protected abstract requestLogout(): Promise<void>;
  /**
   * Ends the person's sessions on every device, as `scope` says (`SessionScope`). Throws when the backend refused or
   * was not reached: a sign-out everywhere that did not happen must not read as one that did.
   */
  protected abstract requestLogoutEverywhere(scope: SessionScope): Promise<void>;

  /**
   * Hands the credential this browser just obtained to the rendering server, so it can establish a session of its
   * own — see `handOffToServer`. Returning undefined, the default, means this provider's grants already come from
   * the server and there is nothing to hand over.
   */
  protected requestExchange(): Promise<AuthResult<U> | undefined> {
    return Promise.resolve(undefined);
  }

  /**
   * A grant waiting in the current URL, for providers whose sign-in is a redirect rather than a request: OAuth and
   * OIDC (Auth0 among them) send the browser away and bring it back with a code to exchange. That is the freshest
   * evidence a page can have, so it is consulted before anything stored — and it is the provider's job to clean the
   * code out of the URL once taken.
   *
   * Returning undefined, the default, means this provider does not sign in by redirect.
   */
  protected consumeRedirect(): Promise<AuthResult<U> | undefined> {
    return Promise.resolve(undefined);
  }

  // Reads

  get user(): U | undefined {
    return this.session.user;
  }

  get token(): TokenResult | undefined {
    return this.session.token;
  }

  getState(): AuthState {
    return this.state;
  }

  can(permission: string): boolean {
    const permissions = (this.session.user as { permissions?: unknown } | undefined)?.permissions;

    return Array.isArray(permissions) && permissions.includes(permission);
  }

  // Lifecycle

  /**
   * What this browser can be seen to hold, right now, without asking anyone or changing anything.
   *
   * `init()` reaches the same conclusion, but it runs in an effect — so the first paint of a client-rendered page
   * happens before it, and a visitor whose session was sitting in storage the whole time saw the signed-out page
   * flash past. There is nothing to wait for: the credential is in `localStorage` and the hint is a cookie, both
   * synchronous. This is the same evidence `decide()` acts on, read a few milliseconds earlier.
   *
   * `init` means "cannot say yet" — there is evidence, but confirming it needs a request. Only `authenticated` and
   * `guest` are claims, and both are ones the browser can make on its own.
   */
  peekState(): AuthState {
    return this.peek().state;
  }

  /** The same read, with the identity it found — so a page can render the visitor, not just know there is one. */
  peek(): { state: AuthState; user?: U; token?: TokenResult } {
    const stored = this.store.read();
    const hint = readSessionHint(this.hintCookie);

    // The hint outranks storage in both directions — see `decide()`. Gone means signed out, wherever it happened.
    if (this.hintCookie && !hint) {
      return { state: 'guest' };
    }

    const token = stored?.token;
    const expiresAt = toSeconds(token?.expiresAt) ?? tokenExpiresAt(token?.accessToken);
    // A token whose lifetime nobody states is taken at face value, exactly as `hasLiveToken` does.
    const live = !!token?.accessToken && (expiresAt === undefined || expiresAt - RENEWAL_SKEW_SECONDS > nowInSeconds());

    if (live && stored?.user) {
      return { state: 'authenticated', user: stored.user, token: stored.token };
    }

    if (token?.accessToken || token?.refreshToken || hint) {
      return { state: 'init', user: stored?.user, token: stored?.token };
    }

    return { state: 'guest' };
  }

  /**
   * Decides what this page already knows and what, if anything, it has to ask. Resolves once the answer is good
   * enough to render with — which under the default gate means as soon as a stored session says so, with the
   * confirmation happening behind the render rather than in front of it.
   */
  async init(bootstrap: AuthBootstrap<U> = {}): Promise<void> {
    this.attach();
    await this.decide(bootstrap);
    this.settle();
  }

  /**
   * No path may leave a page waiting. Every branch below either settles the state itself or comes back through here,
   * so a backend that answers something nobody anticipated costs a visitor a wrong guess about their session — never
   * a page that renders nothing at all.
   */
  private settle(): void {
    if (this.state === 'init' || this.state === 'initLoading') {
      this.setState(this.session.user || this.hasLiveToken() ? 'authenticated' : 'guest', 'settled');
    }
  }

  private async decide(bootstrap: AuthBootstrap<U>): Promise<void> {
    if (bootstrap.skipAuth) {
      this.setState('guest', 'skip-auth');

      return;
    }

    // Coming back from an identity provider outranks everything below, including a server-rendered answer: the page
    // was rendered before this person finished signing in.
    const redirected = await this.consumeRedirect();
    if (redirected) {
      if (redirected.ok) {
        this.adopt(redirected);
        await this.handOffToServer();
        this.emit({ type: 'login', token: this.session.token });
      } else {
        this.endSession(redirected.reason);
      }

      return;
    }

    // The page was rendered by a server that resolved this visitor's identity for this very request. Asking again
    // would be putting the same question to the same authority a few milliseconds later.
    if (bootstrap.user) {
      this.adopt(
        {
          ok: true,
          user: bootstrap.user,
          token: bootstrap.accessToken
            ? { accessToken: bootstrap.accessToken, expiresAt: bootstrap.expiresAt ?? null, refreshToken: null }
            : this.session.token
        },
        true,
        'bootstrap'
      );

      return;
    }

    const stored = this.store.read();
    const hint = readSessionHint(this.hintCookie);
    this.session = { user: stored?.user, token: stored?.token, validatedAt: stored?.validatedAt ?? 0 };

    // A configured hint is the browser's own answer about whether a session cookie lives here, and it outranks
    // storage in both directions: it appears when a sibling app signs in, and it is gone the moment one signs out.
    if (this.hintCookie && !hint) {
      this.endSession(undefined, 'hint-missing');

      return;
    }

    /**
     * The server that rendered this page judged this request's session cookie — the one the hint stands for — and found
     * nobody: the session ended there (signed out everywhere, revoked) while this browser kept its token. Standing on
     * the token would send a page for signed-out visitors on to one that sends it straight back, for ever; so it is
     * asked first, and a refusal ends it. A space with no hint is not judged by the server, and restores as it did.
     */
    if (bootstrap.serverFoundNobody && this.hintCookie && this.hasLiveToken() && this.session.user) {
      this.setState('initLoading', 'server-found-nobody');
      await this.revalidate(true);

      return;
    }

    if (this.hasLiveToken() && this.session.user) {
      this.setState('authenticated', 'restored');
      this.scheduleRenewal();

      const confirmation = this.isFresh() && this.gate !== 'strict' ? undefined : this.revalidate(true);
      if (this.gate === 'strict') {
        await confirmation;
      }

      return;
    }

    if (!this.hasEvidence()) {
      this.endSession(undefined, 'no-evidence');

      return;
    }

    this.setState('initLoading', 'no-evidence');

    // A live token with no user is the cheaper repair: identity reads, renewal rotates. Otherwise renewal is both
    // the repair and the answer, because a grant response says who it was granted to.
    if (this.hasLiveToken() && this.capabilities.identity) {
      await this.loadIdentity();

      return;
    }

    if (this.capabilities.renew) {
      await this.renew();

      return;
    }

    if (this.capabilities.identity) {
      await this.loadIdentity();

      return;
    }

    this.endSession();
  }

  /** Drops timers and window listeners. Called when the provider is replaced, so a re-configured space leaves none behind. */
  dispose(): void {
    clearTimeout(this.renewalTimer);
    this.renewalTimer = undefined;
    this.detachListeners?.();
    this.detachListeners = undefined;
  }

  // Actions

  /**
   * Resolves to WHY when it does not resolve to a session.
   *
   * It used to resolve to `undefined` for every refusal there is, which left the one screen that has to explain
   * itself — a sign-in form — with a single sentence to cover a wrong password, an address that has never been
   * confirmed, a blocked account and a backend that could not be reached. Three quarters of the time it was telling
   * somebody to check credentials that were perfectly correct.
   */
  async login(params: Record<string, unknown>): Promise<LoginResult> {
    this.epoch += 1;
    this.setState('authenticating', 'authenticating');
    const result = await this.requestLogin(params);
    if (!result.ok && result.reason === 'mfa') {
      // Nothing was lost — there was no session to lose — so no expiry is announced: the page asks for the code.
      this.endSession();

      return result;
    }

    if (!result.ok) {
      this.endSession(result.reason);

      return { ok: false, reason: result.reason };
    }

    this.adopt(result);

    // The hand-off can end the session outright — the server refused the credential — and there is then nothing
    // left to fill in and nobody to ask about.
    const refused = await this.handOffToServer();
    if (refused) {
      return { ok: false, reason: refused };
    }

    if (!this.session.user && this.capabilities.identity) {
      await this.loadIdentity();
    }

    // Identity can end it too — a grant the backend honours for an account it will not present.
    if (this.state !== 'authenticated') {
      return { ok: false, reason: 'inactive' };
    }

    this.emit({ type: 'login', token: this.session.token });

    /**
     * A session with no access token is still a session: a backend that keeps the credential in a cookie answers
     * with a user and nothing to hold. `ok` is what says the sign-in worked — the token is what a flow reads when
     * there happens to be one.
     */
    return { ok: true, ...(this.session.token ?? { accessToken: '', expiresAt: null, refreshToken: null }) };
  }

  /**
   * A credential obtained in the browser — by a client-side identity provider, or by a redirect coming back from
   * one — is unknown to the server that renders the pages. It therefore renders every one of them as a guest while
   * the browser knows perfectly well who this is, and the page changes under the visitor the moment it hydrates.
   *
   * Handing the credential over closes that gap: the server verifies it with the provider and establishes its own
   * session, cookie and all, so the next server-rendered page already knows. Providers whose grants came from that
   * same server return undefined here and nothing happens.
   *
   * Answers with the reason when it ended the session, so the caller can say which refusal this was rather than
   * inferring one from the state it is left in.
   */
  private async handOffToServer(): Promise<AuthFailureReason | undefined> {
    const exchanged = await this.requestExchange();
    if (!exchanged) {
      return undefined;
    }

    if (exchanged.ok) {
      // The server's own session supersedes: it is the one its cookies and its renderer will honour.
      this.adopt(exchanged);

      return undefined;
    }

    // Nothing was learned — try again on the next revalidation rather than throwing away a good sign-in.
    if (exchanged.reason === 'network') {
      this.offline = true;

      return undefined;
    }

    // The server will not accept this credential. Whatever the identity provider thinks, a session the backend
    // refuses cannot load a page or call an API, so it ends here instead of failing on every later request.
    this.endSession(exchanged.reason);

    return exchanged.reason;
  }

  async refresh(): Promise<TokenResult | undefined> {
    await this.renew();

    return this.session.token;
  }

  /**
   * Confirms the session against the backend. Skipped when the last confirmation is recent enough and the token has
   * not lapsed, unless forced — which is what a caller does before an action it cannot take back.
   */
  async revalidate(force = false): Promise<boolean> {
    // No sign of a session, so there is nothing to confirm and nobody worth asking. This is the guard that keeps a
    // signed-out visitor from firing a refused request every time they come back to the tab.
    if (!this.hasEvidence()) {
      if (this.state !== 'guest') {
        this.endSession();
      }

      return false;
    }

    if (!force && this.isFresh() && this.hasLiveToken()) {
      return this.state === 'authenticated';
    }

    if (this.hasLiveToken() && this.capabilities.identity) {
      return this.loadIdentity();
    }

    if (this.capabilities.renew) {
      return this.renew();
    }

    if (this.capabilities.identity) {
      return this.loadIdentity();
    }

    // Nothing to ask: the token's own claim is the whole truth available here.
    if (!this.hasLiveToken()) {
      this.endSession('expired');
    }

    return this.state === 'authenticated';
  }

  /**
   * What an app calls when the backend refused a credential it just used. `expired` is renewable and silently is;
   * anything terminal ends the session here and now, without waiting for a timer to notice.
   */
  invalidate(reason: AuthFailureReason = 'expired'): void {
    void this.recover(reason);
  }

  /** What a refusal does to the session — and whether it was renewed because of it, so the request may be asked again. */
  private async recover(reason: AuthFailureReason, credential?: string): Promise<boolean> {
    if (reason === 'network') {
      this.offline = true;

      return false;
    }

    // A visitor who never signed in is refused too — an action kept for signed-in visitors answers a guest 401. With
    // no session in this browser there is nothing to renew or end: asking anyway is a refresh that cannot succeed.
    if (!this.hasEvidence()) {
      return false;
    }

    // A credential this session already replaced was refused because it was replaced — `revoked` too, its row
    // rewritten by the renewal. The live one answers it: renewing again rotated the token each retry had just been
    // handed, and a tab back after a day refused its own retries five times over.
    const current = this.session.token?.accessToken;
    if (credential !== undefined && current && credential !== current && this.hasLiveToken()) {
      return true;
    }

    if (this.renewable(reason)) {
      return this.renew();
    }

    this.endSession(reason);

    return false;
  }

  async logout(): Promise<void> {
    await this.requestLogout();
    this.endSession();
    this.emit({ type: 'logout' });
  }

  /** Signs the person out on every device — this site's sessions, or every one of the account — and here too. */
  async logoutEverywhere(scope: SessionScope): Promise<void> {
    await this.requestLogoutEverywhere(scope);
    this.endSession();
    this.emit({ type: 'logout' });
  }

  // Events

  on(listeners: AuthEventListener | AuthEventListener[]): () => void {
    const added = Array.isArray(listeners) ? listeners : [listeners];
    added.forEach(listener => this.listeners.add(listener));

    return () => added.forEach(listener => this.listeners.delete(listener));
  }

  protected emit(event: AuthEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  protected setState(state: AuthState, reason?: AuthStateReason): void {
    if (this.state !== state) {
      this.state = state;
      this.emit({ type: 'state', state, reason });
    }
  }

  // Session bookkeeping

  /** Single-flight: a timer firing while a 401 is being handled must not rotate the refresh token twice. */
  private async renew(): Promise<boolean> {
    this.renewal ??= this.performRenewal().finally(() => {
      this.renewal = undefined;
    });

    return this.renewal;
  }

  private async performRenewal(): Promise<boolean> {
    const epoch = this.epoch;
    const result = await this.requestRenewal(this.session.token?.refreshToken ?? undefined);
    if (epoch !== this.epoch) {
      return this.state === 'authenticated';
    }

    if (!result.ok) {
      this.handleFailure(result.reason);

      return false;
    }

    this.adopt(result);

    // A backend that renews without saying who it renewed for leaves a live token and no identity behind it.
    if (!this.session.user && this.capabilities.identity) {
      return this.loadIdentity();
    }

    return this.state === 'authenticated';
  }

  private async loadIdentity(): Promise<boolean> {
    const epoch = this.epoch;
    const result = await this.requestIdentity();
    if (epoch !== this.epoch) {
      return this.state === 'authenticated';
    }

    if (!result.ok) {
      // `this.renewal` guards the one loop this could enter: a renewal that asks for identity, whose refusal asks
      // for a renewal.
      if (this.renewable(result.reason) && !this.renewal) {
        return this.renew();
      }

      this.handleFailure(result.reason);

      return false;
    }

    this.adopt(result);

    return this.state === 'authenticated';
  }

  private handleFailure(reason: AuthFailureReason): void {
    // Nothing was answered, so nothing was learned. Signing someone out because their connection dropped is a bug
    // wearing the costume of a safety measure; hold what we have and retry when the browser says it is back.
    if (reason === 'network') {
      this.offline = true;

      return;
    }

    this.endSession(reason);
  }

  /** Takes on what a grant or an identity call returned, and records that the backend confirmed it just now. */
  private adopt(result: AuthResult<U> & { ok: true }, persist = true, reason: AuthStateReason = 'granted'): void {
    const before = this.session;
    this.session = {
      user: result.user ?? this.session.user,
      token: result.token ?? this.session.token,
      validatedAt: nowInSeconds()
    };
    this.offline = false;

    if (persist) {
      this.store.write(this.session);
    }

    this.scheduleRenewal();
    const state = this.session.user || this.hasLiveToken() ? 'authenticated' : 'guest';
    // By value: an identity asked again comes back a new object with the same person in it, which changes nothing.
    const changed =
      before.token?.accessToken !== this.session.token?.accessToken ||
      JSON.stringify(before.user) !== JSON.stringify(this.session.user);
    // A state that stays emits nothing, and a renewal stays `authenticated`: without this, what was published from the
    // session kept the token it replaced — the builder asked with it, refused, until something else re-rendered.
    if (this.state === state && changed) {
      this.emit({ type: 'session' });
    }

    this.setState(state, reason);
  }

  /**
   * Ends the session locally. `reason` distinguishes an expiry the client discovered from a sign-out the person
   * asked for; both clear the same state, but only the first is something the app may want to react to.
   *
   * The cleared entry is written back rather than removed, because "nobody is signed in, confirmed just now" is
   * worth remembering: it is what keeps a signed-out visitor from paying for the same refused request on every load.
   */
  private endSession(reason?: AuthFailureReason, cause: AuthStateReason = 'signed-out'): void {
    this.epoch += 1;
    clearTimeout(this.renewalTimer);
    this.renewalTimer = undefined;
    this.session = { validatedAt: nowInSeconds() };
    this.store.write(this.session);
    this.setState('guest', cause);

    if (reason) {
      this.emit({ type: 'expired', reason });
    }
  }

  // Local knowledge

  /** Unix seconds this session's access token dies at, from what the backend said or, failing that, from the token. */
  private expiresAt(): number | undefined {
    return toSeconds(this.session.token?.expiresAt) ?? tokenExpiresAt(this.session.token?.accessToken);
  }

  /**
   * Whether a refusal is one a renewal answers: the access credential expired — or it is MISSING while this browser can
   * still renew, which is the same thing seen from the other side. A cookie carrying the access token lives exactly as
   * long as the token, so the browser drops it the moment it expires; a tab that was in the background past that, its
   * renewal timer frozen, sends nothing at all and is told `missing`. Ending the session there signed people out of a
   * page they only had to come back to — and a reload, which renews on the server, put them right back in.
   */
  private renewable(reason: AuthFailureReason): boolean {
    if (!this.capabilities.renew) {
      return false;
    }

    if (reason === 'expired') {
      return true;
    }

    if (reason !== 'missing') {
      return false;
    }

    if (this.session.token?.refreshToken) {
      return true;
    }

    const hint = readSessionHint(this.hintCookie);

    return hint !== undefined && (hint.refreshExpiresAt === undefined || hint.refreshExpiresAt > nowInSeconds());
  }

  private hasLiveToken(): boolean {
    if (!this.session.token?.accessToken) {
      return false;
    }

    const expiresAt = this.expiresAt();

    // A token whose lifetime nobody states is taken at face value; the backend will say if it disagrees.
    return expiresAt === undefined || expiresAt - RENEWAL_SKEW_SECONDS > nowInSeconds();
  }

  private isFresh(): boolean {
    return nowInSeconds() - this.session.validatedAt < this.revalidateSeconds;
  }

  /**
   * Whether this browser shows any sign of holding a session: a stored credential, or the hint cookie the backend
   * publishes beside its httpOnly one.
   *
   * **Nothing is ever asked without it.** A page that calls an API "just in case" gets a 401 for every signed-out
   * visitor on every load and every tab focus — noise in the logs that says nothing, and a request that could never
   * have succeeded. Evidence is cheap to produce and the backend decides whether it is any good.
   *
   * The hint is read live rather than at boot, so a sign-in that happened in another app on this domain is picked
   * up by the next revalidation instead of waiting for a reload.
   */
  private hasEvidence(): boolean {
    if (this.session.token?.accessToken || this.session.token?.refreshToken) {
      return true;
    }

    const hint = readSessionHint(this.hintCookie);

    /**
     * A hint whose renewal window has already closed is not evidence — it is a note about a session that ended.
     * Asking anyway is a request that CANNOT succeed, and the visitor pays for it on every page load: the backend
     * answers 401 and the only thing learned is what the cookie already said.
     *
     * The browser normally drops the cookie at that moment (its `Max-Age` is the renewal deadline), so this is
     * the case where the two disagree — a clock that moved, a cookie restored from a session snapshot.
     */
    if (hint?.refreshExpiresAt !== undefined && hint.refreshExpiresAt <= nowInSeconds()) {
      return false;
    }

    return !!hint;
  }

  // Renewal timing

  private scheduleRenewal(): void {
    clearTimeout(this.renewalTimer);
    this.renewalTimer = undefined;

    const expiresAt = this.expiresAt();
    if (expiresAt === undefined || typeof window === 'undefined' || this.state === 'guest') {
      return;
    }

    const delay = Math.min((expiresAt - RENEWAL_SKEW_SECONDS - nowInSeconds()) * 1000, MAX_TIMEOUT_MS);
    if (delay <= 0) {
      this.onRenewalDue();

      return;
    }

    this.renewalTimer = setTimeout(() => this.onRenewalDue(), delay);
  }

  // Expiry is not a reason to sign anyone out when something can renew it — which is the whole point of a short
  // access token. Only a session nothing can renew actually ends here.
  private onRenewalDue(): void {
    if (this.capabilities.renew) {
      void this.renew();

      return;
    }

    this.endSession('expired');
  }

  // Reacting to the world outside this tab

  private attach(): void {
    if (typeof window === 'undefined' || this.detachListeners) {
      return;
    }

    // A backgrounded tab has its timers throttled and a laptop that slept ran none at all, so the moment a page is
    // looked at again is the moment its session is most likely to be stale.
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void this.revalidate();
      }
    };

    const onOnline = () => {
      if (this.offline) {
        void this.revalidate(true);
      }
    };

    const unsubscribe = this.store.subscribe(stored => this.adoptFromStorage(stored));
    // Whatever request just got refused knows about this session sooner than any timer does.
    const unsubscribeFailures = onAuthFailure(({ reason, url, credential }) => {
      const endpoints = this.endpoints.filter(Boolean);

      return endpoints.length === 0 || endpoints.some(endpoint => sameRegistrableDomain(endpoint, url))
        ? this.recover(reason, credential)
        : false;
    });
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);

    this.detachListeners = () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
      unsubscribe();
      unsubscribeFailures();
    };
  }

  /**
   * Another tab changed the session. Adopting it rather than re-checking is the point: two tabs that each renewed on
   * their own would rotate the refresh token out from under each other, and the one that lost would sign its user
   * out over nothing.
   */
  private adoptFromStorage(stored?: StoredSession<U>): void {
    this.epoch += 1;
    if (!stored?.token && !stored?.user) {
      clearTimeout(this.renewalTimer);
      this.renewalTimer = undefined;
      this.session = { validatedAt: nowInSeconds() };
      this.setState('guest', 'another-tab');
      this.emit({ type: 'logout' });

      return;
    }

    this.adopt({ ok: true, user: stored.user, token: stored.token }, false);
  }
}

export default AuthProvider;

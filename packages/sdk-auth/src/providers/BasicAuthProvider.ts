import { authFailureFromResponse } from '@plitzi/sdk-shared/auth';
import { get } from '@plitzi/sdk-shared/helpers';
import { underTenantBase } from '@plitzi/sdk-shared/tenants';

import AuthProvider from '../AuthProvider';
import { pageRenewal } from '../helpers/pageRenewal';

import type { AuthProviderProps } from '../AuthProvider';
import type {
  AuthFailureReason,
  AuthResult,
  MfaChallenge,
  Schema,
  SessionScope,
  TokenResult
} from '@plitzi/sdk-shared';

export type BasicAuthProviderProps = AuthProviderProps & {
  loginUrl?: string;
  userUrl?: string;
  refreshUrl?: string;
  logoutUrl?: string;
  revokeUrl?: string;
  sessionExchangeUrl?: Schema['settings']['sessionExchangeUrl'];
  mfaUrl?: Schema['settings']['mfaUrl'];
  detailsPath?: Schema['settings']['detailsPath'];
  tokenPath?: Schema['settings']['tokenPath'];
  refreshTokenPath?: Schema['settings']['refreshTokenPath'];
  expirationTimePath?: Schema['settings']['expirationTimePath'];
  refreshExpirationTimePath?: Schema['settings']['refreshExpirationTimePath'];
};

type Options = Required<Omit<BasicAuthProviderProps, keyof AuthProviderProps>>;

type Response<T> = { data?: T; status: number; reason?: AuthFailureReason };

// The paths are authored by whoever configured the space, so what comes back at one is genuinely unknown: reading it
// as the wrong type is a misconfiguration to absorb, not a crash to hand the visitor.
const valueAt = (data: Record<string, unknown> | undefined, path: string): unknown => get(data, path, undefined);

const stringAt = (data: Record<string, unknown> | undefined, path: string): string | null => {
  const value = valueAt(data, path);

  return typeof value === 'string' && value !== '' ? value : null;
};

const secondsAt = (data: Record<string, unknown> | undefined, path: string): number | null => {
  const value = valueAt(data, path);
  const seconds = typeof value === 'string' ? Number(value) : value;

  return typeof seconds === 'number' && Number.isFinite(seconds) ? seconds : null;
};

/**
 * A session over HTTP+JSON: the shape almost every auth backend already speaks, described rather than assumed. Which
 * endpoints exist and where the interesting values sit in their responses come from the space's settings, so a
 * customer points this at their own API without writing any code.
 *
 * Two properties of that backend decide how little this costs at runtime, and both are worth having:
 *
 * - **A grant that answers with the user.** When login and refresh return identity along with the tokens, a returning
 *   visitor is restored in one request instead of two, and often none — and the identity endpoint becomes a fallback
 *   rather than the way sessions are checked.
 * - **A published session hint** (see `sessionHintCookie`). It is what lets "nobody is signed in" be answered without
 *   asking, which is the common case on a public page.
 */
/**
 * A credential as it arrives from an interaction, as a string.
 *
 * Values reach here through the binding layer, which resolves `{{…}}` tokens and casts what looks numeric — so an
 * all-digits password arrives as a `number`. Demanding `typeof === 'string'` therefore dropped it in silence: the
 * request went out with an empty password and the backend answered that credentials were required, for a form that
 * had plainly been filled in. Numbers are stringified; objects and arrays are not, because `[object Object]` is not
 * a credential anybody typed.
 */
const credential = (value: unknown): string => {
  if (typeof value === 'string') {
    // Never trimmed: whitespace can be part of a password, and silently altering one is worse than refusing it.
    return value;
  }

  return typeof value === 'number' && Number.isFinite(value) ? String(value) : '';
};

class BasicAuthProvider<U = Record<string, unknown>> extends AuthProvider<U> {
  readonly name = 'basic';

  private readonly options: Options;

  constructor({
    loginUrl = '',
    userUrl = '',
    refreshUrl = '',
    logoutUrl = '',
    revokeUrl = '',
    sessionExchangeUrl = '',
    mfaUrl = '',
    detailsPath = 'details',
    tokenPath = 'access_token',
    refreshTokenPath = 'refresh_token',
    expirationTimePath = 'expire_at',
    refreshExpirationTimePath = 'refresh_expire_at',
    ...providerProps
  }: BasicAuthProviderProps = {}) {
    super(providerProps);
    this.options = {
      loginUrl,
      userUrl,
      refreshUrl,
      logoutUrl,
      revokeUrl,
      sessionExchangeUrl,
      mfaUrl,
      detailsPath,
      tokenPath,
      refreshTokenPath,
      expirationTimePath,
      refreshExpirationTimePath
    };
  }

  protected get capabilities() {
    return { renew: !!this.options.refreshUrl, identity: !!this.options.userUrl };
  }

  protected get endpoints(): string[] {
    const { loginUrl, userUrl, refreshUrl, logoutUrl, revokeUrl } = this.options;

    return [loginUrl, userUrl, refreshUrl, logoutUrl, revokeUrl];
  }

  /**
   * Two ways in, because a page may already hold a credential.
   *
   * `mode: 'token'` adopts one the page obtained some other way — handed over by a host application, carried in a
   * link, minted by a CLI — and confirms it against the identity endpoint rather than posting anything. Nothing is
   * taken on trust: an unusable token is refused here rather than becoming a session that fails on its first real
   * request. `mode: 'normal'` (the default) posts the credentials.
   */
  protected async requestLogin(params: Record<string, unknown>): Promise<AuthResult<U> | MfaChallenge> {
    // A token is a handle rather than a typed secret, so whitespace from a copy-paste is noise.
    const token = credential(params.token).trim();
    if (params.mode === 'token') {
      return token ? this.adoptToken(token) : { ok: false, reason: 'missing' };
    }

    // The second half of a sign-in that owed a factor: the challenge the password bought, and the code.
    if (params.mode === 'mfa') {
      const mfaToken = credential(params.mfaToken).trim();
      if (!this.options.mfaUrl || !mfaToken) {
        return { ok: false, reason: 'missing' };
      }

      return this.toResult(
        await this.request<Record<string, unknown>>(this.options.mfaUrl, {
          method: 'POST',
          body: JSON.stringify({ mfaToken, code: credential(params.code).trim() })
        })
      );
    }

    if (!this.options.loginUrl) {
      // `fetch('')` is a POST to the CURRENT page, which answers with the page and looks like a login that quietly
      // did nothing. A space that declared no endpoint cannot sign anybody in, and says so.
      console.warn(
        '[plitzi] auth.login: the "basic" provider has no loginUrl to post the credentials to. Declare loginUrl in the space settings, or serve the space from createServer({ auth }), which names it for you.'
      );

      return { ok: false, reason: 'missing' };
    }

    const res = await this.request<Record<string, unknown>>(this.options.loginUrl, {
      method: 'POST',
      body: JSON.stringify({ username: credential(params.username), password: credential(params.password) })
    });

    return this.challengeOf(res) ?? this.toResult(res);
  }

  /** Confirms a token by asking who it belongs to, and only then reports it as a session. */
  private async adoptToken(token: string): Promise<AuthResult<U>> {
    if (!this.options.userUrl) {
      // Nothing can vouch for it, and a credential this provider cannot check is one it must not adopt.
      return { ok: false, reason: 'missing' };
    }

    const res = await this.request<Record<string, unknown>>(this.options.userUrl, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
    });

    const identity = this.toResult(res);
    if (!identity.ok) {
      return identity;
    }

    // The identity endpoint answers who, not with what — the credential is the one that was handed in. `exp` comes
    // off the token when it is a JWT, which the base class reads.
    return { ok: true, user: identity.user, token: { accessToken: token, expiresAt: null, refreshToken: null } };
  }

  /**
   * The refresh token travels in the body under the name the backend reads it by, and by cookie when the backend
   * keeps it in one — a browser session normally does, which is why this works with nothing in storage at all.
   */
  protected async requestRenewal(refreshToken?: string): Promise<AuthResult<U>> {
    if (!this.options.refreshUrl) {
      return { ok: false, reason: 'missing' };
    }

    const { refreshUrl, refreshTokenPath } = this.options;
    const body = JSON.stringify(refreshToken ? { [refreshTokenPath]: refreshToken } : {});
    const res = await pageRenewal(`${refreshUrl} ${body}`, () =>
      this.request<Record<string, unknown>>(refreshUrl, { method: 'POST', body })
    );

    return this.toResult(res);
  }

  /**
   * Only happens when the space declares `sessionExchangeUrl`, which is how it says its credentials are obtained in
   * the browser rather than issued by the server that renders it. The server is handed the credential and the name
   * of the provider that issued it — it has to know who to verify it with, and it must refuse anything else.
   */
  protected async requestExchange(): Promise<AuthResult<U> | undefined> {
    const accessToken = this.token?.accessToken;
    if (!this.options.sessionExchangeUrl || !accessToken) {
      return undefined;
    }

    const res = await this.request<Record<string, unknown>>(this.options.sessionExchangeUrl, {
      method: 'POST',
      // The space credential rides along: the backend has to know which space is asking before it can decide
      // whether this provider is one that space signs people in with.
      headers: { 'Content-Type': 'application/json', ...(this.spaceKey ? { 'x-access-token': this.spaceKey } : {}) },
      body: JSON.stringify({ provider: this.name, token: accessToken })
    });

    return this.toResult(res);
  }

  protected async requestIdentity(): Promise<AuthResult<U>> {
    if (!this.options.userUrl) {
      return { ok: false, reason: 'missing' };
    }

    const res = await this.request<Record<string, unknown>>(this.options.userUrl, { method: 'GET' });

    return this.toResult(res);
  }

  protected async requestLogout(): Promise<void> {
    if (!this.options.logoutUrl) {
      return;
    }

    await this.request(this.options.logoutUrl, { method: 'POST' });
  }

  /**
   * The backend ends them (`revokeUrl`, `{ scope }` posted), asked with the session's own token — a bearer needs no
   * CSRF token, and is the credential the backend reads first. No `revokeUrl`: refused, naming it, never a sign-out
   * here that left the other devices signed in.
   */
  protected async requestLogoutEverywhere(scope: SessionScope): Promise<void> {
    if (!this.options.revokeUrl) {
      throw new Error('This space signs out everywhere through its revokeUrl, and it names none (settings.revokeUrl)');
    }

    const accessToken = this.token?.accessToken;
    const res = await this.request(this.options.revokeUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
      },
      body: JSON.stringify({ scope })
    });
    if (res.reason && res.status !== 401) {
      throw new Error(`Signing out everywhere was refused (${String(res.status)})`);
    }
  }

  // Helpers

  private async request<T>(input: string, init: RequestInit): Promise<Response<T>> {
    let res: globalThis.Response;

    try {
      // A page drawn for a tenant named by its path asks under that path: who the caller is there — the roles they
      // hold in that tenant — is answered for the tenant the request names.
      res = await fetch(underTenantBase(input), {
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        ...init
      });
    } catch {
      // The backend was not reached, so it said nothing — which is not the same as saying no.
      return { status: 0, reason: 'network' };
    }

    let data: T | undefined;

    try {
      data = (await res.json()) as T;
    } catch {
      data = undefined;
    }

    // A refusal that is not about the session (a 4xx from a bad request, a 5xx from a backend having a bad day) leaves
    // the session exactly as it was — `ok` is false but there is nothing to conclude, so it reads as unreachable.
    return {
      data,
      status: res.status,
      reason: res.ok ? undefined : (authFailureFromResponse(res.status, data) ?? 'network')
    };
  }

  /**
   * A right password on an account with a second factor: a challenge, not a session with nobody in it. Read as the
   * latter it ended as `inactive`, and told somebody with a perfectly good account that it could not be used.
   */
  private challengeOf(res: Response<Record<string, unknown>>): MfaChallenge | undefined {
    const mfaToken = valueAt(res.data, 'mfaToken');

    return !res.reason && valueAt(res.data, 'mfaRequired') === true && typeof mfaToken === 'string' && mfaToken
      ? { ok: false, reason: 'mfa', mfaToken }
      : undefined;
  }

  private toResult(res: Response<Record<string, unknown>>): AuthResult<U> {
    if (res.reason) {
      return { ok: false, reason: res.reason };
    }

    const details = valueAt(res.data, this.options.detailsPath);
    const user = details !== null && typeof details === 'object' ? (details as U) : undefined;

    return { ok: true, user, token: this.tokenFrom(res.data) };
  }

  private tokenFrom(data?: Record<string, unknown>): TokenResult | undefined {
    const accessToken = stringAt(data, this.options.tokenPath);
    if (!accessToken) {
      return undefined;
    }

    const errors = valueAt(data, 'errors');

    return {
      ...(errors !== null && typeof errors === 'object' ? { errors: errors as Record<string, unknown> } : {}),
      accessToken,
      // Absent is fine: the base reads the lifetime off the token itself when a backend does not state one.
      expiresAt: secondsAt(data, this.options.expirationTimePath),
      refreshToken: stringAt(data, this.options.refreshTokenPath),
      refreshExpiresAt: secondsAt(data, this.options.refreshExpirationTimePath)
    };
  }
}

export default BasicAuthProvider;

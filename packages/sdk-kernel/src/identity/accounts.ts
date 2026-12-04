import type { CredentialCarrier } from './credentials';
import type { SSRSession } from '../types';

/**
 * An account, as whatever stores accounts reports one. Deliberately not a user model: these are the only fields any
 * decision here is made on, and a deployment maps its own row onto them.
 */
export interface AccountRecord {
  id: number;
  username: string;
  email: string;
  /** Suspended, deactivated, whatever the deployment calls it — an inactive account never gets a session. */
  active: boolean;
  /** Confirmed their address. An unverified account may still sign in; what it may *do* is a matter for RBAC. */
  verified: boolean;
  /** Absent for accounts that have no password — one created through an identity provider, for instance. */
  passwordHash?: string;
  /**
   * Unix seconds the refresh credential being renewed dies at, reported by `findByRefreshToken` — an override: left
   * out, the credential's own expiry decides.
   */
  refreshExpiresAt?: number;
  /**
   * Unix seconds the session being renewed BEGAN, for `lifetimes.session` — the cap on how long one may live
   * however often it renews. Only `findByRefreshToken` needs to report it, and only a deployment that sets a cap.
   *
   * The renewal window is already an idle timeout: a session nobody refreshes dies with its refresh token. This is
   * the other half, and without it a session that renews quietly renews forever.
   */
  sessionStartedAt?: number;
}

export interface AccountAccess {
  roles: string[];
  permissions: string[];
  /**
   * The roles it holds in each of a space's tenants, by the tenant's slug (`{ lola: ['owner'] }`), when the deployment
   * keeps them with the account rather than among the tenant's members: a tenant's page counts those of its own slug
   * as the space declares them (`settings.tenants.roles`), as it counts its members'.
   */
  tenants?: Record<string, string[]>;
}

/** What a session was created from, so a "your devices" list can name it. */
export interface SessionClient {
  userAgent?: string;
  ip?: string;
  /**
   * The host it was signed in on: a space's own (`acme.plitzi.app`), where its visitors sign in through the platform,
   * or the platform's. What "sign out of this site everywhere" ends — a host's cookies are its own, so its sessions
   * are what a visitor holds there, on every device.
   */
  host?: string;
  /**
   * The application holding it, when it is not a browser: a native client names itself when it registers
   * (`Plitzi CLI on dev-laptop`, software `plitzi-cli`). A user agent says which browser; this says which app.
   */
  app?: SessionApp;
}

export interface SessionApp {
  name: string;
  /** A stable name for the software, the same on every machine — what a list picks an icon by. */
  softwareId?: string;
}

/**
 * What an account is allowed to be. `inactive` is the account's own doing (deactivated, never confirmed);
 * `blocked` is the deployment's. Neither may hold a session — the distinction is for whoever has to explain it.
 */
export type AccountStatus = 'active' | 'inactive' | 'blocked';

/** One live session, as its owner may see it. Never the credential itself. */
export interface SessionSummary {
  id: number;
  userAgent?: string;
  ip?: string;
  app?: SessionApp;
  /** Where it was signed in (`SessionClient.host`): a space's own host, or the platform's. */
  host?: string;
  createdAt: number;
  /** When it was last used, where the store keeps it; a session never seen since it was made has none. */
  lastActiveAt?: number;
  expiresAt: number;
  /** The session asking. A device list without it invites someone to revoke the one they are using. */
  current: boolean;
}

/** A second factor as the store keeps it. `secret` is the TOTP seed; `recoveryCodes` are already hashed. */
export interface MfaRecord {
  secret: string;
  /** Unix seconds the enrolment was proven with a real code. Absent means started and never finished. */
  confirmedAt?: number;
  recoveryCodes?: string[];
  /**
   * The time step of the last code that was accepted. A code of that step or an earlier one is refused: a code is valid
   * for its whole window, and one watched over a shoulder or lifted from a phishing page would otherwise sign a second
   * person in within that window (RFC 6238 §5.2).
   */
  lastUsedStep?: number;
}

/** Something worth writing down. Fed to an audit log, a webhook, a SIEM — whatever the deployment has. */
export interface SecurityEvent {
  type:
    | 'login'
    | 'login.failed'
    | 'login.mfa-required'
    | 'logout'
    | 'signup'
    | 'password.changed'
    | 'password.reset'
    | 'profile.changed'
    | 'email.changed'
    | 'account.deleted'
    | 'session.revoked'
    | 'mfa.enabled'
    | 'mfa.disabled'
    | 'mfa.failed'
    | 'admin.status-changed'
    | 'admin.roles-changed'
    | 'admin.account-deleted'
    | 'admin.impersonated';
  /** Who it happened to. Absent when the attempt named nobody that exists. */
  userId?: number;
  /** Who did it, when that is somebody else — an administrator acting on an account. */
  actorId?: number;
  at: number;
  detail?: Record<string, unknown>;
  carrier?: CredentialCarrier;
}

export interface AccountQuery {
  /** Matched against username and email. */
  search?: string;
  status?: AccountStatus;
  limit?: number;
  offset?: number;
}

/**
 * Why a session is being written — which is not something the pair itself can say, and the difference matters to
 * any store that keeps more than one session per account.
 *
 * A sign-in creates a session. A renewal **replaces one**, and a store that cannot tell them apart grows a row per
 * renewal: a device list that fills with ghosts of the same browser, and a revoked session that comes back because
 * the row it was meant to overwrite is still there. A store that keeps a single pair on the account row ignores
 * this and overwrites either way, which is what it always did.
 */
export interface SessionContext {
  /** The credential being renewed. Absent for a fresh sign-in. */
  replaces?: { refreshToken?: string; accessToken?: string };
  client?: SessionClient;
}

/**
 * The user agent and the address, off whatever carried the request — what lets somebody tell their devices apart.
 * Nothing else here reads headers, so it is done once. The address is the host's when it resolved one, the proxies'
 * otherwise; it names a session in a list and decides nothing.
 */
export interface AccountAdapters {
  /**
   * Persist a freshly minted pair.
   *
   * `context` says whether this is a new session or one replacing another — see {@link SessionContext}. A store
   * with one pair per account may ignore it and overwrite; a store with a `session` table must not, or every
   * renewal leaves a row behind.
   */
  saveSession: (userId: number, session: SSRSession, context?: SessionContext) => Promise<void>;
  /**
   * Clear the pair, by whichever half the caller holds, or by account — and with `host` beside `userId`, only that
   * account's sessions signed in on that host (`SessionClient.host`): a site's sign-out everywhere, not the account's.
   */
  clearSession: (target: {
    accessToken?: string;
    refreshToken?: string;
    userId?: number;
    host?: string;
  }) => Promise<void>;
  /** Global roles and permissions, for the body a grant answers with. */
  loadAccess: (userId: number) => Promise<AccountAccess>;

  /** By id. Needed wherever a flow acts on the account already signed in — changing a password, deleting itself. */
  findById?: (userId: number) => Promise<AccountRecord | undefined>;
  /**
   * Change what an account says about itself. Only the keys present are touched — an absent `email` means "leave
   * it", never "clear it", which is what an implementation writing every column unconditionally would do.
   */
  updateAccount?: (
    userId: number,
    changes: { username?: string; email?: string }
  ) => Promise<AccountRecord | { taken: 'username' | 'email' }>;
  /**
   * Suspend, block or restore. Separate from `deleteAccount` because they are different acts with different
   * consequences: a suspension is reversible and keeps everything the account made.
   */
  setStatus?: (userId: number, status: AccountStatus) => Promise<void>;
  /**
   * Erase the account. Whether that means deleting a row or anonymising one is the deployment's call and it is a
   * real one — content, audit logs and invoices usually have to outlive the person. Either way it must end every
   * session, which deleting the account's sessions does.
   */
  deleteAccount?: (userId: number) => Promise<void>;
  /**
   * What would be lost if this account were deleted now, in sentences its owner can act on — "“Studio” has 3 spaces;
   * delete them or make somebody else an owner". Any at all and the deletion is refused, with the list.
   *
   * The account is what holds things a deployment cannot simply drop: a workspace nobody else owns, the spaces in it,
   * a plan still being paid for. Deleting it anyway leaves them orphaned — unreachable by anyone, and possibly still
   * billed. Optional, for a deployment whose accounts own nothing.
   */
  deletionBlockers?: (userId: number) => Promise<string[]>;
  /** Page through accounts, for an administrator. `total` is the count before the page was taken. */
  listAccounts?: (query: AccountQuery) => Promise<{ accounts: AccountRecord[]; total: number }>;
  /** Replace an account's global roles with exactly these. */
  setRoles?: (userId: number, roles: string[]) => Promise<void>;
  /** The account's live sessions. `currentToken` marks the one asking, so a device list can say "this device". */
  listSessions?: (userId: number, currentToken?: string) => Promise<SessionSummary[]>;
  /** End one session. Scoped by account: a session id from another account must not resolve. */
  revokeSession?: (userId: number, sessionId: number) => Promise<boolean>;
  /** End every session except the one asking. */
  revokeOtherSessions?: (userId: number, currentToken: string) => Promise<number>;

  findByUsername?: (username: string) => Promise<AccountRecord | undefined>;
  /**
   * Who `username` and `password` are, said by the accounts themselves — their own sign-in, an API's `POST /login` —
   * in place of `findByUsername` and a hash checked here: a backend reached through its API keeps its passwords and
   * hands over no hash. The account, or nothing for credentials it refuses. Never throws for a wrong password; a
   * backend that cannot answer throws, and the sign-in fails as the server's. `active`, a second factor and
   * `passwordSignInRefused` are asked of the account it answers, as after a hash.
   */
  verifyCredentials?: (username: string, password: string) => Promise<AccountRecord | undefined>;
  findByRefreshToken?: (token: string) => Promise<AccountRecord | undefined>;
  createAccount?: (account: {
    username: string;
    email: string;
    passwordHash: string;
    /** The terms the person accepted as they signed up, when the deployment asks for them (`terms`). */
    termsAccepted?: { version: string; at: Date };
  }) => Promise<AccountRecord>;
  /**
   * An account made by a backend that keeps its own passwords (`verifyCredentials`), from the password as typed — this
   * server's hash it could never check again — or which of the username and email is somebody's already.
   */
  registerAccount?: (account: {
    username: string;
    email: string;
    password: string;
    termsAccepted?: { version: string; at: Date };
  }) => Promise<AccountRecord | { taken: 'username' | 'email' }>;
  findByEmail?: (email: string) => Promise<AccountRecord | undefined>;
  /**
   * Why no account may be made here now, if none may — a limit the deployment holds (a plan's accounts, a closed
   * sign-up). Asked before an account is made; the refusal is a 403 with the reason `signup-closed` and these words.
   */
  signupRefused?: () => Promise<string | undefined>;
  /**
   * Why `account` may not sign in with a password, if it may not: its organization requires its own single sign-on.
   * Asked only once the password is proved right — what is said of an account before that is said to anybody who
   * types its address. The refusal is a 401 with the reason `sso-required` and these words — a 401 like `unverified`,
   * the other refusal of a right password: it is what a browser's sign-in reads a reason from.
   */
  passwordSignInRefused?: (account: AccountRecord) => Promise<string | undefined>;
  setPassword?: (userId: number, passwordHash: string) => Promise<void>;
  /** A new password handed as typed, to a backend that keeps its own (`accounts.changePassword`). */
  setPasswordAsTyped?: (userId: number, password: string) => Promise<void>;
  setResetToken?: (userId: number, token: string) => Promise<void>;
  findByResetToken?: (token: string) => Promise<AccountRecord | undefined>;
  setValidationToken?: (userId: number, token: string) => Promise<void>;
  findByValidationToken?: (token: string) => Promise<AccountRecord | undefined>;
  /**
   * Park an address the account asked to move to, with the token that will confirm it. It is NOT the account's
   * address yet, and nothing may sign in with it — the whole point is that the old one keeps working until the new
   * one is proven, so a typo is a nuisance instead of a lockout.
   *
   * Supplying these three (with `sendMail`) is what turns an email change into a confirmed one. A deployment that
   * leaves them out changes the address on the spot, which is the simpler thing and a legitimate choice.
   */
  setPendingEmail?: (userId: number, email: string, token: string) => Promise<void>;
  /** The account waiting on this confirmation, and the address it is waiting for. */
  findByPendingEmail?: (token: string) => Promise<{ account: AccountRecord; email: string } | undefined>;
  /** Forget the parked address — it was confirmed, superseded, or the account was closed. */
  clearPendingEmail?: (userId: number) => Promise<void>;
  /**
   * Confirm or un-confirm the address. Both directions from one adapter, because changing an email has to be able
   * to take verification away — a `markVerified` that only ever set it made that impossible to express.
   */
  setVerified?: (userId: number, verified: boolean) => Promise<void>;
  /**
   * A one-time code, hashed. `purpose` separates a sign-in link from anything else that uses the same table, and
   * `identifier` is what it was issued against — an email address, usually.
   */
  saveOtp?: (code: {
    purpose: string;
    identifier: string;
    codeHash: string;
    expiresAt: number;
    userId?: number;
  }) => Promise<void>;
  /** The live code for this purpose and identifier, if there is one. Expired rows may be returned or not. */
  findOtp?: (
    purpose: string,
    identifier: string
  ) => Promise<{ id: number; codeHash: string; expiresAt: number; userId?: number } | undefined>;
  /** Spend it. Deleting rather than flagging: a spent code that still exists is one a lookup can forget to exclude. */
  consumeOtp?: (id: number) => Promise<void>;
  /** The second factor for this account, if it has one. Without it, no MFA is offered at all. */
  loadMfa?: (userId: number) => Promise<MfaRecord | undefined>;
  saveMfa?: (userId: number, record: MfaRecord) => Promise<void>;
  deleteMfa?: (userId: number) => Promise<void>;
  /** Called for validation and password-reset mail. Without it neither flow is offered. */
  sendMail?: (message: { to: string; template: string; data: Record<string, string> }) => Promise<void>;
  /**
   * Turn a credential the browser obtained from an identity provider into an account here. Everything that decides
   * whether the credential is any good — which providers this deployment trusts, and that the token was minted for
   * *this* application — lives in the implementation, because only it knows.
   */
  exchangeCredential?: (
    provider: string,
    token: string,
    carrier: CredentialCarrier
  ) => Promise<AccountRecord | { error: string; status?: number } | undefined>;
}

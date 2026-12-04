import { forwardedIp } from '@plitzi/sdk-kernel/http';

import type { AuthOutcome } from './types';
import type { AccountRecord, SessionClient, AccountStatus } from '@plitzi/sdk-kernel/identity';
import type { CredentialCarrier } from '@plitzi/sdk-kernel/identity';
import type { AuthFailure } from '@plitzi/sdk-kernel/identity';

/**
 * The address a request came from: what the host resolved (`req.ip` behind its `trust proxy`), else what the proxy in
 * front says — `X-Forwarded-For` and the headers an edge sets in its place. The same reading for a session's device
 * and for the sign-in throttle, on any edge (a load balancer, a CDN, an ingress) and with none.
 */
export const addressOf = (carrier?: CredentialCarrier): string | undefined => {
  if (!carrier) {
    return undefined;
  }

  return carrier.ip || forwardedIp(carrier.headers) || undefined;
};

export const clientOf = (carrier?: CredentialCarrier): SessionClient | undefined => {
  if (!carrier) {
    return undefined;
  }

  const userAgent = carrier.headers['user-agent'];
  const ip = addressOf(carrier);
  const client: SessionClient = {
    ...(typeof userAgent === 'string' && userAgent ? { userAgent } : {}),
    ...(ip ? { ip } : {}),
    ...(carrier.hostname ? { host: carrier.hostname.toLowerCase() } : {})
  };

  return client.userAgent || client.ip || client.host ? client : undefined;
};

/**
 * The account store, as auth needs to see it. Every method is optional except the three the session cycle cannot do
 * without, and **what is absent decides what this server offers**: a deployment with no `createAccount` has no
 * signup, and its route answers 404 rather than failing at runtime. That rule is what lets one server serve a
 * deployment with its own user table and one that signs everybody in through an external provider.
 */

export const refuse = (status: number, error: string, reason?: AuthFailure): AuthOutcome => ({
  ok: false,
  status,
  body: reason ? { error, reason } : { error }
});

/** What each flow this deployment may not offer needs of its accounts (`adapters.users.accounts`), said when it is asked for. */
const NOT_OFFERED_BECAUSE = {
  signup:
    'Signing up is not offered here: the accounts give neither `signup.createAccount` nor `signup.register` (adapters.users.accounts.signup)',
  passwordLogin:
    'Signing in with a password is not offered here: the accounts give neither `verifyCredentials` nor `password` (adapters.users.accounts)',
  refresh: 'Renewing a session is not offered here: the session store keeps no refresh tokens',
  passwordReset:
    'Resetting a password is not offered here: the accounts keep no `recovery` (adapters.users.accounts.recovery, with findByEmail)',
  emailVerification:
    'Confirming an address is not offered here: the accounts keep no `verification` (adapters.users.accounts.verification)',
  passwordless:
    'Signing in with a mailed code is not offered here: the accounts keep no `codes` (adapters.users.accounts.codes, with findByEmail and mail)',
  mfa: 'A second factor is not offered here: the accounts keep no `mfa` (adapters.users.accounts.mfa)',
  profile: 'Changing a profile is not offered here: the accounts keep no `profile` (adapters.users.accounts.profile)',
  emailChange:
    'Changing an address is not offered here: the accounts keep no `email` (adapters.users.accounts.email, with profile and mail)',
  passwordChange:
    'Changing a password is not offered here: the accounts keep no `password.setPassword` (adapters.users.accounts.password)',
  accountDeletion:
    'Closing an account is not offered here: the accounts keep no `profile.deleteAccount` (adapters.users.accounts.profile)',
  sessionList:
    'Listing or ending one’s sessions is not offered here: the sessions are kept by a store of the deployment’s own that lists none',
  administration:
    'Administering accounts is not offered here: the accounts keep no `admin` (adapters.users.accounts.admin)',
  impersonation: 'Acting as another account is not offered here: the deployment names no permission for it',
  exchange:
    'Exchanging a credential for a session is not offered here: there is no `providers.exchange` (adapters.users.providers)',
  csrf: 'A CSRF token is not offered here: this deployment turned the check off (auth.csrf)'
} as const;

export type OfferedFlow = keyof typeof NOT_OFFERED_BECAUSE;

/** Why a flow is not offered here, and what would offer it. */
export const notOfferedBecause = (flow: OfferedFlow): string => NOT_OFFERED_BECAUSE[flow];

/**
 * A flow this deployment does not offer, asked for: a 404 that says which, and what its accounts lack to offer it. A
 * bare "Not found" was read by a page as done — Turnero told a person a reset link was on its way that nobody sent.
 */
export const notOffered = (flow: OfferedFlow): AuthOutcome => ({
  ok: false,
  status: 404,
  body: { error: NOT_OFFERED_BECAUSE[flow], reason: 'not-offered' }
});

/**
 * A secret a signed-in account got wrong — its current password, a second factor's code: a `403` that names which
 * (`code`), so a page tells it from a refused CSRF check, a 403 too. Never a `401`: the session is good and stays, and
 * every client renews on a 401 (`authFailureFromResponse`).
 */
export const wrongSecret = (secret: 'password' | 'code'): AuthOutcome => ({
  ok: false,
  status: 403,
  body: {
    error: secret === 'password' ? 'Invalid credentials' : 'Invalid code',
    code: secret === 'password' ? 'wrong-password' : 'wrong-code'
  }
});

/**
 * A field from a request body, as a string. Numbers count: JSON carries an all-digits password as a number, and a
 * client that sends one has supplied a password — refusing it as "credentials are required" is a lie about what
 * arrived. Objects and arrays do not, since `[object Object]` is not a value anybody sent.
 */
export const asText = (value: unknown): string => {
  if (typeof value === 'string') {
    return value;
  }

  return typeof value === 'number' && Number.isFinite(value) ? String(value) : '';
};

export const asString = (value: unknown): string => asText(value).trim();

/**
 * The destination a caller named, for a mail to carry — or nothing at all.
 *
 * Carried, not judged: the kernel has no redirect policy, and the link it ends up in is composed by the deployment,
 * which vets it there (`createRedirectPolicy`). Absent rather than empty when there is none, so a mail template never
 * has to know that `''` means "nowhere".
 */
export const destinationOf = (value: unknown): { redirect?: string } => {
  const redirect = asString(value);

  return redirect ? { redirect } : {};
};

export const now = (): number => Math.floor(Date.now() / 1000);

export const MINUTE = 60;
export const HOUR = 3600;

/**
 * How long the things this server mails or hands out stay good for. Constants rather than configuration: each is a
 * security answer with one sensible value, and an option here is a question every deployment has to work out an
 * answer to before it can start.
 */
export const LIFETIME = {
  /** A code from an email. Long enough to go and find it, short enough that a stolen one is worthless. */
  signInCode: 10 * MINUTE,
  /** A reset link IS a password, and it sits in an inbox, a mail archive, a forwarded ticket. */
  resetLink: HOUR,
  /** Confirming an address is not a credential in the same way, and people read their mail tomorrow. */
  confirmLink: 24 * HOUR,
  /** A borrowed session — see `admin.impersonate`. Short, and it cannot renew. */
  impersonation: 15 * MINUTE
};

export const STATUSES: AccountStatus[] = ['active', 'inactive', 'blocked'];

/**
 * Why an account may not hold a session, when it may not.
 *
 * `active` answers whether it may sign in at all; `verified` answers whether its owner can do anything about that.
 * A deployment where confirming an address is what makes an account active — Plitzi is one — refuses both through
 * the same flag, so a screen told only `inactive` has to tell somebody whose address has simply never answered that
 * their password was wrong. It was, in fact, right.
 */
export const deniedReason = (account?: { verified: boolean }): AuthFailure =>
  account && !account.verified ? 'unverified' : 'inactive';

/** An account as it may be shown. Never the password hash, and never the credentials — not even to an admin. */
export const profileOf = (account: AccountRecord) => ({
  id: account.id,
  username: account.username,
  email: account.email,
  active: account.active,
  verified: account.verified
});

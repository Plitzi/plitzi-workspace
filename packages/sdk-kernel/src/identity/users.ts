import type { AccountAccess, AccountAdapters, AccountQuery, AccountRecord, AccountStatus, MfaRecord } from './accounts';
import type { IdentityAdapters, SpaceMembership, StoredSpaceToken } from './identity';

/**
 * Who a deployment's people are, as `adapters.users.accounts` says it: grouped by what a flow needs. A group is whole or
 * absent — absent, its flows are not offered; half there, the server refuses to start and names what is missing — so
 * what a deployment offers is read off which groups it gives, not off forty functions one by one.
 */
export interface UsersAccounts {
  /** By id: who a session is, read as it is made and renewed. */
  findById: (userId: number) => Promise<AccountRecord | undefined>;
  /** The account's roles and permissions, kept with its session. */
  loadAccess: (userId: number) => Promise<AccountAccess>;
  /** By address: signing in with one, password recovery, sign-up's uniqueness, passwordless codes. */
  findByEmail?: (email: string) => Promise<AccountRecord | undefined>;
  /**
   * Who `username` and `password` are, said by the accounts themselves — a backend's own sign-in, its API's
   * `POST /login` — in place of `password` and a hash checked here. Never throws for a wrong password.
   */
  verifyCredentials?: (username: string, password: string) => Promise<AccountRecord | undefined>;
  /**
   * A new password for an account, handed as typed to a backend that keeps its own (`verifyCredentials`): what a reset
   * (`recovery`) and a change set, where a store of hashes is given one (`password.setPassword`). The current one is
   * checked by `verifyCredentials` too.
   */
  changePassword?: (userId: number, password: string) => Promise<void>;
  /** Signing in with a password whose hash is kept with the account (`AccountRecord.passwordHash`). */
  password?: {
    findByUsername: (username: string) => Promise<AccountRecord | undefined>;
    /** Changing it, and setting a new one through `recovery`. */
    setPassword?: (userId: number, passwordHash: string) => Promise<void>;
    /** Why `account` may not sign in with a password: its organization signs it in itself (a 401 `sso-required`). */
    signInRefused?: (account: AccountRecord) => Promise<string | undefined>;
    /**
     * How this store's hashes are made and checked — its own format, as its tables are (a store full of bcrypt hashes
     * keeps bcrypt). Absent, the kernel's: scrypt (`hashPassword`, `verifyPassword` of `@plitzi/sdk-kernel/identity`).
     */
    hash?: (password: string) => Promise<string>;
    verify?: (password: string, hash: string) => Promise<boolean>;
  };
  /**
   * Making accounts, one of two ways: `createAccount`, handed the password's hash, where this store keeps the hashes
   * (`password`); `register`, handed the password as typed, where a backend keeps its own and checks them
   * (`verifyCredentials`) — answering the account, or `{ taken: 'username' | 'email' }`.
   */
  signup?: {
    createAccount?: NonNullable<AccountAdapters['createAccount']>;
    register?: NonNullable<AccountAdapters['registerAccount']>;
    /** Why no account may be made now, if none may: a 403 `signup-closed` with these words. */
    refused?: () => Promise<string | undefined>;
  };
  /** A forgotten password, reset through a mailed link: needs `findByEmail`, `password.setPassword` and `mail`. */
  recovery?: {
    setResetToken: (userId: number, token: string) => Promise<void>;
    findByResetToken: (token: string) => Promise<AccountRecord | undefined>;
  };
  /** An address confirmed through a mailed link: needs `mail`. */
  verification?: {
    setValidationToken: (userId: number, token: string) => Promise<void>;
    findByValidationToken: (token: string) => Promise<AccountRecord | undefined>;
    setVerified: (userId: number, verified: boolean) => Promise<void>;
  };
  /** A change of address confirmed before it is made: needs `profile` and `mail`. */
  email?: {
    setPendingEmail: (userId: number, email: string, token: string) => Promise<void>;
    findByPendingEmail: (token: string) => Promise<{ account: AccountRecord; email: string } | undefined>;
    clearPendingEmail: (userId: number) => Promise<void>;
  };
  /** What a person changes of themselves. */
  profile?: {
    /**
     * The account changed — or which of the two is somebody else's, as a backend that keeps its own accounts says it
     * (`{ taken }`, a 409 naming the field): a store the server reads looks it up itself (`findByEmail`, `password`).
     */
    updateAccount: (
      userId: number,
      changes: { username?: string; email?: string }
    ) => Promise<AccountRecord | { taken: 'username' | 'email' }>;
    deleteAccount?: (userId: number) => Promise<void>;
    /** What deleting the account would lose, in sentences its owner can act on: any, and it is refused. */
    deletionBlockers?: (userId: number) => Promise<string[]>;
  };
  /** A second factor (TOTP and recovery codes). */
  mfa?: {
    load: (userId: number) => Promise<MfaRecord | undefined>;
    save: (userId: number, record: MfaRecord) => Promise<void>;
    remove: (userId: number) => Promise<void>;
  };
  /** One-time codes by email — signing in without a password: needs `findByEmail` and `mail`. */
  codes?: {
    save: NonNullable<AccountAdapters['saveOtp']>;
    find: NonNullable<AccountAdapters['findOtp']>;
    consume: (id: number) => Promise<void>;
  };
  /** An administrator's: listing accounts, suspending, giving roles. */
  admin?: {
    list: (query: AccountQuery) => Promise<{ accounts: AccountRecord[]; total: number }>;
    setStatus: (userId: number, status: AccountStatus) => Promise<void>;
    setRoles: (userId: number, roles: string[]) => Promise<void>;
  };
  /** Who belongs to a space, for space-level permission checks. */
  memberships?: { find: (userId: number, spaceId: number) => Promise<SpaceMembership | undefined> };
  /** The mail the flows above send. */
  mail?: { send: NonNullable<AccountAdapters['sendMail']> };
}

/**
 * Sessions kept by the deployment itself, in its own tables — the session half of an account store. `createMysqlStore`
 * answers one; any key-value store does instead (`SessionKv`, kept by `createKvSessions`).
 */
export type SessionStore = Pick<IdentityAdapters, 'findAccountByToken'> &
  Pick<AccountAdapters, 'saveSession' | 'clearSession'> &
  Partial<Pick<AccountAdapters, 'findByRefreshToken' | 'listSessions' | 'revokeSession' | 'revokeOtherSessions'>>;

/** A space's own credentials — what the builder, the MCP or a site holds for it — by the token presented. */
export interface UsersGrants {
  find: (token: string) => Promise<StoredSpaceToken | undefined>;
}

/** Each group whole, and what a group needs of the others: what is wrong, in words naming the flow it would serve. */
export const accountsProblems = (accounts: UsersAccounts): string[] => {
  const needs = (group: string, flow: string, ...missing: (string | false)[]): string[] =>
    missing
      .filter((name): name is string => name !== false)
      .map(name => `accounts.${group} needs ${name}: ${flow} is not offered without it`);

  const { signup } = accounts;

  return [
    ...(signup && Boolean(signup.createAccount) === Boolean(signup.register)
      ? [
          `accounts.signup gives ${signup.createAccount ? 'both createAccount and register' : 'neither createAccount nor register'}: one — createAccount where this store keeps the passwords' hashes (accounts.password), register where a backend keeps its own (accounts.verifyCredentials)`
        ]
      : []),
    ...(accounts.changePassword && !accounts.verifyCredentials
      ? [
          'accounts.changePassword is for a backend that keeps its own passwords, which signs them in (accounts.verifyCredentials): give it, or set hashes with accounts.password.setPassword'
        ]
      : []),
    ...(accounts.changePassword && accounts.password?.setPassword
      ? [
          "accounts gives both changePassword and password.setPassword: one — setPassword where this store keeps the passwords' hashes, changePassword where a backend keeps its own"
        ]
      : []),
    ...(accounts.recovery
      ? needs(
          'recovery',
          'password reset',
          !accounts.findByEmail && 'accounts.findByEmail',
          !accounts.password?.setPassword &&
            !accounts.changePassword &&
            'accounts.password.setPassword (or accounts.changePassword)',
          !accounts.mail && 'accounts.mail'
        )
      : []),
    ...(accounts.verification ? needs('verification', 'confirming an address', !accounts.mail && 'accounts.mail') : []),
    ...(accounts.email
      ? needs(
          'email',
          'a confirmed change of address',
          !accounts.profile && 'accounts.profile',
          !accounts.mail && 'accounts.mail'
        )
      : []),
    ...(accounts.codes
      ? needs(
          'codes',
          'signing in with a code',
          !accounts.findByEmail && 'accounts.findByEmail',
          !accounts.mail && 'accounts.mail'
        )
      : [])
  ];
};

/**
 * The accounts as the auth flows read them: one function per question. Internal to the server — what a deployment
 * gives is `UsersAccounts` — and the one place the groups are read, so a group's member and the flow's name never
 * disagree.
 */
export const flatAccounts = (
  accounts: UsersAccounts,
  grants?: UsersGrants
): Omit<AccountAdapters, 'saveSession' | 'clearSession'> & Omit<IdentityAdapters, 'findAccountByToken'> => {
  const { findById, loadAccess, findByEmail, verifyCredentials, password, signup, recovery, verification } = accounts;
  const { email, profile, mfa, codes, admin, memberships, mail } = accounts;

  return {
    findById,
    loadAccess,
    ...(findByEmail ? { findByEmail } : {}),
    ...(verifyCredentials ? { verifyCredentials } : {}),
    ...(accounts.changePassword ? { setPasswordAsTyped: accounts.changePassword } : {}),
    ...(password
      ? {
          findByUsername: password.findByUsername,
          ...(password.setPassword ? { setPassword: password.setPassword } : {}),
          ...(password.signInRefused ? { passwordSignInRefused: password.signInRefused } : {})
        }
      : {}),
    ...(signup
      ? {
          ...(signup.createAccount ? { createAccount: signup.createAccount } : {}),
          ...(signup.register ? { registerAccount: signup.register } : {}),
          ...(signup.refused ? { signupRefused: signup.refused } : {})
        }
      : {}),
    ...(recovery ? { setResetToken: recovery.setResetToken, findByResetToken: recovery.findByResetToken } : {}),
    ...(verification
      ? {
          setValidationToken: verification.setValidationToken,
          findByValidationToken: verification.findByValidationToken,
          setVerified: verification.setVerified
        }
      : {}),
    ...(email
      ? {
          setPendingEmail: email.setPendingEmail,
          findByPendingEmail: email.findByPendingEmail,
          clearPendingEmail: email.clearPendingEmail
        }
      : {}),
    ...(profile
      ? {
          updateAccount: profile.updateAccount,
          ...(profile.deleteAccount ? { deleteAccount: profile.deleteAccount } : {}),
          ...(profile.deletionBlockers ? { deletionBlockers: profile.deletionBlockers } : {})
        }
      : {}),
    ...(mfa ? { loadMfa: mfa.load, saveMfa: mfa.save, deleteMfa: mfa.remove } : {}),
    ...(codes ? { saveOtp: codes.save, findOtp: codes.find, consumeOtp: codes.consume } : {}),
    ...(admin ? { listAccounts: admin.list, setStatus: admin.setStatus, setRoles: admin.setRoles } : {}),
    ...(memberships ? { findMembership: memberships.find } : {}),
    ...(mail ? { sendMail: mail.send } : {}),
    ...(grants ? { findSpaceToken: grants.find } : {})
  };
};

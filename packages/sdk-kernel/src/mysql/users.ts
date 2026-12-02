import type { MysqlAccountStore } from './accounts';
import type { SessionStore, UsersAccounts, UsersGrants } from '../identity';

/** A deployment's people kept on MySQL, as `adapters.users` takes them: accounts grouped, sessions, space credentials. */
export type MysqlUsers = { accounts: UsersAccounts; sessions: SessionStore; grants: UsersGrants };

/**
 * The account store's adapters grouped as `adapters.users` reads them. What sends mail — password recovery, confirming
 * an address or a change of it, signing in with a code — is offered only with `mail`: a group the server could not
 * serve is not offered, rather than refused at start.
 */
export const mysqlUsers = (store: MysqlAccountStore, mail?: UsersAccounts['mail']): MysqlUsers => ({
  accounts: {
    findById: store.findById,
    loadAccess: store.loadAccess,
    findByEmail: store.findByEmail,
    password: { findByUsername: store.findByUsername, setPassword: store.setPassword },
    signup: { createAccount: store.createAccount },
    profile: { updateAccount: store.updateAccount, deleteAccount: store.deleteAccount },
    mfa: { load: store.loadMfa, save: store.saveMfa, remove: store.deleteMfa },
    admin: { list: store.listAccounts, setStatus: store.setStatus, setRoles: store.setRoles },
    memberships: { find: store.findMembership },
    ...(mail
      ? {
          mail,
          recovery: { setResetToken: store.setResetToken, findByResetToken: store.findByResetToken },
          verification: {
            setValidationToken: store.setValidationToken,
            findByValidationToken: store.findByValidationToken,
            setVerified: store.setVerified
          },
          email: {
            setPendingEmail: store.setPendingEmail,
            findByPendingEmail: store.findByPendingEmail,
            clearPendingEmail: store.clearPendingEmail
          },
          codes: { save: store.saveOtp, find: store.findOtp, consume: store.consumeOtp }
        }
      : {})
  },
  sessions: {
    findAccountByToken: store.findAccountByToken,
    saveSession: store.saveSession,
    clearSession: store.clearSession,
    findByRefreshToken: store.findByRefreshToken,
    listSessions: store.listSessions,
    revokeSession: store.revokeSession,
    revokeOtherSessions: store.revokeOtherSessions
  },
  grants: { find: store.findSpaceToken }
});

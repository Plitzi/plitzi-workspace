import type { ChoiceCardsOption } from '@pmodules/App/components/ChoiceCards';
import type { StoreValue } from '@pmodules/Tenants/components/StoreChoice';

/**
 * How the site signs people in, as a person chooses it. Two settings make it: the schema's `userProvider` and whether
 * the space keeps accounts of its own (`SpaceTenancy.accounts.enabled`). Its own accounts answer on its own host's
 * `/auth`, which the page asks as it would any API (`userProvider: 'basic'`, `SITE_ACCOUNT_PATHS`); Plitzi accounts sign
 * in by redirect (`'server'`).
 */
export type SignInMode = 'none' | 'plitzi' | 'site' | 'api';

export const SIGN_IN_MODES: readonly (ChoiceCardsOption<SignInMode> & { label: string })[] = [
  { value: 'none', label: 'No sign-in', description: 'Every page is public. Right for a website or a landing page.' },
  {
    value: 'plitzi',
    label: 'Plitzi accounts',
    description: '“Sign in with Plitzi”, for your team and anyone you give a role to by email.'
  },
  {
    value: 'site',
    label: 'Your site’s accounts',
    description:
      'People create an account on your site with their email. Plitzi stores the accounts, encrypted and only for this site.',
    recommended: true
  },
  {
    value: 'api',
    label: 'Your own API',
    description: 'For accounts you already have. Your server checks the password, and the site keeps the session.'
  }
];

/** Where the site's own accounts answer, on its own host: what a page signed in with them asks. */
export const SITE_ACCOUNT_PATHS = {
  loginUrl: '/auth/login',
  userUrl: '/auth/session',
  refreshUrl: '/auth/refresh',
  logoutUrl: '/auth/logout'
} as const;

export const modeOf = (userProvider: string | undefined, accountsEnabled: boolean): SignInMode => {
  if (accountsEnabled) {
    return 'site';
  }

  if (userProvider === 'basic') {
    return 'api';
  }

  return userProvider === 'server' ? 'plitzi' : 'none';
};

/** The `userProvider` a mode writes; none is the setting left out. */
export const providerOf = (mode: SignInMode): string | undefined => {
  if (mode === 'plitzi') {
    return 'server';
  }

  return mode === 'none' ? undefined : 'basic';
};

/**
 * Everything that describes your own API, cleared as a unit when the provider changes. Listed once: settings left
 * behind by a previous provider are read by the next one, which is how a space ends up pointed at half of an old API.
 */
export const API_SETTINGS = [
  'loginUrl',
  'userUrl',
  'refreshUrl',
  'logoutUrl',
  'revokeUrl',
  'detailsPath',
  'tokenPath',
  'refreshTokenPath',
  'expirationTimePath',
  'refreshExpirationTimePath',
  'sessionHintCookie',
  'sessionExchangeUrl',
  'mfaUrl'
] as const;

export type ApiSetting = (typeof API_SETTINGS)[number];

export type ApiField = { setting: ApiSetting; label: string; description: string; placeholder: string };

/** The API's addresses: where the site asks. */
export const API_ADDRESSES: readonly ApiField[] = [
  {
    setting: 'loginUrl',
    label: 'Sign-in',
    description: 'Where the email and password are sent. Variables follow the environment: {{baseUrl}}/auth/login.',
    placeholder: '{{baseUrl}}/auth/login'
  },
  {
    setting: 'userUrl',
    label: 'Profile',
    description: 'Returns who is signed in.',
    placeholder: '{{baseUrl}}/auth/me'
  },
  { setting: 'logoutUrl', label: 'Sign-out', description: 'Ends the session.', placeholder: '{{baseUrl}}/auth/logout' },
  {
    setting: 'refreshUrl',
    label: 'Renew',
    description: 'Optional. Gets a new session before the old one expires.',
    placeholder: '{{baseUrl}}/auth/refresh'
  },
  {
    setting: 'revokeUrl',
    label: 'Sign out everywhere',
    description: 'Optional. Ends the person’s sessions on every device.',
    placeholder: '{{baseUrl}}/auth/revoke'
  },
  {
    setting: 'mfaUrl',
    label: 'Second factor',
    description: 'Optional. Completes a sign-in that asks for a code.',
    placeholder: '{{baseUrl}}/auth/mfa'
  },
  {
    setting: 'sessionExchangeUrl',
    label: 'Session exchange',
    description: 'Optional. For a sign-in that happens in the browser.',
    placeholder: '{{baseUrl}}/auth/exchange'
  }
];

/** Where each value is in the API's answer — the defaults are what most APIs answer. */
export const API_PATHS: readonly ApiField[] = [
  { setting: 'detailsPath', label: 'The person', description: 'Their name, email…', placeholder: 'details' },
  { setting: 'tokenPath', label: 'The token', description: 'Sent with each request.', placeholder: 'access_token' },
  {
    setting: 'refreshTokenPath',
    label: 'The refresh token',
    description: 'Sent to renew the session.',
    placeholder: 'refresh_token'
  },
  {
    setting: 'expirationTimePath',
    label: 'When the token expires',
    description: 'A time in the response.',
    placeholder: 'expire_at'
  },
  {
    setting: 'refreshExpirationTimePath',
    label: 'When the refresh token expires',
    description: 'A time in the response.',
    placeholder: 'refresh_expire_at'
  }
];

export type SessionGate = 'optimistic' | 'strict';

/** What the card edits, as it was saved — and, with a person's edits on top, as it will be. */
export type SignInDraft = {
  mode: SignInMode;
  tokenStorage: string;
  api: Record<ApiSetting, string>;
  sessionGate: SessionGate;
  sessionRevalidateSeconds: string;
  mailCredential: string;
  store: StoreValue;
};

export type SignInEdits = Partial<Omit<SignInDraft, 'api'>> & { api?: Partial<Record<ApiSetting, string>> };

/** Every API setting empty: where your own API starts, so none of another way's addresses is kept by mistake. */
export const EMPTY_API = Object.fromEntries(API_SETTINGS.map(setting => [setting, ''])) as Record<ApiSetting, string>;

export const draftOf = (saved: SignInDraft, edits: SignInEdits): SignInDraft => ({
  ...saved,
  ...edits,
  api: { ...saved.api, ...edits.api }
});

const sameStore = (a: StoreValue, b: StoreValue) => a.store === b.store && a.credential === b.credential;

/** What of the draft differs from what is saved — the schema's settings and the space's accounts, apart. */
export const changesOf = (saved: SignInDraft, draft: SignInDraft) => {
  const api = API_SETTINGS.filter(setting => saved.api[setting] !== draft.api[setting]);
  const schema =
    saved.mode !== draft.mode ||
    api.length > 0 ||
    saved.tokenStorage !== draft.tokenStorage ||
    saved.sessionGate !== draft.sessionGate ||
    saved.sessionRevalidateSeconds !== draft.sessionRevalidateSeconds;
  const accounts =
    (saved.mode === 'site') !== (draft.mode === 'site') ||
    (draft.mode === 'site' && (saved.mailCredential !== draft.mailCredential || !sameStore(saved.store, draft.store)));

  return { api, schema, accounts, any: schema || accounts };
};

/** What saving this draft does that a person should know before — in a sentence, or nothing. */
export const consequenceOf = (saved: SignInDraft, draft: SignInDraft, guardedPages: number): string | undefined => {
  if (saved.mode === draft.mode) {
    return undefined;
  }

  if (draft.mode === 'none') {
    return guardedPages > 0
      ? `Nobody can sign in, so the ${String(guardedPages)} page${guardedPages === 1 ? '' : 's'} that need it can’t be opened.`
      : 'Nobody can sign in. Your pages stay as they are.';
  }

  if (saved.mode === 'site') {
    return 'Your site’s accounts are kept in case you come back to them, but they can’t sign in meanwhile.';
  }

  if (draft.mode === 'site') {
    return 'Your site now signs people in with its own accounts, on its own /auth.';
  }

  return 'Everyone who is signed in has to sign in again.';
};

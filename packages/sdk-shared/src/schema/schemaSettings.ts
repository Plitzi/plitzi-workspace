import { isRedirectList } from '../navigation/redirects';

import type { Schema } from '../types';

type Settings = Schema['settings'];

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** What a setting is written as, in the words its refusal says it with. */
const SHAPES = {
  text: { said: 'text', takes: (value: unknown) => typeof value === 'string' },
  flag: { said: 'true or false', takes: (value: unknown) => typeof value === 'boolean' },
  number: { said: 'a number', takes: (value: unknown) => typeof value === 'number' && Number.isFinite(value) },
  texts: {
    said: 'a list of texts',
    takes: (value: unknown) => Array.isArray(value) && value.every(one => typeof one === 'string')
  },
  textsByName: {
    said: 'texts by their name',
    takes: (value: unknown) => isObject(value) && Object.values(value).every(one => typeof one === 'string')
  },
  colour: {
    said: 'a colour, or one per scheme — { light, dark }',
    takes: (value: unknown) =>
      typeof value === 'string' ||
      (isObject(value) &&
        Object.entries(value).every(
          ([scheme, one]) => (scheme === 'light' || scheme === 'dark') && typeof one === 'string'
        ))
  },
  redirects: { said: 'a list of { from, to, status? }, its status 301 or 302', takes: isRedirectList },
  object: { said: 'an object', takes: (value: unknown) => isObject(value) }
} as const;

/**
 * Every setting a space can carry and what it is written as, held to the `Schema['settings']` type: what the builder
 * writes (`SCHEMA_UPDATE_SETTINGS`), the reader of a space keeps and a save is held to. A key outside it is one nothing
 * reads any more — `head`, from before a space declared its fonts.
 */
const SETTING_SHAPES = {
  keepState: 'flag',
  stateStorage: 'text',
  transientState: 'texts',
  keptState: 'texts',
  paintedState: 'texts',
  browserState: 'texts',
  robotsTxt: 'text',
  redirects: 'redirects',
  securityTxt: 'text',
  llmsTxt: 'text',
  blockAiCrawlers: 'texts',
  viewTransitions: 'flag',
  siteName: 'text',
  language: 'text',
  favicon: 'text',
  shareImage: 'text',
  themeColor: 'colour',
  customCss: 'text',
  withheldPage: 'text',
  wholeDocument: 'flag',
  visitorRoles: 'object',
  tenants: 'object',
  userProvider: 'text',
  tokenStorage: 'text',
  loginUrl: 'text',
  userUrl: 'text',
  refreshUrl: 'text',
  logoutUrl: 'text',
  revokeUrl: 'text',
  detailsPath: 'text',
  tokenPath: 'text',
  refreshTokenPath: 'text',
  expirationTimePath: 'text',
  refreshExpirationTimePath: 'text',
  sessionHintCookie: 'text',
  sessionExchangeUrl: 'text',
  mfaUrl: 'text',
  sessionGate: 'text',
  sessionRevalidateSeconds: 'number',
  debugMode: 'flag',
  computed: 'textsByName',
  channels: 'object'
} as const satisfies Record<keyof Settings, keyof typeof SHAPES>;

/** Whether a key is a setting a space may carry: one the builder may write, though the space has no value for it yet. */
export const isSchemaSetting = (key: string): key is keyof typeof SETTING_SHAPES => Object.hasOwn(SETTING_SHAPES, key);

/** Every setting a space can carry. */
export const SCHEMA_SETTINGS = Object.keys(SETTING_SHAPES).filter(isSchemaSetting);

/**
 * What writing a setting asks of a role on the space: managing it, but for its redirects, which whoever may move a page
 * keeps as they move it.
 */
export const settingPermission = (path: string): 'spaceUpdate' | 'spaceManage' =>
  path === 'redirects' ? 'spaceUpdate' : 'spaceManage';

/** One setting kept that nothing reads (`setting-unknown`) or that what reads it cannot take (`setting-value`). */
export type SettingProblem = { code: 'setting-unknown' | 'setting-value'; setting?: string; message: string };

/**
 * Every way a space's settings are kept that its page cannot read, off the document as it was stored or written,
 * whatever its type says: a text saved as the settings themselves, a list where a text goes, a key that is no setting.
 */
export const settingProblems = (settings: unknown): SettingProblem[] => {
  if (settings === undefined || settings === null) {
    return [];
  }

  if (!isObject(settings)) {
    return [
      { code: 'setting-value', message: "The space's settings are an object of them by name, and nothing else." }
    ];
  }

  return Object.entries(settings).flatMap(([setting, value]): SettingProblem[] => {
    if (!isSchemaSetting(setting)) {
      return [
        { code: 'setting-unknown', setting, message: `"${setting}" is no setting of a space, so nothing reads it.` }
      ];
    }

    const shape = SHAPES[SETTING_SHAPES[setting]];

    return value === undefined || value === null || shape.takes(value)
      ? []
      : [{ code: 'setting-value', setting, message: `The setting "${setting}" is written as ${shape.said}.` }];
  });
};

/**
 * What one setting holds — text, a number, a flag, a list of keys, the visitors' roles, a colour a scheme — or nothing,
 * to leave it out: what the builder writes one with.
 */
export type SchemaSettingValue = Settings[keyof Settings] | undefined;

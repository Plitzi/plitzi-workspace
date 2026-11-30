import { cookieFromHeader, documentCookies } from '../helpers/cookies';

/**
 * A visitor's cookie consent: which kinds of cookie a site may set for them, as the EU's rules ask a site to find out
 * before it sets any it does not need.
 *
 * The categories are the platform's, the same on every space — the ones the regulators' guidance names — so anything
 * that sets cookies can say which it needs (an `embed` of a video waits for `marketing`), and a page can read the
 * answer by name (`{{ consent.analytics }}`). `necessary` is always granted: what the site needs to work is not asked.
 *
 * The answer is kept in a cookie of its own — the browser's, never an account's, so signing in or out does not ask
 * again — that the server reads too: a page is drawn with the banner only while nothing was decided, and with a
 * video's player rather than its placeholder once its category is granted, so nothing is swapped as the page hydrates.
 */

export const CONSENT_CATEGORIES = ['necessary', 'preferences', 'analytics', 'marketing'] as const;

export type ConsentCategory = (typeof CONSENT_CATEGORIES)[number];

/** Each category as a person reads it. */
export const CONSENT_LABELS: Record<ConsentCategory, string> = {
  necessary: 'Necessary',
  preferences: 'Preferences',
  analytics: 'Analytics',
  marketing: 'Marketing'
};

/** What each category's cookies are for, in a line a visitor reads before ticking it. */
export const CONSENT_DESCRIPTIONS: Record<ConsentCategory, string> = {
  necessary: 'What the site needs to work: signing in, security and the choice you make here. Always on.',
  preferences: 'Remembering your choices, such as your language or region, for your next visit.',
  analytics: 'Counting visits and how the site is used, so it can be improved.',
  marketing: 'Content from other sites, such as videos and maps, and ads that match your interests.'
};

/** The categories a visitor may refuse: every one but `necessary`. */
export const OPTIONAL_CONSENT_CATEGORIES = ['preferences', 'analytics', 'marketing'] as const;

export type OptionalConsentCategory = (typeof OPTIONAL_CONSENT_CATEGORIES)[number];

/** What a cookie banner's button does: grant every category asked about, none, the ones ticked, or show them. */
export type ConsentAction = 'acceptAll' | 'rejectOptional' | 'save' | 'settings';

/** How the visitor answered: everything, only what is necessary, or category by category. */
export type ConsentChoice = 'all' | 'necessary' | 'custom';

/** What a visitor decided, and when (seconds, UTC). */
export type ConsentDecision = { choice: ConsentChoice; granted: OptionalConsentCategory[]; at: number };

/** What `consent` publishes to a page: whether anything was decided, how, and each category's answer. */
export type ConsentSource = { decided: boolean; choice: ConsentChoice | '' } & Record<ConsentCategory, boolean>;

/**
 * How long an answer is kept before the visitor is asked again: six months, as the regulators recommend — a choice
 * made once is not a choice made for ever, and a browser left unused forgets it.
 */
export const CONSENT_MAX_AGE_SECONDS = 60 * 60 * 24 * 182;

/** The version of the cookie's format: a format this one cannot read is no answer, and the visitor is asked again. */
const FORMAT = '1';

const CHOICE_CODES: Record<ConsentChoice, string> = { all: 'a', necessary: 'n', custom: 'c' };

const CATEGORY_CODES: Record<OptionalConsentCategory, string> = { preferences: 'p', analytics: 's', marketing: 'm' };

export const isConsentCategory = (value: unknown): value is ConsentCategory =>
  CONSENT_CATEGORIES.some(category => category === value);

export const isOptionalConsentCategory = (value: unknown): value is OptionalConsentCategory =>
  OPTIONAL_CONSENT_CATEGORIES.some(category => category === value);

/**
 * Per space, as its kept state is — and per port, because a cookie's scope is the host without it: two spaces served
 * from `localhost` on two ports would otherwise answer for each other (see `paintedStateCookieName`).
 */
export const consentCookieName = (webId: number, host: string | undefined): string => {
  const port = host?.split(':')[1];

  return port ? `plitzi_${String(webId)}_consent_${port}` : `plitzi_${String(webId)}_consent`;
};

/** A decision as the cookie holds it: `1.c.1795999587.sm` — the format, the choice, when, and what was granted. */
export const encodeConsent = (decision: ConsentDecision): string => {
  const granted = OPTIONAL_CONSENT_CATEGORIES.filter(category => decision.granted.includes(category))
    .map(category => CATEGORY_CODES[category])
    .join('');

  return [FORMAT, CHOICE_CODES[decision.choice], String(Math.floor(decision.at)), granted].join('.');
};

/** The choices, as the cookie may name them. */
const CHOICES: readonly ConsentChoice[] = ['all', 'necessary', 'custom'];

/** What the granted part of the cookie may hold: the categories' codes, each once at most. */
const GRANTED = new RegExp(`^[${Object.values(CATEGORY_CODES).join('')}]*$`);

/** The decision in a cookie's value — or none where it is not one: a cookie is the visitor's to edit. */
export const decodeConsent = (value: string | undefined): ConsentDecision | undefined => {
  const parts = (value ?? '').split('.');
  if (parts.length !== 4) {
    return undefined;
  }

  const [format, choiceCode, at, granted] = parts;
  const choice = CHOICES.find(each => CHOICE_CODES[each] === choiceCode);
  const seconds = Number(at);
  if (format !== FORMAT || !choice || !/^\d+$/.test(at) || !Number.isSafeInteger(seconds) || !GRANTED.test(granted)) {
    return undefined;
  }

  return {
    choice,
    granted: OPTIONAL_CONSENT_CATEGORIES.filter(category => granted.includes(CATEGORY_CODES[category])),
    at: seconds
  };
};

/** The decision a `Cookie` header holds under `name`. */
export const consentFromCookies = (cookies: string | undefined, name: string): ConsentDecision | undefined =>
  decodeConsent(cookieFromHeader(cookies, name));

/** The decision this document's cookies hold. */
export const readConsent = (name: string): ConsentDecision | undefined => consentFromCookies(documentCookies(), name);

/** Keeps the decision, or says it could not: where cookies may not be written at all (a sandboxed frame). */
export const writeConsent = (name: string, decision: ConsentDecision): 'written' | 'unavailable' => {
  try {
    // `SameSite=Lax`, as the theme's: the answer has to be there when a visitor arrives from a link. `Secure` on HTTPS
    // alone, because local development is served over plain HTTP.
    const secure = typeof location !== 'undefined' && location.protocol === 'https:' ? ';Secure' : '';
    document.cookie = `${name}=${encodeURIComponent(encodeConsent(decision))};path=/;max-age=${String(CONSENT_MAX_AGE_SECONDS)};SameSite=Lax${secure}`;

    return 'written';
  } catch {
    return 'unavailable';
  }
};

/**
 * What the visitor decides with a choice, of the categories a site offers: `all` grants each of them, `necessary` none,
 * `custom` the ones picked among them.
 */
export const decideConsent = (
  choice: ConsentChoice,
  offered: readonly OptionalConsentCategory[],
  picked: Iterable<OptionalConsentCategory> = [],
  now: number = Date.now()
): ConsentDecision => {
  const chosen = new Set(picked);
  const granted =
    choice === 'all' ? [...offered] : choice === 'necessary' ? [] : offered.filter(category => chosen.has(category));

  return {
    choice,
    granted: OPTIONAL_CONSENT_CATEGORIES.filter(category => granted.includes(category)),
    at: Math.floor(now / 1000)
  };
};

/**
 * The decision with one more category granted — what pressing "Accept and load" on a video's placeholder says — and
 * nothing else changed. Of a visitor who decided nothing yet, that is their decision: that category and no other, which
 * the site's cookie settings change like any other.
 */
export const grantConsent = (
  decision: ConsentDecision | undefined,
  category: OptionalConsentCategory,
  now: number = Date.now()
): ConsentDecision => {
  const granted = new Set([...(decision?.granted ?? []), category]);

  return {
    choice: 'custom',
    granted: OPTIONAL_CONSENT_CATEGORIES.filter(each => granted.has(each)),
    at: Math.floor(now / 1000)
  };
};

/** Whether a decision lets a site set a category's cookies: `necessary` always, the rest once granted. */
export const consentGranted = (decision: ConsentDecision | undefined, category: ConsentCategory): boolean =>
  category === 'necessary' || (decision?.granted.includes(category) ?? false);

/** What `consent` publishes for a decision, or for none: nothing granted but what is necessary. */
export const consentSource = (decision: ConsentDecision | undefined): ConsentSource => ({
  decided: decision !== undefined,
  choice: decision?.choice ?? '',
  necessary: true,
  preferences: consentGranted(decision, 'preferences'),
  analytics: consentGranted(decision, 'analytics'),
  marketing: consentGranted(decision, 'marketing')
});

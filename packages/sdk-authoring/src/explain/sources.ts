import { GLOBAL_SOURCE_FIELDS } from '@plitzi/sdk-shared/dataSource';

import type { GlobalSource } from '@plitzi/sdk-shared/dataSource';

/**
 * What each global source a template reads is — `navigation`, `host`, `theme`… — for `plitzi explain` and `--list
 * sources`: one entry for every global there is, the type holding the two together, so a new global is explained the day
 * it is added. A run's developer asked `explain host` and `explain theme` and was told they were nothing.
 */
export interface SourceDoc {
  summary: string;
  example: string;
}

export const SOURCE_DOCS: Record<GlobalSource, SourceDoc> = {
  variables: {
    summary: "The space's variables: its colours, sizes and words, as the space declares them",
    example: '{{ variables.color.primary }}'
  },
  navigation: {
    summary: 'Where the visitor is: the route and query params, the page, its address, a move under way',
    example: '{{ navigation.routeParams.slug }}'
  },
  auth: {
    summary: 'Who is signed in: whether anyone is, the session state, the account’s details',
    example: "{{ auth.isAuthenticated ? 'Hola, ' ~ auth.details.name : 'Entrar' }}"
  },
  state: {
    summary: 'What the page keeps as the visitor uses it — written by flows (setState), read by anything',
    example: '{{ state.filtersOpen }}'
  },
  host: {
    summary: 'What an application embedding the space hands it (its hostData): anything it chooses',
    example: '{{ host.user.locale }}'
  },
  theme: {
    summary: 'The colour scheme: the one chosen (light, dark or the system’s) and the one painted',
    example: "{{ theme.resolved == 'dark' }}"
  },
  time: {
    summary:
      'The page’s clock, minute by minute: the start of the minute it is (now, ms) and the day (today, YYYY-MM-DD in UTC) — what moves a page on while it is open',
    example: "{{ time.now|date('H:i') }} · {{ event.day == time.today ? 'Today' : event.day }}"
  },
  flags: {
    summary: "The space's feature flags, on or off for this visitor",
    example: '{{ flags.newCheckout }}'
  },
  experiments: {
    summary:
      "The variant (`a`, `b`…) each of the space's Variants elements chosen by chance show this visitor, by the experiment's name",
    example: "{{ experiments.heroTest == 'b' }}"
  },
  tenant: {
    summary:
      'In a space that serves many tenants, the one this page was asked for: its id, its slug, its name, its brand (`settings.tenants.brand`), its plan and the features that plan includes (`settings.tenants.plans`)',
    example: '{{ tenant.brand.logo }} · {{ tenant.name }}'
  },
  consent: {
    summary:
      'What the visitor allowed of the site’s cookies, as its `cookieConsent` banner asked: whether they decided (decided), how (choice: all, necessary or custom), and each category — necessary (always), preferences, analytics, marketing',
    example: "{{ consent.analytics }} · {{ consent.decided ? '' : 'Choose your cookies' }}"
  },
  maintenance: {
    summary:
      'The space’s maintenance while it lasts — what its maintenance page (a page of type maintenance) says: on, since, until (ISO), and the message its owner told visitors, each empty when not said; on is false while it is open',
    example: "{{ maintenance.message|default('Back in a few minutes.') }}"
  },
  unavailable: {
    summary:
      'Why the space’s unavailable page (a page of type unavailable) is drawn in the place of the page asked: on, reason — down (its server cannot be reached, or cannot read the space), providerFailed or providerSlow (a provider marked essential) — and providers, the ids of those that failed; on is false while the space is served',
    example: "{{ unavailable.reason == 'down' ? 'We are down for a moment' : 'Payments are not answering' }}"
  },
  computed: {
    summary: 'Values the space computes once over the others and every binding reads by name',
    example: '{{ computed.cartTotal }}'
  }
};

/** The fields the platform decides of a global, when it decides them: what a read of another name finds nothing in. */
export const sourceFields = (name: GlobalSource): string[] =>
  Object.hasOwn(GLOBAL_SOURCE_FIELDS, name)
    ? Object.keys(GLOBAL_SOURCE_FIELDS[name as keyof typeof GLOBAL_SOURCE_FIELDS])
    : [];

import { maintenancePageOf, unavailablePageOf } from '@plitzi/sdk-shared/navigation';

import type { Element } from '@plitzi/sdk-shared';

/** A page a space has one of at most, made from the Pages panel: the maintenance page and the unavailable page. */
export type SolePageType = 'maintenance' | 'unavailable';

type SolePage = {
  /** What it is called: "Use as maintenance page", "is the maintenance page". */
  name: string;
  icon: string;
  /** What it does, said in the dialog before it is made, page by page; `{name}` is the page's. */
  says: readonly string[];
  /** The page of the space that is it now, but the one given. */
  current: (
    schema: { flat: Record<string, Element | undefined>; pages: readonly string[] },
    except: string
  ) => string | undefined;
};

export const SOLE_PAGES: Readonly<Record<SolePageType, SolePage>> = {
  maintenance: {
    name: 'maintenance page',
    icon: 'fa-solid fa-screwdriver-wrench',
    says: [
      'While the space is under maintenance, its visitors see “{name}” at every address, sent with status 503. ' +
        'Nothing of the space runs meanwhile, so it stands alone: no layout, form or action — text, pictures and ' +
        'links to other sites.',
      'It has no address of its own, and is never indexed. To go under maintenance, publish it there.'
    ],
    current: maintenancePageOf
  },
  unavailable: {
    name: 'unavailable page',
    icon: 'fa-solid fa-plug-circle-exclamation',
    says: [
      'When the space cannot be served — its server unreachable, its data out of reach, or a provider the page ' +
        'cannot go without failing — its visitors see “{name}” in the page’s place, at its address, sent with ' +
        'status 503. Its settings choose which of those it is drawn for.',
      'It has no data then: no provider of the server on it. It has no address of its own, and is never indexed.'
    ],
    current: unavailablePageOf
  }
};

/** A page's name as the tree shows it, or its id when it has none. */
export const nameOf = (page: Element, fallback: string): string =>
  typeof page.attributes.name === 'string' && page.attributes.name !== '' ? page.attributes.name : fallback;

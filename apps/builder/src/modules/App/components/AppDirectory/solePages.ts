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
      'While the space is under maintenance, visitors see “{name}” at every address, with status 503. ' +
        'Nothing else in the space runs in the meantime, so the page cannot use a layout, a form or an action: only text, pictures and ' +
        'links to other sites.',
      'It has no address of its own and search engines never index it. Publish it to the environment you want to put under maintenance.'
    ],
    current: maintenancePageOf
  },
  unavailable: {
    name: 'unavailable page',
    icon: 'fa-solid fa-plug-circle-exclamation',
    says: [
      'When the space cannot be served because its server or data cannot be reached, or because a provider the page ' +
        'needs has failed, visitors see “{name}” in place of the page, at the same address, with ' +
        'status 503. Its settings say which of these cases it covers.',
      'It has no data at that moment, so it cannot use a server provider. It has no address of its own and search engines never index it.'
    ],
    current: unavailablePageOf
  }
};

/** A page's name as the tree shows it, or its id when it has none. */
export const nameOf = (page: Element, fallback: string): string =>
  typeof page.attributes.name === 'string' && page.attributes.name !== '' ? page.attributes.name : fallback;

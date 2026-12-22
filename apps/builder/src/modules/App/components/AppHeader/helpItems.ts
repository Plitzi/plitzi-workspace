import type { HeaderMenuItem } from './HeaderMenu';

/** The Academy's page in the docs. */
const ACADEMY_PATH = '/academy';

const openTab = (url: string) => (): void => {
  window.open(url, '_blank', 'noopener,noreferrer');
};

/** The help of the Plitzi menu: this deployment's docs, when it says where they are, and the shortcuts. */
export const helpItemsOf = (docsUrl: string, openShortcuts: () => void): HeaderMenuItem[] => [
  ...(docsUrl
    ? [
        {
          id: 'header-help-docs',
          label: 'Documentation',
          detail: 'Opens in a new tab',
          icon: 'fa-solid fa-book',
          onSelect: openTab(docsUrl)
        },
        {
          id: 'header-help-academy',
          label: 'Academy',
          detail: 'Learn step by step, in a new tab',
          icon: 'fa-solid fa-graduation-cap',
          onSelect: openTab(new URL(ACADEMY_PATH, docsUrl).href)
        }
      ]
    : []),
  { id: 'header-help-shortcuts', label: 'Keyboard shortcuts', icon: 'fa-solid fa-keyboard', onSelect: openShortcuts }
];

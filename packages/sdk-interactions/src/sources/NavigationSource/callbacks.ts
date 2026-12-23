import type { BuiltinGlobalCallback } from '@plitzi/sdk-shared/authoring';

/**
 * Navigation's one action.
 *
 * `url` is the param whose control depends on the one above it: a page is picked from the space's own pages, and
 * anything else is typed. The list of pages is the editor's to supply — it is a fact about the space being edited,
 * not about the action — so the source adds it to what is declared here.
 */
export const navigationCallbacks: Record<string, BuiltinGlobalCallback> = {
  navigate: {
    source: 'navigation',
    title: 'Navigate',
    strictParams: true,
    params: {
      urlType: {
        type: 'select',
        description: 'Target kind: a space page, an internal space path, or an external URL.',
        options: ['page', 'internal', 'external'],
        optionLabels: {
          page: 'A page of this space',
          internal: 'An address of this space',
          external: 'Another site'
        },
        label: 'Goes to'
      },
      url: {
        type: 'text',
        description: 'Destination — a page id when urlType is "page", otherwise a URL/path.',
        when: params => Boolean(params.urlType),
        label: 'Page or address',
        builderType: params => (params.urlType === 'page' ? 'select' : 'text')
      },
      replace: {
        type: 'boolean',
        description:
          'Take the place of the address the visitor is on, so Back skips it — closing a sheet a query opened (`?stats=1`), a filter cleared.',
        default: false,
        label: 'Replace the address'
      }
    }
  }
};

// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useBuilderStore } from '@plitzi/sdk-shared/store';

import AppDirectory from './AppDirectory';

import type { DirectoryProps } from './Directory';
import type { DirectoryHeaderProps } from './DirectoryHeader';
import type { Element } from '@plitzi/sdk-shared';

vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStore: vi.fn() }));
vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: () => ({ webId: 7 }) }));
vi.mock('./DirectoryHeader', () => ({ default: ({ children }: DirectoryHeaderProps) => children }));
vi.mock('@pmodules/App/components/AppHeader/HeaderMenu', () => ({ default: () => null }));
vi.mock('../../hooks/useCreatePages', () => ({
  default: () => ({ addPage: vi.fn(), addFolder: vi.fn(), addLayout: vi.fn() })
}));
vi.mock('@pmodules/Tenants/components/TenantPicker', () => ({ default: () => <p>drawn as a tenant</p> }));
// The tree as the panel asks it: whether its root and a folder of it are shown open, and what it lists.
vi.mock('./Directory', () => ({
  default: ({ name, isCollapsed, collapseId = '', elements, pageFolders, prepend }: DirectoryProps) => (
    <section aria-label={name}>
      <p>root {isCollapsed?.(collapseId) ? 'closed' : 'open'}</p>
      <p>folder {isCollapsed?.('blog') ? 'closed' : 'open'}</p>
      <p>pages {(elements ?? []).map(each => each.id).join(' ')}</p>
      <p>folders {(pageFolders ?? []).map(each => each.id).join(' ')}</p>
      {prepend}
    </section>
  )
}));

const page = (id: string, attributes: Record<string, unknown>, type = 'page'): Element => ({
  id,
  attributes: { name: id, slug: '', ...attributes },
  definition: { type, label: id, rootId: id, items: [], styleSelectors: { base: '' } }
});

/** The builder's store as the panel reads it: each path asked for, its value. */
const storeWith = (values: Record<string, unknown>) =>
  vi
    .mocked(useBuilderStore)
    .mockImplementation(((paths: unknown) => [
      (paths as string[]).map(path => values[path])
    ]) as unknown as typeof useBuilderStore);

describe('AppDirectory', () => {
  beforeEach(() => {
    localStorage.clear();
    storeWith({ 'schema.flat': {}, 'schema.pageFolders': [], 'navigation.currentPageId': '' });
  });

  it('opens on the root, which holds every page, and keeps every other folder closed', async () => {
    render(<AppDirectory />);

    expect(await screen.findByText('root open')).toBeTruthy();
    expect(await screen.findByText('folder closed')).toBeTruthy();
  });

  it('keeps the root closed once it was closed', async () => {
    localStorage.setItem('builder-state', JSON.stringify({ pageFolders: { collapsedCache: { '7:root': true } } }));
    render(<AppDirectory />);

    expect(await screen.findByText('root closed')).toBeTruthy();
  });

  it('lists a space that serves tenants as its own pages, then a tenant’s, then what both share', () => {
    storeWith({
      'schema.flat': {
        product: page('product', { tenant: 'none' }),
        salon: page('salon', { tenant: 'required' }),
        today: page('today', { folder: 'dashboard' }),
        signIn: page('signIn', { slug: 'sign-in' }),
        frame: page('frame', { tenant: 'required' }, 'layoutContainer')
      },
      'schema.pageFolders': [{ id: 'dashboard', name: 'Dashboard', slug: 'manage', tenant: 'required' }],
      'navigation.currentPageId': 'product',
      'schema.settings.tenants': { brand: {} }
    });
    render(<AppDirectory />);

    const sections = screen.getAllByRole('region').map(section => section.getAttribute('aria-label'));
    expect(sections).toEqual(['Your space', 'Tenants', 'Shared by both']);
    const [space, tenants, shared] = screen.getAllByRole('region');
    expect(space.textContent).toContain('pages product');
    expect(tenants.textContent).toContain('pages salon today frame');
    expect(tenants.textContent).toContain('folders dashboard');
    expect(tenants.textContent).toContain('drawn as a tenant');
    expect(shared.textContent).toContain('pages signIn');
    expect(space.textContent).toContain('root open');
  });

  it('narrows every section to what a query finds, opened, and says when nothing is found', () => {
    storeWith({
      'schema.flat': {
        product: page('product', { name: 'Landing', tenant: 'none' }),
        salon: page('salon', { name: 'Salon home', tenant: 'required' }),
        book: page('book', { name: 'Book', slug: 'book', tenant: 'required' })
      },
      'schema.pageFolders': [],
      'navigation.currentPageId': 'product',
      'schema.settings.tenants': { brand: {} }
    });
    render(<AppDirectory />);

    fireEvent.change(screen.getByLabelText('Find a page'), { target: { value: 'book' } });
    const regions = screen.getAllByRole('region');
    expect(regions.map(region => region.getAttribute('aria-label'))).toEqual(['Tenants']);
    expect(regions[0].textContent).toContain('pages book');
    expect(regions[0].textContent).toContain('root open');

    fireEvent.change(screen.getByLabelText('Find a page'), { target: { value: 'nowhere' } });
    expect(screen.getByText(/Nothing is called, or answers at/)).toBeTruthy();

    // Escape lets go of the query: every section is back.
    fireEvent.keyDown(screen.getByLabelText('Find a page'), { key: 'Escape' });
    expect(screen.getAllByRole('region')).toHaveLength(2);
  });
});

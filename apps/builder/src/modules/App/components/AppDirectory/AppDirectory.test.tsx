// @vitest-environment jsdom
import { fireEvent, render as draw, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useBuilderStore } from '@plitzi/sdk-shared/store';

import AppDirectory from './AppDirectory';

import type { DirectoryProps } from './Directory';
import type { Element } from '@plitzi/sdk-shared';

vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStore: vi.fn() }));
vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: () => ({ webId: 7 }) }));
vi.mock('./DirectoryHeader', () => ({ default: () => null }));
vi.mock('@pmodules/Tenants/components/TenantPicker', () => ({ default: () => <p>tried as a business</p> }));
// The tree as the panel asks it: whether the root and a folder of it are shown open, and what it lists.
vi.mock('./Directory', () => ({
  default: ({ isCollapsed, elements, pageFolders }: DirectoryProps) => (
    <>
      <p>root {isCollapsed?.('') ? 'closed' : 'open'}</p>
      <p>folder {isCollapsed?.('blog') ? 'closed' : 'open'}</p>
      <p>pages {(elements ?? []).map(each => each.id).join(' ')}</p>
      <p>folders {(pageFolders ?? []).map(each => each.id).join(' ')}</p>
    </>
  )
}));

const page = (id: string, attributes: Record<string, unknown>): Element => ({
  id,
  attributes: { name: id, slug: '', ...attributes },
  definition: { type: 'page', label: id, rootId: id, items: [], styleSelectors: { base: '' } }
});

// The panel opens a site's home as it is chosen: it lives in the editor's router.
const render = (ui: React.ReactElement) => draw(<MemoryRouter>{ui}</MemoryRouter>);

/** The builder's store as the panel reads it: each path asked for, its value; `urlTest` with its setter. */
const storeWith = (values: Record<string, unknown>, setUrlTest = vi.fn()) =>
  vi
    .mocked(useBuilderStore)
    .mockImplementation(((paths: unknown) =>
      paths === 'urlTest'
        ? [undefined, setUrlTest]
        : [(paths as string[]).map(path => values[path])]) as unknown as typeof useBuilderStore);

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

  it('shows a space that serves businesses as two sites, each with its own pages and folders, a shared page in both', async () => {
    const flat = {
      product: page('product', { tenant: 'none' }),
      salon: page('salon', { tenant: 'required' }),
      today: page('today', { folder: 'dashboard' }),
      signIn: page('signIn', { slug: 'sign-in' })
    };
    const folders = [{ id: 'dashboard', name: 'Dashboard', slug: 'manage', tenant: 'required' }];
    const setUrlTest = vi.fn();
    storeWith(
      {
        'schema.flat': flat,
        'schema.pageFolders': folders,
        'navigation.currentPageId': 'product',
        'schema.settings.tenants': { brand: {} }
      },
      setUrlTest
    );
    render(<AppDirectory />);

    expect(await screen.findByText('pages product signIn')).toBeTruthy();
    expect(screen.getByText('folders')).toBeTruthy();
    expect(screen.queryByText('tried as a business')).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Businesses' }));
    expect(await screen.findByText('pages salon signIn today')).toBeTruthy();
    expect(screen.getByText('folders dashboard')).toBeTruthy();
    expect(screen.getByText('tried as a business')).toBeTruthy();

    // Back to the space's own site, the canvas is tried at its own address: no business.
    fireEvent.click(screen.getByRole('tab', { name: 'Your space' }));
    expect(setUrlTest).toHaveBeenCalled();
  });
});

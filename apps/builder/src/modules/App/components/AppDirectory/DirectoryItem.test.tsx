// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';

import DirectoryItem from './DirectoryItem';
import { PageRedirectsContext, removalWords } from './pageRedirects';

import type { Element } from '@plitzi/sdk-shared';

vi.mock('./ItemActions', () => ({ default: () => null }));
vi.mock('@pmodules/Builder/components/BuilderAreaPreview/BuilderAreaPreview', () => ({ default: () => null }));

const page = (attributes: Record<string, unknown>): Element => ({
  id: 'manage',
  attributes: { name: 'Manage', slug: 'manage', ...attributes },
  definition: { type: 'page', label: 'Page', rootId: 'manage', items: [], styleSelectors: { base: '' } }
});

const drawn = (element: Element, siteMark?: 'space' | 'tenants' | 'shared', path?: string) =>
  render(
    <MemoryRouter>
      <DirectoryItem element={element} siteMark={siteMark} {...(path ? { path } : {})} />
    </MemoryRouter>
  );

describe('a page in the Pages panel of a space that serves tenants', () => {
  it('says its site where it is listed apart from it', () => {
    drawn(page({ tenant: 'required' }), 'tenants');
    expect(screen.getByRole('img', { name: /The tenants' site: served only at a tenant's address/ })).toBeTruthy();
  });

  it('says nothing more where its section already says its site', () => {
    drawn(page({ tenant: 'required' }));
    expect(screen.queryByRole('img', { name: /served only|Shared/ })).toBeNull();
  });
});

describe('a page of its own kind in the Pages panel', () => {
  it('says the 404 page, and the maintenance page, apart from any other', () => {
    drawn(page({ pageType: 'notFound' }));
    expect(screen.getByRole('img', { name: /^The 404 page: shown, with status 404/ })).toBeTruthy();
    expect(screen.queryByRole('img', { name: /maintenance page/ })).toBeNull();
  });

  it('says the maintenance page in its own icon and words', () => {
    const { container } = drawn(page({ pageType: 'maintenance' }));
    const icon = screen.getByRole('img', { name: /^The maintenance page: shown, with status 503/ });

    expect(icon).toBeTruthy();
    expect(container.querySelector('.fa-screwdriver-wrench')).toBeTruthy();
  });

  it('says nothing more of a page that is neither', () => {
    drawn(page({}));
    expect(screen.queryByRole('img', { name: /404 page|maintenance page/ })).toBeNull();
  });
});

describe('a page that answers many addresses', () => {
  it('says so in its icon, with what its address takes, its folders’ too', () => {
    const { container } = drawn(page({ slug: ':slug' }), undefined, '/teams/:team/:slug');

    expect(
      screen.getByRole('img', { name: /^A template: one page for every address like .*\{\{team\}\}, \{\{slug\}\}/ })
    ).toBeTruthy();
    expect(container.querySelector('.fa-copy')).toBeTruthy();
    expect(container.querySelector('.fa-file')).toBeNull();
  });

  it('is said of no other page', () => {
    drawn(page({}), undefined, '/manage');
    expect(screen.queryByRole('img', { name: /A template/ })).toBeNull();
  });
});

describe('a page old addresses lead to', () => {
  const leading = (count: number) =>
    Array.from({ length: count }, (_each, index) => ({ from: `/old-${String(index + 1)}`, to: 'manage' }));

  it('says which on its row, and opens them', () => {
    const openPanel = vi.fn();
    render(
      <MemoryRouter>
        <SidebarPanelContext value={{ openPanel }}>
          <PageRedirectsContext value={new Map([['manage', leading(5)]])}>
            <DirectoryItem element={page({})} />
          </PageRedirectsContext>
        </SidebarPanelContext>
      </MemoryRouter>
    );

    fireEvent.click(
      screen.getByRole('button', { name: /^Receives redirects from \/old-1, \/old-2, \/old-3 and 2 more/ })
    );
    expect(openPanel).toHaveBeenCalledWith('settings', { section: 'redirects' });
  });

  it('is said of no other page', () => {
    drawn(page({}));
    expect(screen.queryByRole('button', { name: /Receives redirects/ })).toBeNull();
  });

  it('is said before the page is deleted', () => {
    expect(removalWords(leading(1))).toMatch(/So will the redirect from \/old-1, until you send it to another page/);
    expect(removalWords()).toBe('Its content goes with it, and links to it will stop working.');
  });
});

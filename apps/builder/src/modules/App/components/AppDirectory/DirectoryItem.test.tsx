// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import DirectoryItem from './DirectoryItem';

import type { Element } from '@plitzi/sdk-shared';

vi.mock('./ItemActions', () => ({ default: () => null }));
vi.mock('@pmodules/Builder/components/BuilderAreaPreview/BuilderAreaPreview', () => ({ default: () => null }));

const page = (attributes: Record<string, unknown>): Element => ({
  id: 'manage',
  attributes: { name: 'Manage', slug: 'manage', ...attributes },
  definition: { type: 'page', label: 'Page', rootId: 'manage', items: [], styleSelectors: { base: '' } }
});

const drawn = (element: Element, shared = false) =>
  render(
    <MemoryRouter>
      <DirectoryItem element={element} shared={shared} />
    </MemoryRouter>
  );

describe('a page in the Pages panel of a space that serves businesses', () => {
  it('says it is shared by both sites when it is', () => {
    drawn(page({}), true);
    expect(
      screen.getByRole('img', { name: /Shared: served at the space's own address and under every business/ })
    ).toBeTruthy();
  });

  it("says nothing more of a page of one site, which is in that site's list alone", () => {
    drawn(page({ tenant: 'required' }));
    expect(screen.queryByRole('img', { name: /Shared/ })).toBeNull();
  });
});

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

const drawn = (element: Element) =>
  render(
    <MemoryRouter>
      <DirectoryItem element={element} />
    </MemoryRouter>
  );

describe('a page in the Pages panel of a space that serves businesses', () => {
  it("says it is a business's page", () => {
    drawn(page({ tenant: 'required' }));
    expect(screen.getByRole('img', { name: /A business's page/ })).toBeTruthy();
  });

  it("says it is the product's own page", () => {
    drawn(page({ tenant: 'none' }));
    expect(screen.getByRole('img', { name: /The product's page/ })).toBeTruthy();
  });

  it('says nothing of a page served at both', () => {
    drawn(page({}));
    expect(screen.queryByRole('img', { name: /business's page|product's page/ })).toBeNull();
  });
});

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

const drawn = (element: Element, siteMark?: 'space' | 'businesses' | 'shared') =>
  render(
    <MemoryRouter>
      <DirectoryItem element={element} siteMark={siteMark} />
    </MemoryRouter>
  );

describe('a page in the Pages panel of a space that serves businesses', () => {
  it('says its site where it is listed apart from it', () => {
    drawn(page({ tenant: 'required' }), 'businesses');
    expect(screen.getByRole('img', { name: /A business's: served only under a business's address/ })).toBeTruthy();
  });

  it('says nothing more where its section already says its site', () => {
    drawn(page({ tenant: 'required' }));
    expect(screen.queryByRole('img', { name: /served only|Shared/ })).toBeNull();
  });
});

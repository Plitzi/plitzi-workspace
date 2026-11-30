import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

import { createStore } from '@plitzi/nexus';
import { StoreProvider } from '@plitzi/nexus/react';

import { Video } from './Video';
import ElementContext from '../../../Element/ElementContext';
import { skipHocEntry } from '../../../tests/elementTestUtils';

import type { CommonState } from '@plitzi/sdk-shared';
import type { ReactNode } from 'react';

vi.mock('../../../Element/hocs/withElement', () => ({
  default: (element: unknown) => element
}));

vi.mock('@plitzi/sdk-shared/hooks', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/sdk-shared/hooks')>()),
  usePlitzi: () => ({
    settings: { previewMode: true }
  })
}));

const onPage = (children: ReactNode) => (
  <StoreProvider store={createStore<CommonState>({ runtime: { sources: {} } })}>
    <ElementContext value={skipHocEntry()}>{children}</ElementContext>
  </StoreProvider>
);

describe('Video', () => {
  it('is a video of its address', () => {
    const { container } = render(onPage(<Video src="https://cdn.test/intro.mp4" />));

    expect(container.querySelector('video')?.getAttribute('src')).toBe('https://cdn.test/intro.mp4');
  });

  it('waits for the cookies its site sets to be allowed', () => {
    const { container } = render(onPage(<Video src="https://tracker.test/intro.mp4" consent="analytics" />));

    expect(container.querySelector('video')).toBeNull();
    expect(screen.getByText(/sets analytics cookies/)).toBeTruthy();
  });
});

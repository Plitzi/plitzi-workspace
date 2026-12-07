import { fireEvent, render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

import { createStore } from '@plitzi/nexus';
import { StoreProvider } from '@plitzi/nexus/react';
import { InteractionsContext } from '@plitzi/sdk-interactions';

import { Video } from './Video';
import ElementContext from '../../../Element/ElementContext';
import { skipHocEntry } from '../../../tests/elementTestUtils';

import type { InteractionsContextValue } from '@plitzi/sdk-interactions';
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

const interactionTrigger = vi.fn(() => Promise.resolve());
const interactions = { interactionsManager: { interactionTrigger } } as unknown as InteractionsContextValue;

const onPage = (children: ReactNode) => (
  <StoreProvider store={createStore<CommonState>({ runtime: { sources: {} } })}>
    <InteractionsContext value={interactions}>
      <ElementContext value={skipHocEntry()}>{children}</ElementContext>
    </InteractionsContext>
  </StoreProvider>
);

describe('Video', () => {
  it('is a video of its address', () => {
    const { container } = render(onPage(<Video src="https://cdn.test/intro.mp4" />));

    expect(container.querySelector('video')?.getAttribute('src')).toBe('https://cdn.test/intro.mp4');
  });

  // An intro that gives way to a picture was timed by delays set to the clip's length, and broke when the clip changed.
  it('shows its poster until its first frame, and runs onVideoEnd when it ends', () => {
    const { container } = render(
      onPage(<Video src="https://cdn.test/intro.mp4" poster="https://cdn.test/still.jpg" />)
    );
    const video = container.querySelector('video');

    expect(video?.getAttribute('poster')).toBe('https://cdn.test/still.jpg');

    fireEvent.ended(video as HTMLVideoElement);

    expect(interactionTrigger).toHaveBeenCalledWith(expect.any(String), 'onVideoEnd', {});
  });

  it('waits for the cookies its site sets to be allowed', () => {
    const { container } = render(onPage(<Video src="https://tracker.test/intro.mp4" consent="analytics" />));

    expect(container.querySelector('video')).toBeNull();
    expect(screen.getByText(/sets analytics cookies/)).toBeTruthy();
  });
});

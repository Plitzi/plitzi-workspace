import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, it, expect, vi } from 'vitest';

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

/** The visitor's motion setting, as the browser answers `prefers-reduced-motion`. */
const prefersReducedMotion = (reduce: boolean) =>
  vi.spyOn(window, 'matchMedia').mockImplementation(
    query =>
      ({
        matches: reduce && query.includes('reduce'),
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined
      }) as unknown as MediaQueryList
  );

afterEach(() => {
  vi.restoreAllMocks();
  interactionTrigger.mockClear();
});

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

  // A run's intro chained to onVideoEnd kept a visitor who asked for less motion watching the whole clip.
  it('starts itself once in the browser, and never for a visitor who asked for less motion', async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
    prefersReducedMotion(false);
    const moving = render(onPage(<Video src="https://cdn.test/intro.mp4" autoPlay />));

    expect(moving.container.querySelector('video')?.hasAttribute('autoplay')).toBe(false);
    await waitFor(() => expect(play).toHaveBeenCalledTimes(1));
    expect(interactionTrigger).not.toHaveBeenCalled();
    moving.unmount();

    play.mockClear();
    prefersReducedMotion(true);
    const still = render(onPage(<Video src="https://cdn.test/intro.mp4" autoPlay />));

    await waitFor(() => expect(interactionTrigger).toHaveBeenCalledWith(expect.any(String), 'onVideoEnd', {}));
    expect(play).not.toHaveBeenCalled();
    expect(pause).toHaveBeenCalled();
    expect(still.container.querySelector('video')?.hasAttribute('controls')).toBe(true);
    still.unmount();

    // The video that is the content itself, chosen by its author: it plays for them too.
    interactionTrigger.mockClear();
    render(onPage(<Video src="https://cdn.test/demo.mp4" autoPlay reducedMotion="play" />));

    await waitFor(() => expect(play).toHaveBeenCalledTimes(1));
    expect(interactionTrigger).not.toHaveBeenCalled();
  });

  it('waits for the cookies its site sets to be allowed', () => {
    const { container } = render(onPage(<Video src="https://tracker.test/intro.mp4" consent="analytics" />));

    expect(container.querySelector('video')).toBeNull();
    expect(screen.getByText(/sets analytics cookies/)).toBeTruthy();
  });
});

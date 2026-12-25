import { act, render } from '@testing-library/react';
import { createRef } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RTEvent } from '@plitzi/sdk-shared/websockets';
import CollaboratorPlacesContext from '@pmodules/Collaboration/contexts/CollaboratorPlacesContext';
import BuilderSubscriptionsContext from '@pmodules/Network/contexts/BuilderSubscriptionsContext';

import CollaboratorArea from './CollaboratorArea';

import type { CollaboratorPlacesContextValue } from '@pmodules/Collaboration/contexts/CollaboratorPlacesContext';
import type { BuilderSubscriptionsContextValue } from '@pmodules/Network/contexts/BuilderSubscriptionsContext';
import type { ReactNode } from 'react';

const reveal = vi.hoisted(() => vi.fn());
vi.mock('@plitzi/sdk-authoring', async original => ({
  ...(await original<typeof import('@plitzi/sdk-authoring')>()),
  reveal
}));
vi.mock('@pmodules/Builder/components/BuilderOverlay', () => ({ default: () => null }));
vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStoreSetter: () => vi.fn() }));

type Listener = (payload: unknown) => void;
const listeners = new Map<RTEvent, Listener>();

const subscriptions = {
  supportRealTime: true,
  subscriptionsRegisterCallback: (type: RTEvent, callback: Listener) => listeners.set(type, callback),
  subscriptionsUnregisterCallback: (type: RTEvent) => listeners.delete(type)
} as unknown as BuilderSubscriptionsContextValue;

const wrapper = ({ children }: { children: ReactNode }) => (
  <BuilderSubscriptionsContext value={subscriptions}>{children}</BuilderSubscriptionsContext>
);

/** The canvas: the card the agent's change arrives at, on the page open. */
const canvas = () => {
  const container = document.createElement('div');
  const card = document.createElement('div');
  card.dataset.id = 'card';
  card.dataset.rootId = 'home';
  container.append(card);
  document.body.append(container);
  const trackingContainerRef = createRef<HTMLDivElement>();
  Object.assign(trackingContainerRef, { current: container });

  return { card, trackingContainerRef };
};

const moveTo = (anchorId: string) =>
  act(() =>
    listeners.get(RTEvent.MOUSE)?.({
      action: 'mouseMove',
      rootId: 'home',
      instanceId: 'agent-4-claude',
      anchorId,
      x: 0.5,
      y: 0.5,
      dx: 0,
      dy: 0,
      zoom: 1
    })
  );

let resized: () => void = () => undefined;

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resized = callback;
      }

      observe() {}
      disconnect() {}
    }
  );
  reveal.mockClear();
  listeners.clear();
  document.body.innerHTML = '';
});

describe('CollaboratorArea', () => {
  // The followed collaborator's change went below the fold: the canvas goes there with its cursor.
  it('brings what a followed collaborator’s cursor goes to into view', () => {
    const { card, trackingContainerRef } = canvas();
    render(
      <CollaboratorArea
        instanceId="agent-4-claude"
        baseElementId="home"
        follows
        refIframe={createRef()}
        trackingContainerRef={trackingContainerRef}
      />,
      { wrapper }
    );

    moveTo('card');

    expect(reveal).toHaveBeenCalledWith(card);
  });

  it('never moves the canvas after the cursor of someone not followed', () => {
    const { trackingContainerRef } = canvas();
    render(
      <CollaboratorArea
        instanceId="agent-4-claude"
        baseElementId="home"
        refIframe={createRef()}
        trackingContainerRef={trackingContainerRef}
      />,
      { wrapper }
    );

    moveTo('card');

    expect(reveal).not.toHaveBeenCalled();
  });

  // A panel opened beside the canvas moves what is on it, and a pointer at rest sends nothing more.
  it('keeps a cursor at rest on its element when the canvas is resized', () => {
    const { card, trackingContainerRef } = canvas();
    const box = (left: number) => () => new DOMRect(left, 0, 100, 40);
    card.getBoundingClientRect = box(0);
    const { container } = render(
      <CollaboratorArea
        instanceId="agent-4-claude"
        baseElementId="home"
        refIframe={createRef()}
        trackingContainerRef={trackingContainerRef}
      />,
      { wrapper }
    );
    const cursor = container.querySelector<HTMLElement>('.builder-collaborator-cursor');
    act(() => resized());
    expect(cursor?.style.translate).toBe('');

    moveTo('card');
    const before = cursor?.style.translate;
    card.getBoundingClientRect = box(60);
    act(() => resized());

    expect(before).not.toBe('');
    expect(cursor?.style.translate).not.toBe(before);
  });

  it('moves nothing for an element the canvas does not draw', () => {
    const { trackingContainerRef } = canvas();
    render(
      <CollaboratorArea
        instanceId="agent-4-claude"
        baseElementId="home"
        follows
        refIframe={createRef()}
        trackingContainerRef={trackingContainerRef}
      />,
      { wrapper }
    );

    moveTo('gone');

    expect(reveal).not.toHaveBeenCalled();
  });

  describe('asked from the header', () => {
    const shown = vi.fn();
    const asking =
      (place: ReturnType<CollaboratorPlacesContextValue['placeOf']>) =>
      ({ children }: { children: ReactNode }) => (
        <BuilderSubscriptionsContext value={subscriptions}>
          <CollaboratorPlacesContext
            value={{
              asked: 'agent-4-claude',
              placeOf: () => place,
              shown,
              follow: vi.fn(),
              unfollow: vi.fn(),
              acrossPages: true,
              setAcrossPages: vi.fn()
            }}
          >
            {children}
          </CollaboratorPlacesContext>
        </BuilderSubscriptionsContext>
      );

    beforeEach(() => shown.mockClear());

    it('goes to the collaborator’s cursor on the page drawn, and says it has', () => {
      const { card, trackingContainerRef } = canvas();
      const mouse = {
        action: 'mouseMove' as const,
        rootId: 'home',
        instanceId: 'agent-4-claude',
        anchorId: 'card',
        x: 0.5,
        y: 0.5,
        dx: 0,
        dy: 0,
        zoom: 1
      };
      render(
        <CollaboratorArea
          instanceId="agent-4-claude"
          baseElementId="home"
          refIframe={createRef()}
          trackingContainerRef={trackingContainerRef}
        />,
        { wrapper: asking({ rootId: 'home', mouse }) }
      );

      expect(reveal).toHaveBeenCalledWith(card);
      expect(shown).toHaveBeenCalledWith('agent-4-claude');
    });

    // The page they have open is still being opened: the ask waits for it.
    it('waits while the page drawn is another', () => {
      const { trackingContainerRef } = canvas();
      render(
        <CollaboratorArea
          instanceId="agent-4-claude"
          baseElementId="home"
          refIframe={createRef()}
          trackingContainerRef={trackingContainerRef}
        />,
        { wrapper: asking({ rootId: 'about', selected: 'team' }) }
      );

      expect(reveal).not.toHaveBeenCalled();
      expect(shown).not.toHaveBeenCalled();
    });
  });
});

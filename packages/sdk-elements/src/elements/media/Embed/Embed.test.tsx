import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { createStore } from '@plitzi/nexus';
import { StoreProvider } from '@plitzi/nexus/react';
import { decideConsent } from '@plitzi/sdk-shared/consent';

import { Embed } from './Embed';
import { embeddableSrc } from './embeddableSrc';
import ElementContext from '../../../Element/ElementContext';
import { skipHocEntry } from '../../../tests/elementTestUtils';

import type { CommonState } from '@plitzi/sdk-shared';
import type { ConsentDecision } from '@plitzi/sdk-shared/consent';
import type { ReactNode } from 'react';

vi.mock('../../../Element/hocs/withElement', () => ({
  default: (element: unknown) => element
}));

vi.mock('@plitzi/sdk-shared/hooks', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/sdk-shared/hooks')>()),
  usePlitzi: () => ({ settings: { previewMode: true } })
}));

/** A page whose visitor decided `consent` of the site's cookies, or nothing. */
const storeWith = (consent?: ConsentDecision) =>
  createStore<CommonState>({ runtime: { sources: {}, ...(consent ? { consent } : {}) } });

const onPage = (children: ReactNode, store = storeWith()) => (
  <StoreProvider store={store}>
    <ElementContext value={skipHocEntry()}>{children}</ElementContext>
  </StoreProvider>
);

const YOUTUBE = 'https://www.youtube-nocookie.com/embed/abc';

describe('Embed', () => {
  it('is a frame with its title, loaded lazily', () => {
    const { container } = render(
      onPage(<Embed src="https://www.openstreetmap.org/export/embed.html" title="Our shop on the map" />)
    );
    const frame = container.querySelector('iframe');

    expect(frame?.getAttribute('src')).toBe('https://www.openstreetmap.org/export/embed.html');
    expect(frame?.getAttribute('title')).toBe('Our shop on the map');
    expect(frame?.getAttribute('loading')).toBe('lazy');
    expect(frame?.hasAttribute('sandbox')).toBe(false);
  });

  // What reaches the visitor — the camera, the location — is never given to another site's page, whatever was written.
  it('allows the page inside what a frame may use, and nothing else', () => {
    const { container } = render(
      onPage(<Embed src={YOUTUBE} title="The performance" allow="autoplay; camera; encrypted-media" />)
    );

    expect(container.querySelector('iframe')?.getAttribute('allow')).toBe('autoplay; encrypted-media');
  });

  it('loads nothing while it is hidden, and its page once it is shown — kept when it is hidden again', () => {
    const store = storeWith();
    const at = (visible: boolean) => (
      <StoreProvider store={store}>
        <ElementContext value={{ ...skipHocEntry(), visible }}>
          <Embed src="https://www.youtube-nocookie.com/embed/abc?autoplay=1" title="The performance" />
        </ElementContext>
      </StoreProvider>
    );
    const { container, rerender } = render(at(false));
    expect(container.querySelector('iframe')?.hasAttribute('src')).toBe(false);

    rerender(at(true));
    expect(container.querySelector('iframe')?.getAttribute('src')).toBe(
      'https://www.youtube-nocookie.com/embed/abc?autoplay=1'
    );

    rerender(at(false));
    expect(container.querySelector('iframe')?.getAttribute('src')).toBe(
      'https://www.youtube-nocookie.com/embed/abc?autoplay=1'
    );
  });

  it('loads only a web address or a path of the site', () => {
    expect(embeddableSrc('https://example.com')).toBe('https://example.com');
    expect(embeddableSrc('//example.com/x')).toBe('//example.com/x');
    expect(embeddableSrc('/widgets/map')).toBe('/widgets/map');
    expect(embeddableSrc('javascript:alert(1)')).toBeUndefined();
    expect(embeddableSrc('data:text/html,<script>')).toBeUndefined();
  });

  /** A player that sets marketing cookies asks nothing of its site until the visitor allows them. */
  it('waits for the cookies it sets to be allowed, and allows them from its placeholder', () => {
    const store = storeWith();
    const { container } = render(onPage(<Embed src={YOUTUBE} title="The performance" consent="marketing" />, store));

    expect(container.querySelector('iframe')).toBeNull();
    fireEvent.click(screen.getByText('Allow and show'));

    expect(store.getState().runtime?.consent).toMatchObject({ choice: 'custom', granted: ['marketing'] });
    expect(container.querySelector('iframe')?.getAttribute('src')).toBe(YOUTUBE);
  });

  it('loads at once once the visitor allowed its cookies, and waits when they allowed others', () => {
    const allowed = render(
      onPage(<Embed src={YOUTUBE} consent="marketing" />, storeWith(decideConsent('all', ['marketing'])))
    );
    expect(allowed.container.querySelector('iframe')?.getAttribute('src')).toBe(YOUTUBE);
    allowed.unmount();

    const others = render(
      onPage(<Embed src={YOUTUBE} consent="marketing" />, storeWith(decideConsent('all', ['analytics'])))
    );
    expect(others.container.querySelector('iframe')).toBeNull();
  });
});

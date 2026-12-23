import { act, fireEvent, render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { createStore } from '@plitzi/nexus';
import { StoreProvider } from '@plitzi/nexus/react';
import { decideConsent } from '@plitzi/sdk-shared/consent';
import { PlitziProvider } from '@plitzi/sdk-shared/hooks';

import { CookieConsent } from './CookieConsent';
import { CookieConsentButton } from './CookieConsentButton/CookieConsentButton';
import { CookieConsentCategory } from './CookieConsentCategory/CookieConsentCategory';
import { CookieConsentSettings } from './CookieConsentSettings/CookieConsentSettings';
import ElementContext from '../../../Element/ElementContext';
import { elementEntry } from '../../../tests/elementTestUtils';

import type { InteractionCallback } from '@plitzi/sdk-shared';
import type { CommonState } from '@plitzi/sdk-shared';
import type { ConsentDecision } from '@plitzi/sdk-shared/consent';
import type { PlitziContextValue } from '@plitzi/sdk-shared/hooks';
import type { ReactNode } from 'react';

vi.mock('../../../Element/hocs/withElement', () => ({ default: (element: unknown) => element }));

/** The steps the banner offers a flow, as it hands them to its root element. */
const offered = vi.hoisted((): { callbacks: Record<string, InteractionCallback> } => ({ callbacks: {} }));

vi.mock('../../../Element/RootElement', () => ({
  default: ({
    tag = 'div',
    children,
    interactionCallbacks,
    ...props
  }: {
    tag?: string;
    children?: ReactNode;
    interactionCallbacks?: Record<string, InteractionCallback>;
  }) => {
    if (interactionCallbacks) {
      offered.callbacks = interactionCallbacks;
    }

    return createElement(tag, props, children);
  }
}));

const entry = elementEntry('cookies', { plitziJsxSkipHOC: true });

/** The banner as `initialItems` builds it, on a page whose visitor decided `consent` — or nothing. */
const banner = (consent?: ConsentDecision, surface = { builder: false, previewMode: true }) => {
  const store = createStore<CommonState>({
    render: surface,
    runtime: { sources: {}, ...(consent ? { consent } : {}) }
  });
  const view = render(
    <StoreProvider store={store}>
      <PlitziProvider value={{ settings: { previewMode: surface.previewMode } } as PlitziContextValue}>
        <ElementContext value={entry}>
          <CookieConsent categories={['analytics', 'marketing']}>
            <p>Cookies on this site</p>
            <CookieConsentButton action="acceptAll" content="Accept all" />
            <CookieConsentButton action="rejectOptional" content="Only necessary" />
            <CookieConsentButton action="settings" content="Settings" />
            <CookieConsentSettings>
              <CookieConsentCategory category="necessary" />
              <CookieConsentCategory category="preferences" />
              <CookieConsentCategory category="analytics" />
              <CookieConsentCategory category="marketing" />
              <CookieConsentButton action="save" content="Save my choice" />
            </CookieConsentSettings>
          </CookieConsent>
        </ElementContext>
      </PlitziProvider>
    </StoreProvider>
  );

  return { ...view, decision: () => store.getState().runtime?.consent };
};

describe('CookieConsent', () => {
  it('asks until the visitor decides, and grants every category it asks about with "Accept all"', () => {
    const { decision } = banner();

    expect(screen.getByText('Cookies on this site')).toBeTruthy();
    fireEvent.click(screen.getByText('Accept all'));

    expect(decision()).toMatchObject({ choice: 'all', granted: ['analytics', 'marketing'] });
    expect(screen.queryByText('Cookies on this site')).toBeNull();
  });

  /** As plain as accepting: one press, nothing but what is necessary. */
  it('grants nothing optional with "Only necessary"', () => {
    const { decision } = banner();

    fireEvent.click(screen.getByText('Only necessary'));

    expect(decision()).toMatchObject({ choice: 'necessary', granted: [] });
  });

  it('shows its categories on "Settings", the necessary ones ticked for good, and saves the ones ticked', () => {
    const { decision } = banner();

    expect(screen.queryByText('Save my choice')).toBeNull();
    fireEvent.click(screen.getByText('Settings'));
    const necessary = screen.getByLabelText('Necessary');
    expect([necessary.matches(':checked'), necessary.matches(':disabled')]).toEqual([true, true]);
    // Not asked about, not shown: the site sets no preference cookies.
    expect(screen.getByLabelText('Preferences').closest('[data-category]')?.className).toContain('hidden');

    fireEvent.click(screen.getByLabelText('Marketing'));
    fireEvent.click(screen.getByText('Save my choice'));

    expect(decision()).toMatchObject({ choice: 'custom', granted: ['marketing'] });
  });

  it('is kept out of a page whose visitor decided, and comes back to change it', () => {
    banner(decideConsent('custom', ['analytics', 'marketing'], ['analytics']));

    expect(screen.queryByText('Cookies on this site')).toBeNull();
    act(() => {
      void offered.callbacks.reopenCookieConsent.callback?.({});
    });

    // Back with the categories open, as the visitor left them.
    expect(screen.getByLabelText('Analytics').matches(':checked')).toBe(true);
    expect(screen.getByLabelText('Marketing').matches(':checked')).toBe(false);
  });

  it('decides nothing while it is edited in the builder, and shows everything to edit', () => {
    const { decision } = banner(undefined, { builder: true, previewMode: false });

    fireEvent.click(screen.getByText('Accept all'));

    expect(decision()).toBeUndefined();
    expect(screen.getByText('Save my choice')).toBeTruthy();
  });
});

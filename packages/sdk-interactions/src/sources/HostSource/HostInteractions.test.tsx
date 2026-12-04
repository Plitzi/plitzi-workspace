import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { connectEmbedHost } from '@plitzi/sdk-shared/embed';

import HostInteractions from './HostInteractions';
import InteractionsContext from '../../InteractionsContext';

import type { InteractionsContextValue } from '../../InteractionsContext';
import type { HostActions, InteractionCallback } from '@plitzi/sdk-shared';

/**
 * The one way out of a space and into the application rendering it.
 *
 * Every other source acts on something the space owns. This one exists so an application SHELL — a sidebar, a
 * switcher, an account menu — can be authored rather than written in the host's own code, which is the one part of
 * a product that otherwise cannot be changed without a release.
 */

const mount = (actions?: HostActions) => {
  let registered: Record<string, InteractionCallback> = {};
  const interactions = {
    interactionsManager: {},
    useInteractions: ({ callbacks }: { callbacks?: Record<string, InteractionCallback> }) => {
      registered = callbacks ?? {};
    }
  } as unknown as InteractionsContextValue;

  render(
    <InteractionsContext value={interactions}>
      <HostInteractions actions={actions} />
    </InteractionsContext>
  );

  return {
    registered,
    call: (params: Record<string, unknown>) =>
      (registered.hostAction.callback as (values: Record<string, unknown>) => void)(params)
  };
};

describe('the bridge into the host', () => {
  it('calls the handler the action names', () => {
    const openSpace = vi.fn();
    const { call } = mount({ openSpace, signOut: vi.fn() });

    call({ action: 'openSpace', value: 'day-plan' });

    expect(openSpace).toHaveBeenCalledOnce();
    expect(openSpace.mock.calls[0][0]).toMatchObject({ action: 'openSpace', value: 'day-plan' });
  });

  it('calls nothing else', () => {
    const signOut = vi.fn();
    const { call } = mount({ openSpace: vi.fn(), signOut });

    call({ action: 'openSpace', value: 'x' });

    expect(signOut).not.toHaveBeenCalled();
  });

  /**
   * A space authored against a host that has not shipped the handler yet does NOTHING — the same answer every other
   * unresolved callback gives. Throwing would take the rest of the flow with it, in a window somebody is watching.
   */
  it.each([
    ['a name the host did not register', { action: 'quit', value: '' }],
    ['no action at all', { value: 'x' }]
  ])('does nothing for %s', (_label, params) => {
    const openSpace = vi.fn();
    const { call } = mount({ openSpace });

    expect(() => call(params)).not.toThrow();
    expect(openSpace).not.toHaveBeenCalled();
  });

  // Registered whether or not the host offers anything, so a space is never the thing that decides it exists.
  it('registers the action even when the host offers none', () => {
    const { registered, call } = mount(undefined);

    expect(registered.hostAction).toBeDefined();
    expect(() => call({ action: 'openSpace' })).not.toThrow();
  });
});

/**
 * The application around a space may be another site, the page in its frame — a salon's booking in the salon's own
 * website: an action no handler of this document answers goes to that site, and only one the server lets frame it.
 */
describe('the bridge into the site framing the page', () => {
  const framedBy = (parent: string) => {
    const postMessage = vi.fn();
    const view = {
      location: { ancestorOrigins: [parent] },
      document: { referrer: '' },
      parent: { postMessage }
    } as unknown as Window; // What the embed connection reads of a window.

    return { view, postMessage };
  };

  afterEach(() => {
    connectEmbedHost(undefined);
  });

  it('tells the site what the action names, with its value, when no handler here answers it', () => {
    const { view, postMessage } = framedBy('https://lolanails.example');
    connectEmbedHost(['https://lolanails.example'], view);
    const { call } = mount(undefined);

    call({ action: 'booking.completed', value: { at: '19:30' } });

    expect(postMessage).toHaveBeenCalledWith(
      { source: 'plitzi', type: 'action', action: 'booking.completed', value: { at: '19:30' } },
      'https://lolanails.example'
    );
  });

  it('leaves to a handler of this document what it answers, and tells a page that is not framed nothing', () => {
    const { view, postMessage } = framedBy('https://lolanails.example');
    connectEmbedHost(['https://lolanails.example'], view);
    const openSpace = vi.fn();
    mount({ openSpace }).call({ action: 'openSpace', value: 'x' });

    expect(openSpace).toHaveBeenCalledOnce();
    expect(postMessage).not.toHaveBeenCalled();

    connectEmbedHost(undefined);
    expect(() => mount(undefined).call({ action: 'booking.completed' })).not.toThrow();
  });
});

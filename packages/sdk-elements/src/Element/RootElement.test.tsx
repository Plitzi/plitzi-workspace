import { createEvent, fireEvent, render, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

import { StoreProvider } from '@plitzi/nexus/react';

import ElementContext from './ElementContext';
import RootElement from './RootElement';

import type { ElementContextValue } from './ElementContext';
import type { ElementDefinition } from '@plitzi/sdk-shared';
import type { ReactNode } from 'react';

type ServiceContext = {
  settings: { previewMode?: boolean; debugMode?: boolean };
  root: { baseElementId: string };
};

let serviceContext: ServiceContext;

vi.mock('@plitzi/sdk-shared/hooks', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/sdk-shared/hooks')>()),
  usePlitzi: () => serviceContext
}));

const interactionsManager = { interactionTrigger: vi.fn() };
const useInteractions = vi.fn();

/** What the interactions context holds: nothing — no provider above — until a test wires a manager in. */
const { interactions } = vi.hoisted(() => {
  const held: { interactionsManager?: typeof interactionsManager; useInteractions?: typeof useInteractions } = {};

  return { interactions: held };
});

vi.mock('@plitzi/sdk-interactions', async importOriginal => {
  const { createContext } = await import('react');

  return {
    ...(await importOriginal<typeof import('@plitzi/sdk-interactions')>()),
    InteractionsContext: createContext(interactions)
  };
});

const fullContext = (overrides: Partial<ElementContextValue> = {}): ElementContextValue => ({
  id: 'el1',
  rootId: 'root',
  visible: true,
  traceId: 'el1',
  className: 'ctxClass',
  attributes: {},
  definition: { rootId: 'root', label: 'Lbl', type: 'text', styleSelectors: { base: 'baseCls' } },
  plitziElementLayout: undefined,
  style: { color: 'red' },
  elementState: {},
  setElementState: vi.fn(),
  ...overrides
});

const renderRoot = (
  contextValue: ElementContextValue | ElementContextValue<'skipHOC'>,
  rootProps: Record<string, unknown> = {},
  children: ReactNode = 'child'
) => {
  return render(
    <StoreProvider value={{ runtime: { sources: {} } }}>
      <ElementContext value={contextValue as ElementContextValue}>
        <RootElement {...rootProps}>{children}</RootElement>
      </ElementContext>
    </StoreProvider>
  );
};

describe('RootElement', () => {
  beforeEach(() => {
    serviceContext = {
      settings: { previewMode: true, debugMode: false },
      root: { baseElementId: 'root' }
    };
    delete interactions.interactionsManager;
    delete interactions.useInteractions;
    vi.clearAllMocks();
  });

  it('renders a plain tag with children under plitziJsxSkipHOC', () => {
    const { container, getByText } = renderRoot(
      { id: 'el1', rootId: 'root', visible: true, traceId: 'el1', plitziJsxSkipHOC: true },
      { tag: 'section', className: 'cls' }
    );

    const node = container.querySelector('section.cls');

    expect(node).not.toBeNull();
    expect(getByText('child')).toBeTruthy();
    expect(node?.getAttribute('data-id')).toBeNull();
  });

  describe('without InteractionsContext', () => {
    it('omits debug params in preview mode', () => {
      const { container } = renderRoot(fullContext());
      const node = container.querySelector('div');

      expect(node?.getAttribute('data-id')).toBeNull();
      expect(node?.getAttribute('style')).toContain('color: red');
    });

    it('emits debug params when debugMode is on', () => {
      serviceContext.settings.debugMode = true;
      const { container } = renderRoot(fullContext());
      const node = container.querySelector('[data-id="el1"]');

      expect(node).not.toBeNull();
      expect(node?.getAttribute('data-type')).toBe('text');
      expect(node?.getAttribute('data-name')).toBe('Lbl');
      expect(node?.getAttribute('data-root-id')).toBe('root');
    });

    it('emits a server marker for server-runtime elements', () => {
      const { container } = renderRoot(
        fullContext({
          definition: {
            rootId: 'root',
            label: 'Lbl',
            type: 'text',
            runtime: 'server',
            styleSelectors: { base: 'baseCls' }
          }
        })
      );

      expect(container.querySelector('[data-rsc-id="el1"]')).not.toBeNull();
    });

    // `data-id` names an element for the platform; a URL fragment needs a real `id`, server-rendered so `/#x` lands.
    it('carries its anchor as the id in the DOM, and no id without one', () => {
      const anchored = renderRoot(
        fullContext({
          definition: { rootId: 'root', label: 'Lbl', type: 'text', anchor: 'pricing', styleSelectors: { base: '' } }
        })
      );

      expect(anchored.container.querySelector('div')?.id).toBe('pricing');
      expect(renderRoot(fullContext()).container.querySelector('div')?.hasAttribute('id')).toBe(false);
    });

    it('merges the context style with the parsed style prop', () => {
      const { container } = renderRoot(fullContext(), { style: 'background:blue' });
      const style = container.querySelector('div')?.getAttribute('style') ?? '';

      expect(style).toContain('color: red');
      expect(style).toContain('background: blue');
    });
  });

  // A channel with no tag ignored its own `visible`: its children drew, and the header's envelope showed to a guest.
  describe('a tagless element hidden', () => {
    it('draws nothing in each branch — and draws again once visible, interactions wired', () => {
      expect(renderRoot(fullContext({ visible: false }), { tag: '' }).container.textContent).toBe('');
      expect(
        renderRoot({ id: 'el1', rootId: 'root', visible: false, traceId: 'el1', plitziJsxSkipHOC: true }, { tag: '' })
          .container.textContent
      ).toBe('');

      interactions.interactionsManager = interactionsManager;
      interactions.useInteractions = useInteractions;
      const shown = renderRoot(fullContext({ visible: false }), { tag: '' });
      expect(shown.container.textContent).toBe('');
      shown.rerender(
        <StoreProvider value={{ runtime: { sources: {} } }}>
          <ElementContext value={fullContext({ visible: true })}>
            <RootElement tag="">child</RootElement>
          </ElementContext>
        </StoreProvider>
      );
      expect(shown.container.textContent).toBe('child');
      // A tagged one keeps its node, hidden by its class as before.
      expect(
        renderRoot(fullContext({ visible: false }), { tag: 'section' }).container.querySelector('section')
      ).not.toBe(null);
    });
  });

  describe('with InteractionsContext', () => {
    beforeEach(() => {
      interactions.interactionsManager = interactionsManager;
      interactions.useInteractions = useInteractions;
    });

    it('keeps the anchor once interactions are wired', () => {
      const { container } = renderRoot(
        fullContext({
          definition: { rootId: 'root', label: 'Lbl', type: 'text', anchor: 'pricing', styleSelectors: { base: '' } }
        })
      );

      expect(container.querySelector('div')?.id).toBe('pricing');
    });

    it('wires interactions and merges context + internal class names', () => {
      const { container } = renderRoot(fullContext(), { className: 'rootCls' });
      const node = container.querySelector('div');

      expect(useInteractions).toHaveBeenCalledWith(expect.objectContaining({ id: 'el1', interactions: undefined }));
      expect(node?.className).toContain('ctxClass');
      expect(node?.className).toContain('baseCls');
      expect(node?.className).toContain('rootCls');
    });

    // The global sources register what a flow can call from effects of their own, above every element — and React
    // runs a parent's effect after its children's. Fired inside the commit, a page's `onLoad` reached a manager with
    // no `state.setState` yet on the first load.
    it('fires onLoad only after the sources above it have registered, including when the element is a page', async () => {
      let registered = false;
      const registeredWhenFired: boolean[] = [];
      interactionsManager.interactionTrigger.mockImplementation(() => {
        registeredWhenFired.push(registered);
      });
      const Source = ({ children }: { children: ReactNode }) => {
        useEffect(() => {
          registered = true;
        }, []);

        return children;
      };

      render(
        <StoreProvider value={{ runtime: { sources: {} } }}>
          <Source>
            <ElementContext
              value={fullContext({
                definition: {
                  rootId: 'root',
                  label: 'Home',
                  type: 'page',
                  styleSelectors: { base: 'baseCls' },
                  interactions: {
                    load: {
                      id: 'load',
                      title: 'On Load',
                      type: 'trigger',
                      action: 'onLoad',
                      params: {},
                      preview: {},
                      elementId: 'el1',
                      beforeNode: '',
                      afterNode: '',
                      flowId: 'load',
                      enabled: true
                    }
                  }
                }
              })}
            >
              <RootElement>child</RootElement>
            </ElementContext>
          </Source>
        </StoreProvider>
      );

      await waitFor(() => expect(interactionsManager.interactionTrigger).toHaveBeenCalledWith('el1', 'onLoad', {}));
      expect(registeredWhenFired).toEqual([true]);
    });

    describe('a click inside an element that is clickable too', () => {
      const clickable = (id: string, propagateEvent: boolean): ElementDefinition => ({
        rootId: 'root',
        label: id,
        type: 'container',
        styleSelectors: { base: `${id}Cls` },
        interactions: {
          [`${id}-click`]: {
            id: `${id}-click`,
            title: 'On Click',
            type: 'trigger',
            action: 'onClick',
            params: { propagateEvent },
            preview: {},
            elementId: id,
            beforeNode: '',
            afterNode: '',
            flowId: `${id}-click`,
            enabled: true
          }
        }
      });

      const renderNested = (innerPropagates: boolean, ownClick = vi.fn()) =>
        render(
          <StoreProvider value={{ runtime: { sources: {} } }}>
            <ElementContext value={fullContext({ id: 'card', traceId: 'card', definition: clickable('card', false) })}>
              <RootElement onClick={ownClick}>
                <ElementContext
                  value={fullContext({
                    id: 'button',
                    traceId: 'button',
                    definition: clickable('button', innerPropagates)
                  })}
                >
                  <RootElement>press</RootElement>
                </ElementContext>
              </RootElement>
            </ElementContext>
          </StoreProvider>
        );

      const clicked = () =>
        interactionsManager.interactionTrigger.mock.calls
          .filter(([, action]) => action === 'onClick')
          .map(([id]) => id as string);

      // "Propagate event", off by default, is what the builder offers on every click trigger. It used to decide only
      // `preventDefault`, so the card's flow ran after the button's on every click — the two opposite actions of a
      // card with a delete button in it, one after the other.
      it('runs only the inner flow when the inner trigger does not propagate', () => {
        const { getByText } = renderNested(false);

        fireEvent.click(getByText('press'));

        expect(clicked()).toEqual(['button']);
      });

      it('runs both when the inner trigger propagates', () => {
        const { getByText } = renderNested(true);

        fireEvent.click(getByText('press'));

        expect(clicked()).toEqual(['button', 'card']);
      });

      // The DOM event is not stopped: a component's own handler — a dropdown opening from a click inside it — still
      // sees the click, and so does anything listening above the space.
      it('leaves the event to the handler the outer element has of its own', () => {
        const ownClick = vi.fn();
        const { getByText } = renderNested(false, ownClick);

        fireEvent.click(getByText('press'));

        expect(ownClick).toHaveBeenCalledTimes(1);
      });

      // A link's click is the link's to settle: the console's Docs link carried a flow that closes a phone's menu, and
      // the flow cancelled the browser following it to another site — the link went nowhere.
      describe('a link that carries a click flow', () => {
        const clicked = () =>
          interactionsManager.interactionTrigger.mock.calls
            .filter(([, action]) => action === 'onClick')
            .map(([id]) => id as string);

        const linkWithFlow = (href: string, container?: HTMLElement) =>
          render(
            <StoreProvider value={{ runtime: { sources: {} } }}>
              <ElementContext
                value={fullContext({ id: 'docs', traceId: 'docs', definition: clickable('docs', false) })}
              >
                <RootElement tag="a" href={href}>
                  Docs
                </RootElement>
              </ElementContext>
            </StoreProvider>,
            container && { container }
          );

        // The builder's canvas: its links are of another window, and one that carried a flow went nowhere there.
        it('is followed in a frame too', () => {
          const frame = document.createElement('iframe');
          document.body.append(frame);
          const page = frame.contentDocument?.body;
          const { getByText } = linkWithFlow('https://docs.example.com/', page);
          const link = getByText('Docs');
          const click = createEvent.click(link);

          fireEvent(link, click);

          expect(link instanceof HTMLAnchorElement).toBe(false);
          expect(click.defaultPrevented).toBe(false);
          frame.remove();
        });

        it('is still followed where it leads, and its flow runs', () => {
          const { getByText } = linkWithFlow('https://docs.example.com/');
          const click = createEvent.click(getByText('Docs'));

          fireEvent(getByText('Docs'), click);

          expect(click.defaultPrevented).toBe(false);
          expect(clicked()).toEqual(['docs']);
        });

        it('stays where it is when it leads nowhere — a link written as a button', () => {
          const { getByText } = linkWithFlow('#');
          const click = createEvent.click(getByText('Docs'));

          fireEvent(getByText('Docs'), click);

          expect(click.defaultPrevented).toBe(true);
        });
      });

      // A card that is a link, with a button of its own in it: the button's flow answers the click for the card, so the
      // card's link is not followed — the Link element reads `defaultPrevented` and navigates nowhere.
      describe('a button with a click flow inside a link', () => {
        const cardWithButton = (innerPropagates: boolean) =>
          render(
            <StoreProvider value={{ runtime: { sources: {} } }}>
              <ElementContext
                value={fullContext({ id: 'card', traceId: 'card', definition: clickable('card', false) })}
              >
                <RootElement tag="a" href="/spaces/demo">
                  <ElementContext
                    value={fullContext({
                      id: 'remove',
                      traceId: 'remove',
                      definition: clickable('remove', innerPropagates)
                    })}
                  >
                    <RootElement>Remove</RootElement>
                  </ElementContext>
                </RootElement>
              </ElementContext>
            </StoreProvider>
          );

        it('cancels the link when its flow answers the click, and runs only its own flow', () => {
          const { getByText } = cardWithButton(false);
          const click = createEvent.click(getByText('Remove'));

          fireEvent(getByText('Remove'), click);

          expect(click.defaultPrevented).toBe(true);
          expect(clicked()).toEqual(['remove']);
        });

        it('leaves the link to be followed when its flow propagates, both flows run', () => {
          const { getByText } = cardWithButton(true);
          const click = createEvent.click(getByText('Remove'));

          fireEvent(getByText('Remove'), click);

          expect(click.defaultPrevented).toBe(false);
          expect(clicked()).toEqual(['remove', 'card']);
        });
      });
    });
  });
});

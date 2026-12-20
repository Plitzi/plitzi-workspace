import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { StoreProvider } from '@plitzi/nexus/react';

import { Disclosure } from './Disclosure';
import ElementContext from '../../../Element/ElementContext';
import { elementEntry } from '../../../tests/elementTestUtils';

import type { DisclosureProps } from './Disclosure';

vi.mock('../../../Element/hocs/withElement', () => ({
  default: (element: unknown) => element
}));

const surface = vi.hoisted(() => ({ previewMode: true }));

vi.mock('@plitzi/sdk-shared/hooks', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/sdk-shared/hooks')>()),
  usePlitzi: () => ({ settings: { previewMode: surface.previewMode } })
}));

/** What the element's state became after each write, read off the updaters it was handed. */
let written: Record<string, unknown>[] = [];
const setElementState = <S extends Record<string, unknown> = Record<string, unknown>>(
  value?: S | ((prev: S) => S)
): boolean => {
  // The disclosure's own writes are updaters over the state it was handed: none, here.
  // No state to start from: `{}` is every state's empty one, a cast as the type is the caller's.
  const empty = {} as S;
  written.push(typeof value === 'function' ? value(empty) : (value ?? empty));

  return true;
};

const entry = elementEntry('question', { plitziJsxSkipHOC: true, setElementState });

/** The disclosure on a page at `href`, its summary first; `rerender` moves it to another page. */
const drawn = (props: DisclosureProps, href = 'https://site.test/', builder: Record<string, unknown> = {}) => {
  const tree = (at: string, next: DisclosureProps) => (
    <StoreProvider value={{ navigation: { href: at }, ...builder }}>
      <ElementContext value={entry}>
        <Disclosure {...next}>
          <summary>Can I cancel?</summary>
          <p>Any time.</p>
        </Disclosure>
      </ElementContext>
    </StoreProvider>
  );
  const view = render(tree(href, props));

  return { ...view, moveTo: (at: string, next = props) => view.rerender(tree(at, next)) };
};

const details = () => screen.getByText('Can I cancel?').closest('details');

describe('Disclosure', () => {
  beforeEach(() => {
    written = [];
    surface.previewMode = true;
  });

  it('is a <details> with what it holds, open as it says', () => {
    drawn({ open: true, name: 'faq' });

    expect(details()?.open).toBe(true);
    expect(details()?.getAttribute('name')).toBe('faq');
    expect(screen.getByText('Any time.')).toBeTruthy();
  });

  it('keeps what the browser opened or closed — its summary pressed, find-in-page, its group', () => {
    drawn({ open: false });
    const element = details();
    if (!element) {
      throw new Error('no <details>');
    }

    element.open = true;
    fireEvent(element, new Event('toggle'));

    expect(written).toEqual([{ open: true }]);
  });

  it('closes on Escape and gives the focus back to its summary', () => {
    drawn({ open: true });
    const summary = screen.getByText('Can I cancel?');

    fireEvent.keyDown(screen.getByText('Any time.'), { key: 'Escape' });

    expect(written).toEqual([{ open: false }]);
    expect(document.activeElement).toBe(summary);
  });

  it('closes on a press outside only when asked, never on one inside', () => {
    drawn({ open: true, closeOnClickOutside: true });

    fireEvent.pointerDown(screen.getByText('Any time.'));
    expect(written).toEqual([]);

    fireEvent.pointerDown(document.body);
    expect(written).toEqual([{ open: false }]);
  });

  it('closes when the page changes, unless told to stay', () => {
    const { moveTo } = drawn({ open: true });

    act(() => moveTo('https://site.test/pricing'));
    expect(written).toEqual([{ open: false }]);

    written = [];
    act(() => moveTo('https://site.test/about', { open: true, closeOnNavigate: false }));
    expect(written).toEqual([]);
  });

  // Drawn open the whole time it was edited, a menu floating over the page hid the page under it — while an agent
  // worked anywhere else too. It opens for the work done in it, and closes once the work moves on.
  describe('in the builder', () => {
    /** The disclosure and its answer, as the builder's store holds them, with what is worked on. */
    const builder = (worked: Record<string, unknown>) => ({
      schema: {
        flat: {
          question: { id: 'question', attributes: {}, definition: { type: 'disclosure', items: ['answer'] } },
          answer: { id: 'answer', attributes: {}, definition: { type: 'text', parentId: 'question', items: [] } },
          elsewhere: { id: 'elsewhere', attributes: {}, definition: { type: 'text', items: [] } }
        }
      },
      ...worked
    });
    const agent = (elementId: string) => ({
      instanceId: 'claude-1',
      color: '#d97757',
      user: { firstName: 'Claude', surName: '' },
      elementState: { selected: { elementId, rootId: 'home' } },
      agent: { for: 'Ada' }
    });

    beforeEach(() => {
      surface.previewMode = false;
    });

    it('is closed while the work is elsewhere, and its summary selects rather than closes it', () => {
      drawn({ open: false, name: 'faq' }, undefined, builder({ elementSelected: 'elsewhere' }));

      expect(details()?.open).toBe(false);
      expect(details()?.hasAttribute('name')).toBe(false);

      const press = new MouseEvent('click', { bubbles: true, cancelable: true });
      screen.getByText('Can I cancel?').dispatchEvent(press);

      expect(press.defaultPrevented).toBe(true);
    });

    it('opens while what is selected is in it, and when it is saved open', () => {
      drawn({ open: false }, undefined, builder({ elementSelected: 'answer' }));
      expect(details()?.open).toBe(true);
      cleanup();

      drawn({ open: true }, undefined, builder({}));
      expect(details()?.open).toBe(true);
    });

    it('opens while the agent the person follows works in it — and not for one they do not follow', () => {
      const working = { collaboration: { collaborators: [agent('answer')], following: 'claude-1' } };
      const { unmount } = drawn({ open: false }, undefined, builder(working));
      expect(details()?.open).toBe(true);
      unmount();

      drawn({ open: false }, undefined, builder({ collaboration: { collaborators: [agent('answer')] } }));
      expect(details()?.open).toBe(false);
    });
  });
});

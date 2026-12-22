import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ComponentContext } from '@plitzi/sdk-shared/elements';
import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';

import EmptyPageStart from './EmptyPageStart';

import type { ComponentProps } from 'react';

const add = vi.hoisted(() => vi.fn());
vi.mock('../../hooks/useAddElement', () => ({ default: () => add }));

const definition = (type: string, label: string) => ({
  attributes: {},
  definition: { type, label, styleSelectors: { base: '' } },
  market: { icon: 'fa-solid fa-cube' }
});
// No image: a deployment may leave an element out.
const definitions = {
  current: { heading: definition('heading', 'Heading'), container: definition('container', 'Container') }
} as unknown;

const mount = (drawn: boolean) => {
  const frame = createRef<HTMLIFrameElement>();
  const openPanel = vi.fn();
  render(
    <ComponentContext value={{ componentDefinitions: definitions } as ComponentProps<typeof ComponentContext>['value']}>
      <SidebarPanelContext value={{ openPanel }}>
        <iframe ref={frame} title="canvas" />
        <EmptyPageStart pageId="home" frame={frame} />
      </SidebarPanelContext>
    </ComponentContext>
  );
  const page = frame.current?.contentDocument;
  if (drawn && page) {
    page.body.innerHTML = '<div data-id="home"></div>';
  }

  act(() => void vi.advanceTimersByTime(400));

  return { openPanel };
};

describe('EmptyPageStart', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    add.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('waits for the page to be drawn', () => {
    mount(false);

    expect(screen.queryByRole('region', { name: 'Start this page' })).toBeNull();
  });

  it('adds what is pressed for real, and offers only the elements there are', () => {
    mount(true);

    expect(screen.queryByRole('button', { name: /Image/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Heading/ }));
    expect(add).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(add.mock.calls[0])).toContain('heading');
  });

  it('opens the whole Elements panel', () => {
    const { openPanel } = mount(true);

    fireEvent.click(screen.getByRole('button', { name: 'All elements' }));
    expect(openPanel).toHaveBeenCalledWith('elements');
  });
});

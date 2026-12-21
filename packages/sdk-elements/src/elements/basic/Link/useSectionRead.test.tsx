import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { StoreProvider } from '@plitzi/nexus/react';

import { Link } from './Link';
import { READING_LINE, sectionRead } from './useSectionRead';
import ElementContext from '../../../Element/ElementContext';
import { skipHocEntry } from '../../../tests/elementTestUtils';

import type { RefObject } from 'react';

vi.mock('../../../Element/hocs/withElement', () => ({
  default: (element: unknown) => element
}));

vi.mock('@plitzi/sdk-shared/hooks', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/sdk-shared/hooks')>()),
  usePlitzi: () => ({ settings: { previewMode: true } })
}));

const HEIGHT = window.innerHeight;
const LINE = HEIGHT * READING_LINE;

/** A section of the page: an element with that id, its top where the window shows it now. */
const section = (id: string, top: number, parent: HTMLElement = document.body): HTMLElement => {
  const node = document.createElement('section');
  node.id = id;
  node.getBoundingClientRect = () => ({ top }) as DOMRect;
  parent.append(node);

  return node;
};

const moveTo = (node: HTMLElement, top: number): void => {
  node.getBoundingClientRect = () => ({ top }) as DOMRect;
};

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('sectionRead', () => {
  it('is the last section whose top has come past the reading line', () => {
    section('one', -400);
    section('two', LINE - 1);
    section('three', LINE + 200);

    expect(sectionRead(document, ['one', 'two', 'three'])).toBe('two');
  });

  it('is none while no section has reached the line — the page’s opening is above them', () => {
    section('one', LINE + 10);
    section('two', LINE + 400);

    expect(sectionRead(document, ['one', 'two'])).toBeNull();
  });

  // A link lands its section at its scroll-margin, below the line on a short window: that section is the one read.
  it('reads a section where a link lands it, under the bar its scroll-margin clears', () => {
    const landed = section('landed', LINE + 40);
    landed.style.scrollMarginTop = `${String(LINE + 39)}px`;
    section('above', -300);

    expect(sectionRead(document, ['above', 'landed'])).toBe('landed');
  });

  // A skip link's main content holds the chapters: it is where they are, never one of them — and alone, it is no set.
  it('never reads a section that holds the others, and reads none of fewer than two', () => {
    const main = section('main-content', -20);
    section('mark', LINE - 5, main);
    section('name', LINE + 300, main);

    expect(sectionRead(document, ['main-content', 'mark', 'name'])).toBe('mark');
    expect(sectionRead(document, ['main-content'])).toBeNull();
  });

  it('reads the last one on screen at the foot of a page that scrolls, which never reaches the line', () => {
    section('one', -600);
    section('last', HEIGHT - 120);
    const root = document.documentElement;
    vi.spyOn(root, 'scrollHeight', 'get').mockReturnValue(HEIGHT * 3);
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(HEIGHT * 2);

    expect(sectionRead(document, ['one', 'last'])).toBe('last');
  });

  it('skips a section no element of the page carries', () => {
    section('one', -10);
    section('two', LINE + 50);

    expect(sectionRead(document, ['one', 'two', 'gone'])).toBe('one');
  });
});

describe('a link to a section of the page shown', () => {
  const navigation = {
    routeParams: {},
    queryParams: {},
    hostname: 'example.test',
    href: 'https://example.test/brand',
    currentPageId: 'brand'
  };
  const storeValue = { navigation, pageDefinitions: {}, schema: { pageFolders: [] } };

  const frame = async (): Promise<void> => {
    await act(async () => {
      await new Promise(resolve => window.requestAnimationFrame(resolve));
    });
  };

  it('is current while its section is the one read, as the reader’s place on the page', async () => {
    const mark = section('mark', LINE - 10);
    const colour = section('colour', LINE + 500);
    // React puts the link's own node here as it mounts: the reader finds the link's document through it.
    const markRef: RefObject<HTMLElement> = { current: document.createElement('a') };
    const colourRef: RefObject<HTMLElement> = { current: document.createElement('a') };
    const { getByText } = render(
      <StoreProvider value={storeValue}>
        <ElementContext value={skipHocEntry()}>
          <Link ref={markRef} hash="mark">
            Mark
          </Link>
          <Link ref={colourRef} hash="colour">
            Colour
          </Link>
        </ElementContext>
      </StoreProvider>
    );
    await frame();

    expect(getByText('Mark').closest('a')?.getAttribute('aria-current')).toBe('location');
    expect(getByText('Colour').closest('a')?.hasAttribute('aria-current')).toBe(false);

    moveTo(mark, -600);
    moveTo(colour, LINE - 30);
    await act(async () => {
      window.dispatchEvent(new Event('scroll'));
      await new Promise(resolve => window.requestAnimationFrame(resolve));
    });

    expect(getByText('Mark').closest('a')?.hasAttribute('aria-current')).toBe(false);
    expect(getByText('Colour').closest('a')?.getAttribute('aria-current')).toBe('location');
  });

  // Before the browser has measured the page — the server's HTML — the address says it, as it always did.
  it('is said by the address until the page is measured', () => {
    const at = { ...storeValue, navigation: { ...navigation, href: 'https://example.test/carta#vinos' } };
    const { getByText } = render(
      <StoreProvider value={at}>
        <ElementContext value={skipHocEntry()}>
          <Link mode="internal" href="carta" hash="vinos">
            Vinos
          </Link>
        </ElementContext>
      </StoreProvider>
    );

    expect(getByText('Vinos').closest('a')?.getAttribute('aria-current')).toBe('page');
  });
});

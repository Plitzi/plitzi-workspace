import { render, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';

import { BlockHtml } from './BlockHtml';
import { splitScripts } from './scripts';
import ElementContext from '../../../Element/ElementContext';
import { skipHocEntry } from '../../../tests/elementTestUtils';

vi.mock('../../../Element/hocs/withElement', () => ({
  default: (element: unknown) => element
}));

vi.mock('@plitzi/sdk-shared/hooks', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/sdk-shared/hooks')>()),
  usePlitzi: () => ({
    settings: { previewMode: true }
  })
}));

const state = vi.hoisted(() => ({ enforced: false, allowed: true }));

vi.mock('@plitzi/sdk-shared/security', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/sdk-shared/security')>()),
  cspEnforced: () => state.enforced
}));

vi.mock('../../media/ConsentPlaceholder', async importOriginal => ({
  ...(await importOriginal<typeof import('../../media/ConsentPlaceholder')>()),
  useConsentGate: (category: string) => ({ allowed: !category || state.allowed, grant: () => undefined })
}));

const FIRST = "document.body.dataset.ran += 'first;'";
const SECOND = "document.body.dataset.ran += 'second;'";
const SNIPPET = `<div id="widget">Widget</div><script>${FIRST}</script><script type='module'>${SECOND}</script>`;

/** What the block inserted to run, in order. */
const inserted = (container: HTMLElement): string[] =>
  [...container.querySelectorAll('script')].map(script => script.textContent);

/** What actually ran: jsdom runs a classic script inserted into the page, never a module. */
const ran = (): string | undefined => document.body.dataset.ran;

const block = (props: Parameters<typeof BlockHtml>[0]) => (
  <ElementContext value={skipHocEntry()}>
    <BlockHtml {...props} />
  </ElementContext>
);

beforeEach(() => {
  document.body.dataset.ran = '';
});

afterEach(() => {
  state.enforced = false;
  state.allowed = true;
});

describe('BlockHtml', () => {
  it('takes its scripts out of the markup, attributes and code as written', () => {
    const { markup, scripts } = splitScripts(
      '<p>Hi</p><script async src="https://cdn.example.com/tag.js"></script><script>go()</script>'
    );

    expect(markup).toBe('<p>Hi</p>');
    expect(scripts).toEqual([
      {
        attributes: [
          ['async', ''],
          ['src', 'https://cdn.example.com/tag.js']
        ],
        code: ''
      },
      { attributes: [], code: 'go()' }
    ]);
  });

  /** A script in the page's HTML ran as the browser read it, and again when the block inserted it: never there now. */
  it('draws its markup without scripts on the server, and runs each once in the browser, in order', async () => {
    expect(renderToString(block({ content: SNIPPET }))).not.toContain('<script');

    const { container, rerender } = render(block({ content: SNIPPET }));
    await waitFor(() => expect(inserted(container)).toEqual([FIRST, SECOND]));
    rerender(block({ content: SNIPPET }));

    expect(inserted(container)).toEqual([FIRST, SECOND]);
    expect(ran()).toBe('first;');
    expect(container.querySelector('script[type="module"]')).not.toBeNull();
    expect(container.querySelector('#widget')?.textContent).toBe('Widget');
  });

  it('runs its scripts only once the visitor allows the kind of cookies they set', async () => {
    state.allowed = false;
    const { container, rerender } = render(block({ content: SNIPPET, consent: 'analytics' }));

    expect(inserted(container)).toEqual([]);
    expect(ran()).toBe('');
    expect(container.querySelector('[data-plitzi-scripts]')?.getAttribute('data-plitzi-scripts')).toBe(
      'waiting-consent'
    );

    state.allowed = true;
    rerender(block({ content: SNIPPET, consent: 'marketing' }));
    await waitFor(() => expect(inserted(container)).toEqual([FIRST, SECOND]));
    expect(ran()).toBe('first;');
  });

  it('runs none where the Content-Security-Policy is enforced, and says so', () => {
    state.enforced = true;
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { container } = render(block({ content: SNIPPET }));

    expect(inserted(container)).toEqual([]);
    expect(ran()).toBe('');
    expect(container.querySelector('[data-plitzi-scripts]')?.getAttribute('data-plitzi-scripts')).toBe(
      'blocked-by-policy'
    );
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Content-Security-Policy is enforced'));
    warn.mockRestore();
  });
});

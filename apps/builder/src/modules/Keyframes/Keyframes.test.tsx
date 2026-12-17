import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { StoreProvider } from '@plitzi/nexus/react';
import { SchemaContext } from '@plitzi/sdk-shared/schema/react';
import { keyframesCss, splitKeyframesCss } from '@plitzi/sdk-shared/style';

import Keyframes from './Keyframes';

import type { Style } from '@plitzi/sdk-shared';
import type { ContextType } from 'react';

const showDialog = vi.fn(() => Promise.resolve(true));
vi.mock('@plitzi/plitzi-ui/Modal', () => ({
  default: {
    Header: ({ children }: { children: unknown }) => children,
    Body: ({ children }: { children: unknown }) => children
  },
  useModal: () => ({ showDialog })
}));

const platform: Style['platform'] = {
  desktop: {
    petal: {
      name: 'petal',
      type: 'class',
      cache: '',
      attributes: { base: { default: { 'animation-name': 'rl-spin' } } }
    }
  },
  tablet: {},
  mobile: {
    leaf: { name: 'leaf', type: 'class', cache: '', attributes: { base: { default: { 'animation-name': 'rl-fall' } } } }
  }
};

const panel = (customCss: string) => {
  const schemaUpdateSettings = vi.fn();
  // The context's writer alone is what the panel reads of it.
  const schema = { schemaUpdateSettings } as unknown as ContextType<typeof SchemaContext>;
  render(
    <StoreProvider value={{ style: { platform }, schema: { settings: { customCss } } }}>
      <SchemaContext value={schema}>
        <Keyframes />
      </SchemaContext>
    </StoreProvider>
  );

  // What it wrote, read back as the keyframes it declares and the CSS kept beside them.
  return () => splitKeyframesCss(String(schemaUpdateSettings.mock.lastCall?.[0] ?? ''));
};

// Keyframes were written by hand in the space's CSS: none could be seen, picked, or told apart from what played them.
describe('the keyframes panel', () => {
  const stored = `${keyframesCss({ 'rl-spin': { to: { transform: 'rotate(360deg)' } } })}\n\nbody { margin: 0 }`;

  it('lists each keyframes with the classes that play it, and makes a new one beside the space’s CSS', () => {
    const written = panel(stored);

    expect(screen.getByText('rl-spin')).toBeTruthy();
    expect(screen.getByText('1 frame · 1 class')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'New keyframes' }));

    expect(Object.keys(written().keyframes)).toEqual(['rl-spin', 'fade-in']);
    expect(written().customCss).toBe('body { margin: 0 }');
  });

  it('is renamed only while no class plays it, and deleted saying what still plays it', async () => {
    const written = panel(stored);
    fireEvent.click(screen.getByText('rl-spin'));
    const name = screen.getByDisplayValue('rl-spin');
    fireEvent.change(name, { target: { value: 'rl-turn' } });
    fireEvent.blur(name);

    expect(screen.getByText('1 class plays it by this name: change their animation first.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => {
      expect(written().keyframes).toEqual({});
    });
  });

  // The demo's twenty-one were written as CSS: none was in the panel, nor offered to a class.
  it('lists those written by hand in the space’s CSS, and moves one in to be edited here', () => {
    const written = panel(`${stored}\n\n@keyframes rl-fall { from { top: 0 } to { top: 100% } }`);

    // Written by hand, it is played by the classes that name it as any other.
    expect(screen.getByText('1 class')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Edit rl-fall here' }));

    expect(written().keyframes['rl-fall']).toEqual({ from: { top: '0' }, to: { top: '100%' } });
    expect(written().customCss).toBe('body { margin: 0 }');
  });
});

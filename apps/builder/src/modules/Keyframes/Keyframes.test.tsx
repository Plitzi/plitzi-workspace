import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { StoreProvider } from '@plitzi/nexus/react';
import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { SchemaContext } from '@plitzi/sdk-shared/schema/react';

import Keyframes from './Keyframes';

import type { SpaceKeyframes, Style } from '@plitzi/sdk-shared';
import type { ContextType } from 'react';

const workingBranch = vi.hoisted(() => ({ name: undefined as string | undefined }));
vi.mock('@pmodules/Branches/useWorkingBranch', () => ({ default: () => workingBranch.name }));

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

const panel = (keyframes: SpaceKeyframes, customCss = 'body { margin: 0 }') => {
  const schemaUpdateSettings = vi.fn();
  const builderHandler = vi.fn();
  // The contexts' writers alone are what the panel reads of them.
  const schema = { schemaUpdateSettings } as unknown as ContextType<typeof SchemaContext>;
  const builder = { builderHandler } as unknown as ContextType<typeof BuilderContext>;
  render(
    <StoreProvider value={{ style: { platform, keyframes }, schema: { settings: { customCss } } }}>
      <BuilderContext value={builder}>
        <SchemaContext value={schema}>
          <Keyframes />
        </SchemaContext>
      </BuilderContext>
    </StoreProvider>
  );

  // The style's actions it called, and the CSS it wrote back, if any.
  return { calls: () => builderHandler.mock.calls, css: (): unknown => schemaUpdateSettings.mock.lastCall?.[0] };
};

// Keyframes were written by hand in the space's CSS: none could be seen, picked, or told apart from what played them.
describe('the keyframes panel', () => {
  const stored: SpaceKeyframes = { 'rl-spin': { to: { transform: 'rotate(360deg)' } } };

  it('lists each keyframes with the classes that play it, and makes a new one in the style', () => {
    const written = panel(stored);

    expect(screen.getByText('rl-spin')).toBeTruthy();
    expect(screen.getByText('1 frame · 1 class')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'New keyframes' }));

    expect(written.calls()).toEqual([['styleSetKeyframes', 'fade-in', expect.any(Object)]]);
    expect(written.css()).toBeUndefined();
  });

  it('is renamed only while no class plays it, and deleted saying what still plays it', async () => {
    const written = panel(stored);
    fireEvent.click(screen.getByText('rl-spin'));
    const name = screen.getByDisplayValue('rl-spin');
    fireEvent.change(name, { target: { value: 'rl-turn' } });
    fireEvent.blur(name);

    expect(screen.getByText('.petal plays it by this name: change their animation first.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Delete rl-spin' }));
    await waitFor(() => {
      expect(written.calls()).toEqual([['styleRemoveKeyframes', 'rl-spin']]);
    });
  });

  // The demo's twenty-one were written as CSS: none was in the panel, nor offered to a class.
  it('lists those written by hand in the space’s CSS, and moves one into the style to be edited here', () => {
    const written = panel(stored, 'body { margin: 0 }\n\n@keyframes rl-fall { from { top: 0 } to { top: 100% } }');

    // Written by hand, it is played by the classes that name it as any other.
    expect(screen.getByText('1 class')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Edit rl-fall here' }));

    expect(written.calls()).toEqual([['styleSetKeyframes', 'rl-fall', { from: { top: '0' }, to: { top: '100%' } }]]);
    expect(written.css()).toBe('body { margin: 0 }');
  });

  // The website's keyframes are played by its CSS, not its classes: they read as unplayed, and deleting one said so.
  it('counts the space’s CSS among what plays one', () => {
    panel({ ...stored, 'rl-glow': { to: { opacity: 1 } } }, '.hero { animation: rl-glow 2s ease infinite; }');

    expect(screen.getByText('1 frame · Advanced style')).toBeTruthy();
    fireEvent.click(screen.getByText('rl-glow'));

    expect(screen.getByText('Played by Advanced style.')).toBeTruthy();
  });

  // That CSS is the draft's: moved in on a branch, the branch would play it twice and the draft lose it.
  it('moves none in on a branch', () => {
    workingBranch.name = 'spring';
    try {
      panel(stored, '@keyframes rl-fall { to { top: 0 } }');

      expect(screen.queryByRole('button', { name: 'Edit rl-fall here' })).toBeNull();
      expect(screen.getByText(/move them in from the draft/)).toBeTruthy();
    } finally {
      workingBranch.name = undefined;
    }
  });
});

// Each frame was a whole inspector under the last, and the animation could only be watched looping: the timeline holds
// it at any moment, marks each frame, and one frame is edited at a time.
describe('a keyframes on its timeline', () => {
  const pulse: SpaceKeyframes = {
    'rl-pulse': { from: { opacity: '0' }, '40%': { opacity: '1' }, to: { opacity: '0.5' } }
  };

  const opened = () => {
    const written = panel(pulse);
    fireEvent.click(screen.getByText('rl-pulse'));

    return written;
  };

  it('edits one frame at a time, the one picked on the timeline', () => {
    opened();

    expect(screen.getAllByRole('region', { name: /^Frame at / })).toHaveLength(1);
    expect(screen.getByRole('region', { name: 'Frame at from' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Frame at 40%' }));

    expect(screen.getByRole('region', { name: 'Frame at 40%' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Frame at 40%' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('slider', { name: 'Position in the animation' })).toHaveProperty('value', '40');
  });

  it('holds the animation where the slider stands, paused', () => {
    opened();
    fireEvent.change(screen.getByRole('slider', { name: 'Position in the animation' }), { target: { value: '25' } });

    expect(screen.getByRole('img', { name: 'rl-pulse, held at 25%' })).toBeTruthy();
    const square = screen.getByRole('img', { name: 'rl-pulse, held at 25%' }).firstElementChild;
    // Two seconds a play: held a quarter in, it starts half a second back, and stays there.
    expect(square?.getAttribute('style')).toMatch(/-0\.5s.*paused/);
  });

  it('adds a frame where the playhead stands, and picks it — never over one that is there', () => {
    const written = opened();
    const slider = screen.getByRole('slider', { name: 'Position in the animation' });
    fireEvent.change(slider, { target: { value: '40' } });

    expect(screen.getByRole('button', { name: 'Add a frame at 40%' })).toHaveProperty('disabled', true);
    fireEvent.change(slider, { target: { value: '70' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add a frame at 70%' }));

    expect(written.calls().at(-1)).toEqual(['styleSetKeyframes', 'rl-pulse', { ...pulse['rl-pulse'], '70%': {} }]);
  });
});

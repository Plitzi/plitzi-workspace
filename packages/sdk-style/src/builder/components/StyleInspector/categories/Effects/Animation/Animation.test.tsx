import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { StoreProvider } from '@plitzi/nexus/react';
import { keyframesCss } from '@plitzi/sdk-shared/style';

import Animation from './Animation';
import StyleInspectorContext from '../../../StyleInspectorContext';

import type { StyleInspectorContextValue } from '../../../StyleInspectorContext';

const keyframes = { 'rl-spin': { to: { transform: 'rotate(360deg)' } }, 'rl-bloom': { to: { opacity: '1' } } };

const shown = (values: Record<string, string>) => {
  const setValue = vi.fn();
  // The context's value is the provider's; a control reads only these of it.
  const inspecting = {
    setValue,
    getValues: () => values,
    bindingData: {},
    inheritData: {}
  } as unknown as StyleInspectorContextValue;
  render(
    <StoreProvider value={{ schema: { settings: { customCss: keyframesCss(keyframes) } } }}>
      <StyleInspectorContext value={inspecting}>
        <Animation values={values} />
      </StyleInspectorContext>
    </StoreProvider>
  );

  return setValue;
};

// A class's animations were in Raw Style only, their keyframes typed by name with nothing to pick them from.
describe('a class’s animations in the inspector', () => {
  it('are a row each, what they play picked among the space’s keyframes', () => {
    shown({ 'animation-name': 'rl-spin, rl-fall', 'animation-duration': '8s' });

    expect(screen.getByText('rl-spin 8s')).toBeTruthy();
    expect(screen.getByText('rl-fall 8s')).toBeTruthy();
  });

  it('adds one playing the space’s first keyframes, written as every longhand at once', () => {
    const setValue = shown({ 'animation-name': 'rl-bloom', 'animation-duration': '4s' });
    fireEvent.click(screen.getByRole('button', { name: 'Add animation' }));

    expect(setValue).toHaveBeenCalledWith(
      undefined,
      expect.objectContaining({
        'animation-name': 'rl-bloom, rl-spin',
        'animation-duration': '4s, 1s',
        'animation-fill-mode': 'none, both'
      })
    );
  });
});

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { StoreProvider } from '@plitzi/nexus/react';

import FrameInspector from './FrameInspector';
import { otherRules, withRule } from './helpers';

vi.mock('../../hooks/useStyleBinding', () => ({ default: () => ({}) }));

// A keyframes was raw CSS in the space's custom CSS: no control of the inspector reached a frame.
describe('a keyframe’s frame', () => {
  it('sets and takes away a property, and keeps apart what is not edited first', () => {
    expect(withRule({ opacity: '0' }, 'opacity', '1')).toEqual({ opacity: '1' });
    expect(withRule({ opacity: '0', color: 'red' }, 'opacity', '')).toEqual({ color: 'red' });
    expect(otherRules({ opacity: '0', 'clip-path': 'circle(50%)' })).toEqual([['clip-path', 'circle(50%)']]);
  });

  it('is edited with the inspector’s controls, and gains any property of the vocabulary', () => {
    const onChange = vi.fn();
    render(
      <StoreProvider value={{ style: { variables: {} }, runtime: { sources: { variables: {} } } }}>
        <FrameInspector rules={{ opacity: '0', 'clip-path': 'circle(50%)' }} onChange={onChange} />
      </StoreProvider>
    );

    expect(screen.getByText('clip-path')).toBeTruthy();
    fireEvent.change(screen.getByDisplayValue('Choose one…'), { target: { value: 'scale' } });
    expect(onChange).toHaveBeenLastCalledWith({ opacity: '0', 'clip-path': 'circle(50%)', scale: 'none' });
  });
});

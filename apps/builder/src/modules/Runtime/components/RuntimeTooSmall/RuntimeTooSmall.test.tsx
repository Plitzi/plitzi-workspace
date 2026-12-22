import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import RuntimeTooSmall from './RuntimeTooSmall';

import type { SpaceRuntimeSizeOption } from '@plitzi/sdk-shared';

const option = (name: string, label: string, memory: string): SpaceRuntimeSizeOption => ({
  name,
  label,
  cpu: '250m',
  memory,
  bought: null,
  displayAmount: 0
});
const SIZES = [option('micro', 'Micro', '256Mi'), option('medium', 'Medium', '512Mi')];

/** A runtime too small for its own functions says so where its size is chosen, as an error: every call to them fails. */
describe('RuntimeTooSmall', () => {
  it('names each function it can never run, what it leaves, and the size that runs them', () => {
    render(
      <RuntimeTooSmall
        tooSmall={{ functions: [{ name: 'its routes', needsMb: 44 }], roomMb: 20, size: 'medium' }}
        sizes={SIZES}
      />
    );

    const notice = screen.getByRole('alert');
    expect(notice.textContent).toContain('its routes (44 MB) can never run at this size');
    expect(notice.textContent).toContain('It leaves 20 MB for functions');
    expect(notice.textContent).toContain('Choose Medium or larger above.');
  });

  it('says to make them smaller when no size runs them all', () => {
    render(
      <RuntimeTooSmall
        tooSmall={{ functions: [{ name: 'a.b', needsMb: 290 }], roomMb: 20, size: null }}
        sizes={SIZES}
      />
    );

    expect(screen.getByRole('alert').textContent).toContain('No size can run them all');
  });
});

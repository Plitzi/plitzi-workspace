import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import AttentionMark from './AttentionMark';

describe('AttentionMark', () => {
  it('draws nothing for nothing, and a count a reader hears what it is of', () => {
    expect(render(<AttentionMark count={0} label="none" />).container.innerHTML).toBe('');
    const { getByRole } = render(<AttentionMark count={2} label="2 actions to look at" />);

    expect(getByRole('img', { name: '2 actions to look at' }).textContent).toBe('2');
  });
});
